import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwPopup } from '../CwPopup/CwPopup'
import { BsDocumentMemberPopup } from './BsDocumentMemberPopup'
import type { PopupPluginFunction, VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { formatTimestampParts } from '@zengchaowu/shared/functions/date/formatTimestampParts'
import type { BsDocumentHeaderState } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'

const popupPlugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

/** `shadow-[var(--shadow-2)]` 会被 Tailwind 判成阴影颜色，这里用任意属性写 box-shadow */
const memberPopupClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-64`

/**
 * 文档头部：可编辑大标题 + 副标题行（最后编辑者 编辑 | 创建时间 | 阅读者）。
 * 「编辑」点开后按贡献列出编辑过该文档的人。
 */
export function BsDocumentHeader({ state, headerMeta, onFocusBody }: { state: BsDocumentHeaderState; headerMeta?: ReactNode; onFocusBody?: () => void }) {
  const t = useCommonDocEditorText()

  const readonly = state.readonly === true
  const showMeta = state.hideMeta !== true
  /** 标题已并入正文首块：头部只留元信息 */
  const hideTitle = state.hideTitle === true
  const titleText = state.title.trim()
  const placeholder = t('commonDocEditor.docHeaderTitlePlaceholder')

  /** 编辑中的标题草稿：保存失败时回滚到宿主值 */
  const [draft, setDraft] = useState(state.title)
  const [saving, setSaving] = useState(false)
  const titleRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    setDraft(state.title)
  }, [state.title])

  /** 标题可换行：按内容高度撑开 textarea，避免长标题被截断 */
  function syncTitleHeight() {
    const el = titleRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  useEffect(() => {
    syncTitleHeight()
  }, [draft])

  async function commitTitle() {
    if (draft === state.title) return
    setSaving(true)
    try {
      const result = await state.onTitleChange?.(draft)
      if (result === false) setDraft(state.title)
    } catch {
      setDraft(state.title)
    } finally {
      setSaving(false)
      // 回滚或保存后标题长度可能变化，重新量一次高度
      requestAnimationFrame(syncTitleHeight)
    }
  }

  function onTitleKeydown(ev: KeyboardEvent<HTMLTextAreaElement>) {
    // 标题是单段文本：回车直接提交并进入正文
    if (ev.key === 'Enter') {
      ev.preventDefault()
      ev.currentTarget.blur()
      onFocusBody?.()
    } else if (ev.key === 'ArrowDown' && !ev.shiftKey && !ev.altKey && !ev.metaKey && !ev.ctrlKey) {
      // 标题可以换行：只有光标停在末尾时，下键才交给正文，
      // 否则会把「长标题内换行」的方向键抢走
      const el = ev.currentTarget
      if (el.selectionStart === el.value.length && el.selectionEnd === el.value.length) {
        ev.preventDefault()
        el.blur()
        onFocusBody?.()
      }
    } else if (ev.key === 'Escape') {
      setDraft(state.title)
      ev.currentTarget.blur()
    }
  }

  const editorName = state.editorName?.trim() || ''
  /** 编辑者贡献榜分页数据源；宿主没给或还没加载出条目时不出现入口 */
  const editorsFeed = state.editors ?? null
  /** 阅读者分页数据源：只包含只有查看权限的显式协作者与团队只读成员 */
  const readersFeed = state.readers ?? null
  const canOpenEditors = Boolean(
    editorsFeed && (editorsFeed.items.length > 0 || (editorsFeed.total ?? 0) > 0),
  )
  const readerCount = readersFeed?.total ?? readersFeed?.items.length ?? 0
  /** 首屏还没拿到人数时不占位，避免先显示「阅读者 0」再跳成真实人数 */
  const showReaders = Boolean(readersFeed) && readerCount > 0
  /** 创建时间：shared 只做结构拆分，文案按当前语言渲染，英文界面不再混中文 */
  const createdAtLabel = (() => {
    const parts = formatTimestampParts(state.createdAt)
    if (!parts) return ''
    const time =
      parts.kind === 'today'
        ? t('commonDocEditor.docHeaderToday', { clock: parts.clock })
        : parts.kind === 'yesterday'
          ? t('commonDocEditor.docHeaderYesterday', { clock: parts.clock })
          : parts.kind === 'month-day'
            ? t('commonDocEditor.docHeaderMonthDay', {
                month: parts.month,
                day: parts.day,
                clock: parts.clock,
              })
            : t('commonDocEditor.docHeaderFullDate', {
                year: parts.year,
                month: parts.month,
                day: parts.day,
                clock: parts.clock,
              })
    return t('commonDocEditor.docHeaderCreatedAt', { time })
  })()

  /** 编辑者贡献榜：锚在「编辑」按钮上，点空白处关闭 */
  const [editorsOpen, setEditorsOpen] = useState(false)
  const editorsButtonRef = useRef<HTMLButtonElement | null>(null)
  /** 阅读者弹层同理由自己的按钮锚定 */
  const [readersOpen, setReadersOpen] = useState(false)
  const readersButtonRef = useRef<HTMLButtonElement | null>(null)
  /**
   * 锚点始终提供一个对象（点击时再读按钮位置）。
   * 若留空，CwPopup 会在第一次点击前把 trigger 占位 div 渲染进头部，
   * 点开弹层后 div 消失、flex gap 少一格，正文就会上移一截。
   */
  const editorsReference = useMemo<VirtualElement>(
    () => ({
      getBoundingClientRect: () =>
        editorsButtonRef.current?.getBoundingClientRect() ?? new DOMRect(),
    }),
    [],
  )
  const readersReference = useMemo<VirtualElement>(
    () => ({
      getBoundingClientRect: () =>
        readersButtonRef.current?.getBoundingClientRect() ?? new DOMRect(),
    }),
    [],
  )

  /** 打开弹层：宿主可在此懒加载首页，之后滚到底再按需加载 */
  function toggleEditors() {
    if (!editorsFeed || !canOpenEditors) return
    void editorsFeed.ensureLoaded?.()
    setEditorsOpen(true)
  }

  function toggleReaders() {
    if (!readersFeed) return
    void readersFeed.ensureLoaded?.()
    setReadersOpen(true)
  }

  const editorsTitle = t('commonDocEditor.docHeaderEditorsTitle', {
    count: editorsFeed?.total ?? editorsFeed?.items.length ?? 0,
  })
  const readersTitle = t('commonDocEditor.docHeaderReadersTitle', { count: readerCount })

  return (
    <header className="mb-6 flex min-w-0 flex-col gap-2" contentEditable={false}>
      {hideTitle ? null : readonly ? (
        <h1 className="m-0 whitespace-pre-wrap break-words text-[1.75rem] font-bold leading-tight tracking-tight text-[var(--text-color-primary)]">
          {titleText || placeholder}
        </h1>
      ) : (
        <textarea
          ref={titleRef}
          rows={1}
          value={draft}
          spellCheck={false}
          readOnly={saving}
          placeholder={placeholder}
          aria-label={placeholder}
          className="m-0 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[1.75rem] font-bold leading-tight tracking-tight text-[var(--text-color-primary)] caret-[var(--brand-color-6)] outline-none placeholder:text-[var(--text-color-placeholder)] focus:outline-none"
          onChange={(ev) => setDraft(ev.currentTarget.value)}
          onBlur={commitTitle}
          onKeyDown={onTitleKeydown}
        />
      )}

      {/*
        元信息（编辑者 / 成员 / 创建时间）整块可由宿主接管。
        不传 `headerMeta` 时渲染下面这套默认实现，数据来自 `state`。
      */}
      {headerMeta ?? (showMeta ? (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] leading-5 text-[var(--text-color-placeholder)]">
          {editorName && canOpenEditors ? (
            <button
              ref={editorsButtonRef}
              type="button"
              className="-mx-1 flex min-w-0 items-center gap-1 rounded border-0 bg-transparent px-1 py-0 text-[length:inherit] leading-[inherit] transition-colors hover:text-[var(--text-color-primary)]"
              aria-haspopup="dialog"
              aria-expanded={editorsOpen}
              onClick={toggleEditors}
            >
              <CwIcon name="common--user--user-line" prefix="icon" size={0.875} />
              <span className="max-w-[16rem] truncate">{editorName}</span>
              <span className="shrink-0">{t('commonDocEditor.docHeaderEditors')}</span>
            </button>
          ) : editorName ? (
            <span className="flex min-w-0 items-center gap-1">
              <CwIcon name="common--user--user-line" prefix="icon" size={0.875} />
              <span className="max-w-[16rem] truncate">{editorName}</span>
            </span>
          ) : null}
          {editorName && (createdAtLabel || showReaders) ? (
            <span className="h-3 w-px shrink-0 bg-[var(--border-color)]" aria-hidden="true" />
          ) : null}
          {createdAtLabel && state.onCreatedAtClick ? (
            <button
              type="button"
              className="-mx-1 flex min-w-0 items-center gap-1 rounded border-0 bg-transparent px-1 py-0 text-[length:inherit] leading-[inherit] transition-colors hover:text-[var(--text-color-primary)]"
              onClick={() => state.onCreatedAtClick?.()}
            >
              <CwIcon name="common--nav--clock-line" prefix="icon" size={0.875} />
              <span>{createdAtLabel}</span>
            </button>
          ) : createdAtLabel ? (
            <span className="flex shrink-0 items-center gap-1">
              <CwIcon name="common--nav--clock-line" prefix="icon" size={0.875} />
              <span>{createdAtLabel}</span>
            </span>
          ) : null}
          {createdAtLabel && showReaders ? (
            <span className="h-3 w-px shrink-0 bg-[var(--border-color)]" aria-hidden="true" />
          ) : null}
          {showReaders ? (
            <button
              ref={readersButtonRef}
              type="button"
              className="-mx-1 flex min-w-0 items-center gap-1 rounded border-0 bg-transparent px-1 py-0 text-[length:inherit] leading-[inherit] transition-colors hover:text-[var(--text-color-primary)]"
              aria-haspopup="dialog"
              aria-label={readersTitle}
              aria-expanded={readersOpen}
              onClick={toggleReaders}
            >
              <CwIcon name="common--user--team-line" prefix="icon" size={0.875} />
              <span>{readerCount}</span>
            </button>
          ) : null}
        </div>
      ) : null)}

      <CwPopup
        modelValue={editorsOpen}
        virtualReference={editorsReference}
        placement="bottom-start"
        trigger="manual"
        plugins={popupPlugins}
        popupClass={memberPopupClass}
        triggerClass=""
        closeOnClickOutside
        onUpdateModelValue={setEditorsOpen}
      >
        {editorsFeed ? (
          <BsDocumentMemberPopup
            feed={editorsFeed}
            title={editorsTitle}
            subtitle={t('commonDocEditor.docHeaderEditorsSubtitle')}
          />
        ) : null}
      </CwPopup>

      <CwPopup
        modelValue={readersOpen}
        virtualReference={readersReference}
        placement="bottom-start"
        trigger="manual"
        plugins={popupPlugins}
        popupClass={memberPopupClass}
        triggerClass=""
        closeOnClickOutside
        onUpdateModelValue={setReadersOpen}
      >
        {readersFeed ? (
          <BsDocumentMemberPopup
            feed={readersFeed}
            title={readersTitle}
            subtitle={t('commonDocEditor.docHeaderReadersSubtitle')}
          />
        ) : null}
      </CwPopup>
    </header>
  )
}

export default BsDocumentHeader
