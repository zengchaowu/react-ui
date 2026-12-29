/**
 * 块分享到 IM 的会话选择弹窗（React 端）。
 *
 * 与 Vue 端 `BsDocumentShareImDialog.vue` 结构和交互对齐：最近会话、关键词搜索、
 * loading / 空 / 错误、发送中、成功 toast / 失败内联反馈、Esc / 遮罩关闭、
 * Tab 焦点陷阱与打开自动聚焦搜索框。
 *
 * 会话列表 / 搜索 / 发送均来自注入的 `BsDocumentImSharePort`，组件本身不访问 IM SDK；
 * 发送文本由 shared 的 `createDocBlockShareDraft` 生成（标题 + 摘要 + 深链纯文本）。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { CwButton } from '../CwButton/CwButton'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwLoading } from '../CwLoading/CwLoading'
import type {
  BsDocumentImConversation,
  BsDocumentImSharePort,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import type { DocBlockShareDraft } from '@zengchaowu/shared/functions/editor/doc/docBlockShare'
import {
  acquireOverlayBodyScrollLock,
  releaseOverlayBodyScrollLock,
} from '@zengchaowu/ui-shared/constants/overlayBodyScrollLock'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

export interface BsDocumentShareImDialogProps {
  open: boolean
  port?: BsDocumentImSharePort | null
  draft?: DocBlockShareDraft | null
  onUpdateOpen: (open: boolean) => void
  onSent?: (payload: { conversationId: string; title: string }) => void
}

const SEARCH_DEBOUNCE_MS = 280
const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'input:not([type="hidden"]):not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

type ListStatus = 'loading' | 'ready' | 'error'

export function BsDocumentShareImDialog({
  open,
  port,
  draft,
  onUpdateOpen,
  onSent,
}: BsDocumentShareImDialogProps) {
  const t = useCommonDocEditorText()

  const panelRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const listSeqRef = useRef(0)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const keywordRef = useRef('')
  const sendingRef = useRef(false)

  const [keyword, setKeyword] = useState('')
  const [recentItems, setRecentItems] = useState<BsDocumentImConversation[]>([])
  const [searchItems, setSearchItems] = useState<BsDocumentImConversation[]>([])
  const [listStatus, setListStatus] = useState<ListStatus>('loading')
  const [selectedId, setSelectedId] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const trimmedKeyword = keyword.trim()
  const isSearching = trimmedKeyword.length > 0
  const items = isSearching ? searchItems : recentItems
  const selectedConversation = items.find((item) => item.id === selectedId) ?? null
  const confirmDisabled = sending || !selectedId || !port || !draft

  const clearSearchTimer = useCallback(() => {
    if (searchTimerRef.current != null) {
      clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
  }, [])

  const loadRecent = useCallback(
    async (force = false) => {
      if (!port) {
        setListStatus('error')
        return
      }
      if (!force && recentItems.length > 0) {
        setListStatus('ready')
        return
      }
      const seq = ++listSeqRef.current
      setListStatus('loading')
      try {
        const result = await port.listRecentConversations()
        if (seq !== listSeqRef.current) return
        setRecentItems(Array.isArray(result) ? result : [])
        setListStatus('ready')
      } catch {
        if (seq !== listSeqRef.current) return
        setListStatus('error')
      }
    },
    [port, recentItems.length],
  )

  const runSearch = useCallback(
    async (rawKeyword: string) => {
      const kw = rawKeyword.trim()
      if (!port) {
        setListStatus('error')
        return
      }
      if (!kw) {
        await loadRecent()
        return
      }
      const seq = ++listSeqRef.current
      setListStatus('loading')
      try {
        const result = await port.searchConversations(kw)
        if (seq !== listSeqRef.current || kw !== keywordRef.current.trim()) return
        setSearchItems(Array.isArray(result) ? result : [])
        setListStatus('ready')
      } catch {
        if (seq !== listSeqRef.current) return
        setListStatus('error')
      }
    },
    [port, loadRecent],
  )

  /** 打开时重置状态并加载最近会话；关闭时释放滚动锁与监听 */
  useEffect(() => {
    if (!open) return undefined
    listSeqRef.current += 1
    keywordRef.current = ''
    setKeyword('')
    setRecentItems([])
    setSearchItems([])
    setSelectedId('')
    setSending(false)
    sendingRef.current = false
    setSendError('')
    setListStatus('loading')
    acquireOverlayBodyScrollLock()
    void loadRecent(true)
    const raf = requestAnimationFrame(() => searchInputRef.current?.focus())
    return () => {
      cancelAnimationFrame(raf)
      clearSearchTimer()
      releaseOverlayBodyScrollLock()
    }
    // 仅在 open 翻转时初始化；loadRecent 随 port 引用变化不重新触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  /** Esc 全局兜底：焦点被移出面板时仍可关闭；发送中拦截 */
  useEffect(() => {
    if (!open) return undefined
    function onWindowKeydown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || sendingRef.current) return
      event.preventDefault()
      onUpdateOpen(false)
    }
    window.addEventListener('keydown', onWindowKeydown, true)
    return () => window.removeEventListener('keydown', onWindowKeydown, true)
  }, [open, onUpdateOpen])

  useEffect(() => () => clearSearchTimer(), [clearSearchTimer])

  function handleKeywordChange(value: string) {
    keywordRef.current = value
    setKeyword(value)
    setSendError('')
    clearSearchTimer()
    const kw = value.trim()
    if (!kw) {
      void loadRecent()
      return
    }
    searchTimerRef.current = setTimeout(() => {
      searchTimerRef.current = null
      void runSearch(kw)
    }, SEARCH_DEBOUNCE_MS)
  }

  function retryLoad() {
    if (isSearching) void runSearch(trimmedKeyword)
    else void loadRecent(true)
  }

  function requestClose() {
    if (sendingRef.current) return
    onUpdateOpen(false)
  }

  async function confirmSend() {
    // sendingRef 同步置位，拦截同一事件循环内的重复点击 / 双击，避免发出多条
    if (sendingRef.current || confirmDisabled || !port || !draft) return
    const conversationId = selectedId
    const target = selectedConversation
    sendingRef.current = true
    setSending(true)
    setSendError('')
    try {
      await port.sendBlockMessage({
        conversationId,
        text: draft.text,
        title: draft.title,
        summary: draft.summary,
        url: draft.url,
        blockId: draft.blockId,
      })
      showMessage(
        t('commonDocEditor.shareImSent', { name: target?.title ?? '' }),
        'success',
      )
      onSent?.({ conversationId, title: target?.title ?? '' })
      onUpdateOpen(false)
    } catch {
      setSendError(t('commonDocEditor.shareImSendError'))
      showMessage(t('commonDocEditor.shareImSendError'), 'error')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  /** Tab 在弹窗内循环；Esc 关闭 */
  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      requestClose()
      return
    }
    if (event.key !== 'Tab' || !panelRef.current) return
    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement as HTMLElement | null
    if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function onOverlayPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) requestClose()
  }

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-[var(--mask-active)] p-4"
      role="presentation"
      onPointerDown={onOverlayPointerDown}
    >
      <div
        ref={panelRef}
        className="flex max-h-[85vh] w-full max-w-[26rem] flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-[var(--shadow-2)]"
        role="dialog"
        aria-modal="true"
        aria-label={t('commonDocEditor.shareImDialogTitle')}
        onKeyDown={onPanelKeyDown}
      >
        {/* 头部：标题 + 关闭 */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] px-4">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-color-primary)]">
            {t('commonDocEditor.shareImDialogTitle')}
          </h2>
          <CwButton
            shape="circle"
            variant="text"
            size="small"
            disabled={sending}
            aria-label={t('commonDocEditor.shareImCancel')}
            onClick={requestClose}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={0.9} />
          </CwButton>
        </div>

        {/* 分享内容预览：标题 + 摘要 + 深链，即最终纯文本消息的可视化 */}
        <div className="shrink-0 border-b border-[var(--border-color)] px-4 py-3">
          <div className="rounded-lg border border-[var(--border-color-secondary)] bg-[var(--bg-color-secondary-container)] p-3">
            <div className="mb-1 text-[0.6875rem] font-medium uppercase tracking-wide text-[var(--text-color-tertiary)]">
              {t('commonDocEditor.shareImPreviewLabel')}
            </div>
            {draft?.title ? (
              <div className="truncate text-sm font-medium text-[var(--text-color-primary)]">
                {draft.title}
              </div>
            ) : null}
            {draft?.summary ? (
              <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--text-color-secondary)]">
                {draft.summary}
              </p>
            ) : null}
            {draft?.url ? (
              <div className="mt-1.5 flex items-center gap-1 text-[0.6875rem] text-[var(--brand-color-6)]">
                <CwIcon
                  name="common--action--link-line"
                  prefix="icon"
                  size={0.75}
                  className="shrink-0"
                />
                <span className="truncate">{draft.url}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* 搜索框 */}
        <div className="shrink-0 px-4 pt-3">
          <div className="flex h-9 items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] px-2.5 focus-within:border-[var(--brand-color-6)]">
            <CwIcon
              name="common--action--search-line"
              prefix="icon"
              size={0.9}
              className="shrink-0 text-[var(--text-color-tertiary)]"
            />
            <input
              ref={searchInputRef}
              type="text"
              className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-tertiary)]"
              placeholder={t('commonDocEditor.shareImSearchPlaceholder')}
              disabled={sending}
              value={keyword}
              onChange={(event) => handleKeywordChange(event.target.value)}
            />
            {keyword ? (
              <CwButton
                shape="circle"
                variant="text"
                size="small"
                aria-label={t('commonDocEditor.shareImCancel')}
                disabled={sending}
                onClick={() => handleKeywordChange('')}
              >
                <CwIcon name="common--status--close-line" prefix="icon" size={0.75} />
              </CwButton>
            ) : null}
          </div>
        </div>

        {/* 列表标题 */}
        <div className="flex shrink-0 items-center justify-between px-4 pb-1 pt-3">
          <span className="text-xs font-medium text-[var(--text-color-secondary)]">
            {isSearching
              ? t('commonDocEditor.shareImSearchResultTitle')
              : t('commonDocEditor.shareImRecentTitle')}
          </span>
        </div>

        {/* 会话列表：loading / 错误 / 空 / 列表 */}
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {listStatus === 'loading' ? (
            <div
              className="flex h-40 flex-col items-center justify-center gap-2 text-xs text-[var(--text-color-tertiary)]"
              role="status"
              aria-live="polite"
            >
              <CwLoading type="spinner" size="medium" />
              <span>{t('commonDocEditor.shareImLoading')}</span>
            </div>
          ) : null}

          {listStatus === 'error' ? (
            <div
              className="flex h-40 flex-col items-center justify-center gap-3 px-4 text-center"
              role="alert"
            >
              <span className="text-xs text-[var(--danger-color-6)]">
                {t('commonDocEditor.shareImLoadError')}
              </span>
              <CwButton size="small" variant="outline" disabled={sending} onClick={retryLoad}>
                {t('commonDocEditor.shareImRetry')}
              </CwButton>
            </div>
          ) : null}

          {listStatus === 'ready' && items.length === 0 ? (
            <div className="flex h-40 items-center justify-center px-4 text-center text-xs text-[var(--text-color-tertiary)]">
              {isSearching
                ? t('commonDocEditor.shareImEmptySearch')
                : t('commonDocEditor.shareImEmptyRecent')}
            </div>
          ) : null}

          {listStatus === 'ready' && items.length > 0 ? (
            <ul className="m-0 list-none p-0">
              {items.map((item) => {
                const active = selectedId === item.id
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={[
                        'flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors',
                        active
                          ? 'bg-[var(--button-brand-tint-active-bg)]'
                          : 'hover:bg-[var(--bg-color-component-hover)]',
                      ].join(' ')}
                      disabled={sending}
                      aria-pressed={active}
                      onClick={() => !sending && setSelectedId(item.id)}
                      onDoubleClick={() => void confirmSend()}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-color-2)] text-sm font-medium text-[var(--brand-color-7)]">
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          (item.title || '?').trim().charAt(0)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-[var(--text-color-primary)]">
                          {item.title}
                        </span>
                        {item.subtitle ? (
                          <span className="mt-0.5 block truncate text-xs text-[var(--text-color-tertiary)]">
                            {item.subtitle}
                          </span>
                        ) : null}
                      </span>
                      {active ? (
                        <CwIcon
                          name="common--status--check-line"
                          prefix="icon"
                          size={1}
                          className="shrink-0 text-[var(--brand-color-6)]"
                        />
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>

        {/* 内联发送错误 */}
        {sendError ? (
          <div
            className="shrink-0 px-4 pb-1 text-xs text-[var(--danger-color-6)]"
            role="alert"
          >
            {sendError}
          </div>
        ) : null}

        {/* 底部操作 */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-color)] px-4 py-3">
          <CwButton variant="outline" disabled={sending} onClick={requestClose}>
            {t('commonDocEditor.shareImCancel')}
          </CwButton>
          <CwButton
            type="primary"
            loading={sending}
            disabled={confirmDisabled}
            onClick={() => void confirmSend()}
          >
            {sending
              ? t('commonDocEditor.shareImSending')
              : t('commonDocEditor.shareImConfirm')}
          </CwButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default BsDocumentShareImDialog
