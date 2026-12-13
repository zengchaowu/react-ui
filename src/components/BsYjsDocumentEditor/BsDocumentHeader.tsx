import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwPopup } from '../CwPopup/CwPopup'
import type { PopupPluginFunction, VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { formatTimestampParts } from '@zengchaowu/shared/functions/date/formatTimestampParts'
import type { BsDocumentHeaderState } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

const popupPlugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

/** `shadow-[var(--shadow-2)]` 会被 Tailwind 判成阴影颜色，这里用任意属性写 box-shadow */
const editorsPopupClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-72`

/** 文字头像：中文姓名取末两字（曾朝武 → 朝武），其它取末两个字符 */
function avatarTextOf(name: string): string {
  const n = String(name ?? '').trim()
  return n ? n.slice(-2) : ''
}

/** 文档头部：可编辑大标题 + 副标题行（最后编辑者 编辑 | 创建时间 | 字数）。 */
export function BsDocumentHeader({ state }: { state: BsDocumentHeaderState }) {
  const t = useCommonDocEditorText()

  const readonly = state.readonly === true
  const showMeta = state.hideMeta !== true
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
      requestAnimationFrame(syncTitleHeight)
    }
  }

  function onTitleKeydown(ev: KeyboardEvent<HTMLTextAreaElement>) {
    // 标题是单段文本：回车直接提交并退出编辑
    if (ev.key === 'Enter') {
      ev.preventDefault()
      ev.currentTarget.blur()
    } else if (ev.key === 'Escape') {
      setDraft(state.title)
      ev.currentTarget.blur()
    }
  }

  const editorName = state.editorName?.trim() || ''
  const editors = state.editors ?? []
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
  const wordCountText =
    typeof state.wordCount === 'number'
      ? t('commonDocEditor.docHeaderWordCount', { count: state.wordCount })
      : ''

  /** 编辑者贡献榜：锚在「编辑」按钮上，点空白处关闭 */
  const [editorsOpen, setEditorsOpen] = useState(false)
  const editorsButtonRef = useRef<HTMLButtonElement | null>(null)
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

  function toggleEditors() {
    if (!editors.length) return
    setEditorsOpen(true)
  }

  /** 头像加载失败后回退到文字头像，避免裂图；同一 URL 只记录一次 */
  const [failedAvatars, setFailedAvatars] = useState<Set<string>>(new Set())
  function onAvatarError(url: string | undefined) {
    const u = url?.trim()
    if (!u) return
    setFailedAvatars((prev) => {
      if (prev.has(u)) return prev
      const next = new Set(prev)
      next.add(u)
      return next
    })
  }
  function avatarUrlOf(avatar?: string): string {
    const url = avatar?.trim() || ''
    return url && !failedAvatars.has(url) ? url : ''
  }
  function roleLabelOf(role?: string): string {
    if (!role) return ''
    return role === 'owner' ? t('commonDocEditor.docHeaderRoleOwner') : role
  }

  return (
    <header className="mb-6 flex min-w-0 flex-col gap-2">
      {readonly ? (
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
          className="m-0 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[1.75rem] font-bold leading-tight tracking-tight text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-placeholder)] focus:outline-none"
          onChange={(ev) => setDraft(ev.currentTarget.value)}
          onBlur={commitTitle}
          onKeyDown={onTitleKeydown}
        />
      )}

      {showMeta ? (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] leading-5 text-[var(--text-color-secondary)]">
          {editorName ? (
            <span className="flex min-w-0 items-center gap-1">
              <CwIcon name="common--user--user-line" prefix="icon" size={0.875} />
              <span className="max-w-[16rem] truncate">{editorName}</span>
              {editors.length ? (
                <button
                  ref={editorsButtonRef}
                  type="button"
                  className="shrink-0 cursor-pointer rounded border-0 bg-transparent px-1 py-0 text-[length:inherit] leading-[inherit] text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                  aria-haspopup="dialog"
                  aria-expanded={editorsOpen}
                  onClick={toggleEditors}
                >
                  {t('commonDocEditor.docHeaderEditors')}
                </button>
              ) : null}
            </span>
          ) : null}
          {editorName && (createdAtLabel || wordCountText) ? (
            <span className="h-3 w-px shrink-0 bg-[var(--border-color)]" aria-hidden="true" />
          ) : null}
          {createdAtLabel ? (
            <span className="flex shrink-0 items-center gap-1">
              <CwIcon name="common--nav--clock-line" prefix="icon" size={0.875} />
              <span>{createdAtLabel}</span>
            </span>
          ) : null}
          {createdAtLabel && wordCountText ? (
            <span className="h-3 w-px shrink-0 bg-[var(--border-color)]" aria-hidden="true" />
          ) : null}
          {wordCountText ? (
            <span className="flex shrink-0 items-center gap-1">
              <CwIcon name="common--nav--article-line" prefix="icon" size={0.875} />
              <span>{wordCountText}</span>
            </span>
          ) : null}
        </div>
      ) : null}

      <CwPopup
        modelValue={editorsOpen}
        virtualReference={editorsReference}
        placement="bottom-start"
        trigger="manual"
        plugins={popupPlugins}
        popupClass={editorsPopupClass}
        triggerClass=""
        closeOnClickOutside
        onUpdateModelValue={setEditorsOpen}
      >
        <div
          className="flex w-full flex-col overflow-hidden"
          role="dialog"
          aria-label={t('commonDocEditor.docHeaderEditorsTitle', { count: editors.length })}
        >
          <div className="flex flex-col gap-0.5 px-3 pb-2 pt-3">
            <div className="text-[0.9375rem] font-semibold leading-6 text-[var(--text-color-primary)]">
              {t('commonDocEditor.docHeaderEditorsTitle', { count: editors.length })}
            </div>
            <div className="text-[0.75rem] leading-5 text-[var(--text-color-secondary)]">
              {t('commonDocEditor.docHeaderEditorsSubtitle')}
            </div>
          </div>
          <div className="flex max-h-[18rem] flex-col gap-0.5 overflow-auto px-1 pb-1">
            {editors.map((editor) => {
              const avatarUrl = avatarUrlOf(editor.avatar)
              const roleLabel = roleLabelOf(editor.role)
              return (
                <div
                  key={editor.userId || editor.name}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--bg-color-component)] text-[0.75rem] font-medium text-[var(--text-color-primary)]">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={editor.name}
                        className="h-full w-full object-cover"
                        onError={() => onAvatarError(editor.avatar)}
                      />
                    ) : (
                      <span>{avatarTextOf(editor.name)}</span>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-[0.875rem] font-medium leading-5 text-[var(--text-color-primary)]">
                        {editor.name}
                      </span>
                      {roleLabel ? (
                        <span className="shrink-0 rounded border border-[var(--border-color)] bg-[var(--bg-color-component)] px-1.5 py-0 text-[0.6875rem] leading-4 text-[var(--text-color-secondary)]">
                          {roleLabel}
                        </span>
                      ) : null}
                    </div>
                    {editor.org ? (
                      <div className="truncate text-[0.75rem] leading-4 text-[var(--text-color-secondary)]">
                        {editor.org}
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CwPopup>
    </header>
  )
}
