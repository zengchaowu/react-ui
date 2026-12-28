import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { PopupPluginFunction, VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import {
  createDocMatchSelection,
  createDocReplaceAllCommands,
  createDocReplaceCommand,
  findDocMatches,
  type DocTextMatch,
} from '@zengchaowu/shared/functions/editor/doc/docFindReplace'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwInput } from '../CwInput/CwInput'
import type { CwInputHandle } from '../CwInput/types'
import { CwButton } from '../CwButton/CwButton'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwTabsStrip } from '../CwTabsStrip/CwTabsStrip'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
]

const PANEL_CLASS =
  'w-[24rem] overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] pt-3 pb-4 ![box-shadow:var(--shadow-2)]'

export interface BsDocumentFindReplaceProps {
  modelValue: boolean
  reference?: VirtualElement
  /** 打开计数：面板已打开时再触发一次也要重新聚焦输入框 */
  focusKey?: number
  state: DocEditorState
  controller: DocEditorController
  readonly: boolean
  onChange: (value: boolean) => void
  /** 命中列表 / 当前序号变化：宿主据此在正文上铺命中高亮 */
  onMatchesChange: (payload: { matches: DocTextMatch[]; activeIndex: number }) => void
  /** 选区已落到某处命中后，请求宿主滚动到该位置 */
  onLocate: (path: number[]) => void
}

/**
 * 查找与替换弹层（React 端）。
 *
 * 结构对齐飞书面板：顶部「查找 / 替换」两个 tab + 右上角关闭，
 * 内容区是输入框 + 「上一个 / 下一个」文字按钮；替换 tab 才展开替换输入框与批量按钮。
 */
export function BsDocumentFindReplace({
  modelValue,
  reference,
  focusKey,
  state,
  controller,
  readonly,
  onChange,
  onMatchesChange,
  onLocate,
}: BsDocumentFindReplaceProps) {
  const t = useCommonDocEditorText()
  const queryRef = useRef<CwInputHandle | null>(null)
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  /** 当前 tab：查找只负责定位，替换才展开替换输入框与批量按钮 */
  const [tab, setTab] = useState<'find' | 'replace'>('find')
  const [activeIndex, setActiveIndex] = useState(0)

  const matches = useMemo(() => findDocMatches(state.doc, query), [state.doc, query])
  const currentLabel = !query
    ? ''
    : !matches.length
      ? t('commonDocEditor.findNoResult')
      : t('commonDocEditor.findResult', {
          current: Math.min(activeIndex + 1, matches.length),
          total: matches.length,
        })

  /** 查询词或文档变化后把命中序号收敛回有效范围 */
  useEffect(() => {
    if (activeIndex >= matches.length) setActiveIndex(0)
  }, [matches.length, activeIndex])

  function locateAt(index: number) {
    const match = matches[index]
    if (!match) return
    controller.execute({ type: 'setSelection', selection: createDocMatchSelection(match) })
    onLocate([...match.path])
  }

  /** 关闭即清空：下次打开是全新一次查找，不带着上次的查询词与替换词 */
  useEffect(() => {
    if (modelValue) return
    setQuery('')
    setReplacement('')
    setActiveIndex(0)
    setTab('find')
  }, [modelValue])

  /** 命中列表 / 序号变化（含面板关闭）时通知宿主重铺或撤掉高亮 */
  useEffect(() => {
    if (!modelValue) {
      onMatchesChange({ matches: [], activeIndex: 0 })
      return
    }
    onMatchesChange({ matches, activeIndex })
    // 只跟随命中与序号，不把回调放进依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelValue, matches, activeIndex])

  /**
   * 聚焦查询输入框。
   *
   * 弹层容器是打开后由 CwPopup 异步创建的，只等一帧往往还拿不到 CwInput 句柄，
   * 表现就是「唤起后输入框没有自动聚焦」；这里按帧重试几次直到输入框可用。
   */
  async function focusQueryInput(attempt = 0): Promise<void> {
    const input = queryRef.current
    if (input) {
      input.focus()
      input.inputRef?.select()
      return
    }
    if (attempt >= 4) return
    await new Promise<void>((resolve) => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve())
      else setTimeout(resolve, 16)
    })
    await focusQueryInput(attempt + 1)
  }

  useEffect(() => {
    if (!modelValue) return
    void focusQueryInput()
    locateAt(0)
    // 打开时只定位一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelValue])

  /** 面板已打开时再次触发（再按 Ctrl+F / 再点按钮）：把焦点送回输入框 */
  useEffect(() => {
    if (!modelValue || !focusKey) return
    void focusQueryInput()
    // 只跟随打开计数
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])

  function step(delta: 1 | -1) {
    const total = matches.length
    if (!total) return
    const next = (activeIndex + delta + total) % total
    setActiveIndex(next)
    locateAt(next)
  }

  function replaceOne() {
    if (readonly) return
    const match = matches[activeIndex]
    if (!match) return
    controller.execute(createDocReplaceCommand(match, replacement))
    requestAnimationFrame(() => locateAt(activeIndex))
  }

  function replaceAll() {
    if (readonly) return
    const total = matches.length
    if (!total) return
    for (const command of createDocReplaceAllCommands(state.doc, query, replacement)) {
      controller.execute(command)
    }
    showMessage(t('commonDocEditor.replaceDone', { count: total }), 'success')
    setActiveIndex(0)
    requestAnimationFrame(() => locateAt(0))
  }

  function close() {
    onChange(false)
  }

  function onKeydown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (event.shiftKey) step(-1)
      else step(1)
    }
  }

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={reference}
      placement="bottom-end"
      trigger="manual"
      plugins={plugins}
      popupClass={PANEL_CLASS}
      triggerClass=""
      closeOnClickOutside={false}
      dismissGraceMs={200}
      onUpdateModelValue={onChange}
    >
      <div className="flex flex-col" onKeyDown={onKeydown}>
        {/* 头部：查找 / 替换 tab + 右上角关闭 */}
        <div className="flex items-start justify-between gap-3 px-5">
          <CwTabsStrip
            items={[
              { label: t('commonDocEditor.findTab'), value: 'find' },
              { label: t('commonDocEditor.replaceTab'), value: 'replace' },
            ]}
            value={tab}
            size="medium"
            tabFlushStart
            data-role="find-tabs"
            onChange={(_index, value) => setTab(value === 'replace' ? 'replace' : 'find')}
          />
          <CwButton
            type="default"
            variant="text"
            appearance="icon"
            className="!h-6 !w-6 !min-h-6 !min-w-6 !max-h-6 !max-w-6 shrink-0 text-[var(--text-color-secondary)]"
            tooltip={t('commonDocEditor.close')}
            data-role="find-close"
            onClick={close}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={1} />
          </CwButton>
        </div>

        <div className="mt-4 flex flex-col gap-3 px-5">
          <CwInput
            ref={queryRef}
            value={query}
            size="medium"
            clearable={false}
            placeholder={t('commonDocEditor.findPlaceholder')}
            onChange={setQuery}
          />

          {tab === 'replace' ? (
            <CwInput
              value={replacement}
              size="medium"
              clearable={false}
              placeholder={t('commonDocEditor.replacePlaceholder')}
              onChange={setReplacement}
            />
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-color-secondary)]" data-role="find-result">
              {currentLabel}
            </span>
            <div className="flex items-center gap-2">
              <CwButton
                type="default"
                variant="text"
                size="medium"
                disabled={!matches.length}
                data-role="find-prev"
                onClick={() => step(-1)}
              >
                {t('commonDocEditor.findPrev')}
              </CwButton>
              <CwButton
                type="default"
                variant="text"
                size="medium"
                disabled={!matches.length}
                data-role="find-next"
                onClick={() => step(1)}
              >
                {t('commonDocEditor.findNext')}
              </CwButton>
            </div>
          </div>

          {tab === 'replace' ? (
            <div className="flex items-center justify-end gap-2">
              <CwButton
                type="default"
                size="medium"
                disabled={readonly || !matches.length}
                data-role="replace-one"
                onClick={replaceOne}
              >
                {t('commonDocEditor.replaceOne')}
              </CwButton>
              <CwButton
                type="primary"
                size="medium"
                disabled={readonly || !matches.length}
                data-role="replace-all"
                onClick={replaceAll}
              >
                {t('commonDocEditor.replaceAll')}
              </CwButton>
            </div>
          ) : null}
        </div>
      </div>
    </CwPopup>
  )
}

export default BsDocumentFindReplace
