/**
 * 跨文档引用块来源选择弹窗（React）。
 *
 * 与 Vue 端共用 shared 的 `createDocRefBlockPicker` 状态机（防抖 / 竞态 / 过滤），
 * 本组件只负责渲染、焦点陷阱 / 滚动锁与事件映射；不直接调用任何 Work API。
 */
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwLoading } from '../CwLoading/CwLoading'
import {
  createDocRefBlockPicker,
  type DocRefBlockPickerController,
  type DocRefBlockPickerState,
} from '@zengchaowu/shared/functions/editor/doc/docRefBlockPicker'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { BsDocumentRefBlockSourcePort } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import {
  acquireOverlayBodyScrollLock,
  releaseOverlayBodyScrollLock,
} from '@zengchaowu/ui-shared/constants/overlayBodyScrollLock'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentRefBlockPickerProps {
  open: boolean
  port?: BsDocumentRefBlockSourcePort | null
  onOpenChange: (open: boolean) => void
  /** 选中块：父组件用 insertBlocks 命令插入节点 */
  onSelect: (node: DocNode) => void
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function formatTime(value: number | string | undefined): string {
  if (value === undefined || value === null || value === '') return ''
  const ts = typeof value === 'number' ? value : Date.parse(value)
  if (!Number.isFinite(ts)) return ''
  try {
    return new Date(ts).toLocaleString()
  } catch {
    return ''
  }
}

export function BsDocumentRefBlockPicker({
  open,
  port,
  onOpenChange,
  onSelect,
}: BsDocumentRefBlockPickerProps) {
  const t = useCommonDocEditorText()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const pickerRef = useRef<DocRefBlockPickerController | null>(null)
  const [snap, setSnap] = useState<DocRefBlockPickerState | null>(null)

  // 每次打开都新建一次状态机会话：关闭即销毁，天然取消防抖与过期请求。
  useEffect(() => {
    if (!open || !port?.searchDocuments || !port?.listDocumentBlocks) return
    const picker = createDocRefBlockPicker({
      port: {
        searchDocuments: port.searchDocuments,
        listDocumentBlocks: port.listDocumentBlocks,
      },
      timers: { setTimeout, clearTimeout },
    })
    pickerRef.current = picker
    const unsubscribe = picker.subscribe(() => setSnap(picker.getState()))
    setSnap(picker.getState())
    picker.reset()
    picker.searchDocs('')

    acquireOverlayBodyScrollLock()
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onWindowKeyDown, true)
    const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 0)

    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onWindowKeyDown, true)
      releaseOverlayBodyScrollLock()
      unsubscribe()
      picker.destroy()
      pickerRef.current = null
    }
    // port 是宿主注入的稳定对象；open 变化驱动会话生命周期。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, port])

  if (!open) return null

  function onSearchInput(value: string) {
    pickerRef.current?.setKeyword(value)
  }

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onOpenChange(false)
      return
    }
    if (event.key !== 'Tab' || !panelRef.current) return
    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)
    if (!focusable.length) return
    const first = focusable[0]!
    const last = focusable[focusable.length - 1]!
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
    if (event.target === event.currentTarget) onOpenChange(false)
  }

  function chooseBlock(block: DocRefBlockPickerState['blocks'][number]) {
    const picker = pickerRef.current
    if (!picker) return
    const node = picker.selectBlock(block)
    onSelect(node)
    onOpenChange(false)
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-[var(--mask-active)] p-4"
      role="presentation"
      onPointerDown={onOverlayPointerDown}
    >
      <div
        ref={panelRef}
        className="flex max-h-[80vh] w-full max-w-[30rem] flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-[var(--shadow-2)]"
        role="dialog"
        aria-modal="true"
        aria-label={t('commonDocEditor.refBlockPickerTitle')}
        onKeyDown={onPanelKeyDown}
      >
        <div className="flex h-12 shrink-0 items-center gap-1 border-b border-[var(--border-color)] px-3">
          {snap?.phase === 'blocks' ? (
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
              aria-label={t('commonDocEditor.refBlockPickerBack')}
              onClick={() => {
                pickerRef.current?.backToDocs()
                searchInputRef.current?.focus()
              }}
            >
              <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1} />
            </button>
          ) : null}
          <h2 className="min-w-0 flex-1 truncate px-1 text-sm font-semibold text-[var(--text-color-primary)]">
            {snap?.phase === 'blocks' && snap.selectedDoc
              ? snap.selectedDoc.title
              : t('commonDocEditor.refBlockPickerTitle')}
          </h2>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
            aria-label={t('commonDocEditor.docLinkCancel')}
            onClick={() => onOpenChange(false)}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={0.9} />
          </button>
        </div>

        <div className="shrink-0 px-4 pb-2 pt-3">
          <input
            ref={searchInputRef}
            type="text"
            className="h-9 w-full rounded-md border border-[var(--border-color)] bg-transparent px-3 text-sm text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-secondary)] focus:border-[var(--brand-color-6)]"
            value={snap?.keyword ?? ''}
            placeholder={
              snap?.phase === 'blocks'
                ? t('commonDocEditor.refBlockPickerSearchBlockPlaceholder')
                : t('commonDocEditor.refBlockPickerSearchDocPlaceholder')
            }
            onChange={(event) => onSearchInput(event.target.value)}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
          {snap?.phase !== 'blocks' ? (
            <>
              {snap?.docsStatus === 'loading' ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--text-color-secondary)]">
                  <CwLoading type="spinner" size="medium" />
                  <span>{t('commonDocEditor.refBlockPickerDocsLoading')}</span>
                </div>
              ) : null}
              {snap?.docsStatus === 'error' ? (
                <div className="flex flex-col items-center gap-3 py-10 text-sm text-[var(--text-color-secondary)]">
                  <span>{t('commonDocEditor.refBlockPickerLoadError')}</span>
                  <button
                    type="button"
                    className="rounded-md border border-[var(--border-color)] px-3 py-1 text-[var(--brand-color-6)] hover:bg-[var(--bg-color-component-hover)]"
                    onClick={() => pickerRef.current?.searchDocs()}
                  >
                    {t('commonDocEditor.refBlockPickerRetry')}
                  </button>
                </div>
              ) : null}
              {snap?.docsStatus === 'ready' && snap.docs.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--text-color-secondary)]">
                  {t('commonDocEditor.refBlockPickerDocsEmpty')}
                </p>
              ) : null}
              {snap?.docs.length ? (
                <ul className="m-0 list-none p-0">
                  {snap.docs.map((doc) => (
                    <li key={doc.id}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--bg-color-component-hover)]"
                        onClick={() => pickerRef.current?.selectDoc(doc)}
                      >
                        <CwIcon
                          name="common--doc--file-line"
                          prefix="icon"
                          size={1.1}
                          className="shrink-0 text-[var(--text-color-secondary)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-[var(--text-color-primary)]">
                            {doc.title || doc.id}
                          </span>
                          {formatTime(doc.updatedAt) ? (
                            <span className="block truncate text-xs text-[var(--text-color-tertiary)]">
                              {formatTime(doc.updatedAt)}
                            </span>
                          ) : null}
                        </span>
                        <CwIcon
                          name="common--dir--arrow-right-line"
                          prefix="icon"
                          size={0.9}
                          className="shrink-0 text-[var(--text-color-tertiary)]"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <>
              {snap.blocksStatus === 'loading' ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--text-color-secondary)]">
                  <CwLoading type="spinner" size="medium" />
                  <span>{t('commonDocEditor.refBlockPickerBlocksLoading')}</span>
                </div>
              ) : null}
              {snap.blocksStatus === 'error' ? (
                <div className="flex flex-col items-center gap-3 py-10 text-sm text-[var(--text-color-secondary)]">
                  <span>{t('commonDocEditor.refBlockPickerLoadError')}</span>
                  <button
                    type="button"
                    className="rounded-md border border-[var(--border-color)] px-3 py-1 text-[var(--brand-color-6)] hover:bg-[var(--bg-color-component-hover)]"
                    onClick={() => pickerRef.current?.reloadBlocks()}
                  >
                    {t('commonDocEditor.refBlockPickerRetry')}
                  </button>
                </div>
              ) : null}
              {snap.blocksStatus === 'ready' && snap.blocks.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--text-color-secondary)]">
                  {t('commonDocEditor.refBlockPickerBlocksEmpty')}
                </p>
              ) : null}
              {snap.blocks.length ? (
                <ul className="m-0 list-none p-0">
                  {snap.blocks.map((block) => (
                    <li key={block.blockId}>
                      <button
                        type="button"
                        className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--bg-color-component-hover)]"
                        onClick={() => chooseBlock(block)}
                      >
                        <CwIcon
                          name="common--doc--quote-line"
                          prefix="icon"
                          size={1.1}
                          className="mt-0.5 shrink-0 text-[var(--text-color-secondary)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block whitespace-pre-wrap break-words text-sm leading-5 text-[var(--text-color-primary)]">
                            {block.text}
                          </span>
                          {formatTime(block.updatedAt) ? (
                            <span className="mt-0.5 block truncate text-xs text-[var(--text-color-tertiary)]">
                              {formatTime(block.updatedAt)}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default BsDocumentRefBlockPicker
