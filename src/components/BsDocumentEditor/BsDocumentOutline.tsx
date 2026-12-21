/**
 * 文档大纲浮层（React 版）：默认折叠只露一个浮动图标按钮，点开列出标题并高亮当前章节。
 *
 * 自身不持有文档状态：条目、激活项与开合都由 `BsDocumentEditor` 传入，
 * 点击条目只抛出 `onSelect`，跳转与测量由 `useDocEditorOutline` 负责。
 */
import { useEffect, useRef } from 'react'
import type { DocOutlineItem } from '@zengchaowu/shared/functions/editor/doc/docOutline'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentOutlineProps {
  /** 大纲条目（按文档顺序） */
  items: DocOutlineItem[]
  /** 当前激活的标题 id */
  activeId?: string | null
  /** 是否展开；默认折叠 */
  open: boolean
  /** 展开状态变化 */
  onOpenChange: (open: boolean) => void
  /** 点击某个标题 */
  onSelect: (item: DocOutlineItem) => void
}

const buttonClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)] shadow-sm transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]'
const panelClass =
  'flex max-h-[min(70vh,28rem)] w-60 flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-sm'
const closeBtnClass =
  'inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]'

export function BsDocumentOutline({
  items,
  activeId,
  open,
  onOpenChange,
  onSelect,
}: BsDocumentOutlineProps) {
  const t = useCommonDocEditorText()
  const rootRef = useRef<HTMLDivElement | null>(null)

  /** 点到大纲以外的区域时自动收起 */
  useEffect(() => {
    if (!open) return
    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && rootRef.current?.contains(target)) return
      onOpenChange(false)
    }
    document.addEventListener('pointerdown', onDocumentPointerDown, true)
    return () => document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  }, [open, onOpenChange])

  return (
    <div
      ref={rootRef}
      className="bs-doc-outline absolute right-3 top-16 z-[var(--z-index-float)] flex flex-col items-end gap-2"
    >
      {!open ? (
        <button
          type="button"
          className={buttonClass}
          title={t('commonDocEditor.outline')}
          aria-label={t('commonDocEditor.outline')}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onOpenChange(true)}
        >
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5.5 3.5h8M5.5 8h8M5.5 12.5h8M2.5 3.5h.01M2.5 8h.01M2.5 12.5h.01" />
          </svg>
        </button>
      ) : (
        <aside className={panelClass} aria-label={t('commonDocEditor.outline')}>
          <div className="flex shrink-0 items-center justify-between px-3 py-2 text-xs font-medium text-[var(--text-color-secondary)]">
            <span>{t('commonDocEditor.outline')}</span>
            <button
              type="button"
              className={closeBtnClass}
              title={t('commonDocEditor.outlineCollapse')}
              aria-label={t('commonDocEditor.outlineCollapse')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onOpenChange(false)}
            >
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={[
                  'block w-full truncate rounded-md border-0 bg-transparent py-1.5 pr-2 text-left text-sm leading-5 transition-colors hover:bg-[var(--bg-color-component-hover)]',
                  item.id === activeId
                    ? 'bg-[var(--bg-color-component-hover)] font-medium text-[var(--brand-color-6)]'
                    : 'text-[var(--text-color-primary)]',
                ].join(' ')}
                style={{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }}
                title={item.text}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onSelect(item)}
              >
                {item.text}
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  )
}
