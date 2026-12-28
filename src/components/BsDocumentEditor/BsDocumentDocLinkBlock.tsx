/**
 * 在线文档卡片：独占一行的文档链接。
 *
 * 只存「标题 + 地址 + 文档 id」，不复制被引用文档的内容；
 * 点击卡片打开被引用文档，双击卡片改标题 / 地址。
 */
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  docDocLinkAttrs,
  normalizeDocDocLinkTitle,
} from '@zengchaowu/shared/functions/editor/doc/docDocLink'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'

export interface BsDocumentDocLinkBlockProps {
  node: DocNode
  path: number[]
  selected?: boolean
}

export function BsDocumentDocLinkBlock({ node, path, selected }: BsDocumentDocLinkBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const attrs = docDocLinkAttrs(node)
  const pathKey = docPathKey(path)
  const label = attrs.title || attrs.url
  /** 卡片副标题：优先显示地址，未填时提示待填写 */
  const hint = attrs.url || t('commonDocEditor.docLinkEmpty')

  /** 刚插入的空卡片直接进入编辑态 */
  const [editing, setEditing] = useState(() => !attrs.title && !attrs.url && !ctx.readonly)
  const [draftTitle, setDraftTitle] = useState(attrs.title)
  const [draftUrl, setDraftUrl] = useState(attrs.url)
  const titleRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (editing) titleRef.current?.focus()
  }, [editing])

  function openEditor() {
    if (ctx.readonly || editing) return
    setDraftTitle(attrs.title)
    setDraftUrl(attrs.url)
    setEditing(true)
  }

  function save() {
    const title = normalizeDocDocLinkTitle(draftTitle)
    const url = draftUrl.trim()
    setEditing(false)
    if (!title && !url) {
      remove()
      return
    }
    ctx.controller.execute({ type: 'setNodeAttrs', path, attrs: { title, url } })
  }

  function remove() {
    setEditing(false)
    ctx.controller.execute({ type: 'deleteBlock', path })
  }

  function cancel() {
    if (attrs.title || attrs.url) {
      setEditing(false)
      return
    }
    remove()
  }

  /** 打开被引用的文档：块级 atom 已吞掉 pointerdown，这里显式跳转 */
  function openDoc() {
    if (!attrs.url) return
    window.open(attrs.url, '_blank', 'noopener,noreferrer')
  }

  function onKeydown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      save()
    }
  }

  return (
    <div
      data-doc-path={pathKey}
      data-doc-link-block
      className="bs-doc-doc-link relative my-[0.65em]"
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <a
        href={attrs.url || undefined}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex max-w-[420px] items-center gap-2 rounded-lg border bg-[var(--bg-color-component)] px-3 py-2 no-underline transition-colors duration-150 hover:border-[var(--brand-color-6)] ${
          selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]'
        } ${attrs.url ? 'cursor-pointer' : 'cursor-default'}`}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          openDoc()
        }}
        onDoubleClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          openEditor()
        }}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--bg-color-component-hover)] text-[length:var(--font-size-caption)] font-semibold text-[var(--brand-color-6)]">
          {t('commonDocEditor.docLinkBadge')}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[length:var(--font-size-body)] text-[var(--text-color-primary)]">
            {label || t('commonDocEditor.docLinkEmpty')}
          </span>
          <span className="truncate text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)]">
            {hint}
          </span>
        </span>
      </a>

      {/* 编辑浮层：Enter 保存、Esc 取消 */}
      {editing ? (
        <span
          className="absolute left-0 top-full z-[var(--z-index-float)] mt-1 flex w-[300px] flex-col gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-component)] p-2 shadow-lg"
          contentEditable={false}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <input
            ref={titleRef}
            type="text"
            className="w-full rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
            placeholder={t('commonDocEditor.docLinkTitlePlaceholder')}
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onKeyDown={onKeydown}
          />
          <input
            type="url"
            className="w-full rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
            placeholder={t('commonDocEditor.docLinkUrlPlaceholder')}
            value={draftUrl}
            onChange={(event) => setDraftUrl(event.target.value)}
            onKeyDown={onKeydown}
          />
          <span className="flex items-center justify-end gap-2">
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
              onClick={cancel}
            >
              {t('commonDocEditor.docLinkCancel')}
            </button>
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--danger-color-6)]"
              onClick={remove}
            >
              {t('commonDocEditor.docLinkDelete')}
            </button>
            <button
              type="button"
              className="rounded bg-[var(--brand-color-6)] px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-anti)]"
              onClick={save}
            >
              {t('commonDocEditor.docLinkSave')}
            </button>
          </span>
        </span>
      ) : null}

      {/* 块级 atom 的光标槽：模型偏移 1（块尾）映射到这里 */}
      <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
        {'\u200B'}
      </span>
    </div>
  )
}

export default BsDocumentDocLinkBlock
