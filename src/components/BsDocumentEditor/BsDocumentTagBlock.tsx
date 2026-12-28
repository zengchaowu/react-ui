/**
 * 标签节点视图：行内彩色胶囊，点击后弹出编辑浮层（文本 + 颜色）。
 *
 * 模型里只有「文本 + 颜色」，所以标签不依赖标签表；刚插入的空标签自动展开浮层，
 * 取消且仍为空时把节点整个删掉，避免留下空胶囊。
 */
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  docTagAttrs,
  docTagLabel,
  normalizeDocTagColor,
  normalizeDocTagText,
  DOC_TAG_COLORS,
} from '@zengchaowu/shared/functions/editor/doc/docTag'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'

export interface BsDocumentTagBlockProps {
  node: DocNode
  path: number[]
  inline?: boolean
  atomStart?: number
  selected?: boolean
}

export function BsDocumentTagBlock({ node, path, atomStart, selected }: BsDocumentTagBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const attrs = docTagAttrs(node)
  const label = docTagLabel(node)
  const pathKey = docPathKey(path)

  /** 刚插入的空标签直接进入编辑态 */
  const [editing, setEditing] = useState(() => !attrs.text && !ctx.readonly)
  const [draftText, setDraftText] = useState(attrs.text)
  const [draftColor, setDraftColor] = useState(attrs.color)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  /** 胶囊配色：有自定义色就用它的低透明底，否则跟随主题 */
  const capsuleStyle = attrs.color
    ? { color: attrs.color, backgroundColor: `${attrs.color}1f`, borderColor: `${attrs.color}66` }
    : undefined

  function openEditor() {
    if (ctx.readonly || editing) return
    setDraftText(attrs.text)
    setDraftColor(attrs.color)
    setEditing(true)
  }

  /** 删除标签：行内 atom 按块内偏移 atomStart..+1 删掉 */
  function remove() {
    setEditing(false)
    const start = atomStart ?? 0
    const blockPath = path.slice(0, -1)
    ctx.controller.execute({
      type: 'deleteRange',
      selection: {
        anchor: { path: blockPath, offset: start },
        head: { path: blockPath, offset: start + 1 },
      },
    })
  }

  function save() {
    const text = normalizeDocTagText(draftText)
    setEditing(false)
    if (!text) {
      remove()
      return
    }
    ctx.controller.execute({
      type: 'setNodeAttrs',
      path,
      attrs: { text, color: normalizeDocTagColor(draftColor) },
    })
  }

  function cancel() {
    if (attrs.text) {
      setEditing(false)
      return
    }
    remove()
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
    <span
      data-doc-path={pathKey}
      className={`bs-doc-tag relative inline-flex items-center${
        selected ? ' rounded-full ring-2 ring-[var(--brand-color-6)]' : ''
      }`}
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
        openEditor()
      }}
    >
      {label ? (
        <span
          className="inline-flex items-center rounded-full border border-[var(--brand-color-6)] bg-[var(--bg-color-component-hover)] px-1.5 py-0.5 text-[length:var(--font-size-caption)] leading-[1.4] text-[var(--brand-color-6)]"
          style={capsuleStyle}
        >
          {label}
        </span>
      ) : (
        <span className="inline-flex items-center rounded-full border border-dashed border-[var(--border-color)] px-1.5 py-0.5 text-[length:var(--font-size-caption)] text-[var(--text-color-placeholder)]">
          {t('commonDocEditor.tagEmpty')}
        </span>
      )}

      {/* 编辑浮层：Enter 保存、Esc 取消 */}
      {editing ? (
        <span
          className="absolute left-0 top-full z-[var(--z-index-float)] mt-1 flex w-[240px] flex-col gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-component)] p-2 shadow-lg"
          contentEditable={false}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <input
            ref={inputRef}
            type="text"
            className="w-full rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
            placeholder={t('commonDocEditor.tagPlaceholder')}
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            onKeyDown={onKeydown}
          />
          <span className="flex items-center gap-1">
            {DOC_TAG_COLORS.map((color) => (
              <button
                key={color || 'default'}
                type="button"
                className={`h-4 w-4 rounded-full border${
                  draftColor === color ? ' ring-2 ring-[var(--brand-color-6)]' : ''
                }`}
                style={color ? { backgroundColor: color, borderColor: color } : undefined}
                title={color || t('commonDocEditor.tagColorDefault')}
                onClick={() => setDraftColor(color)}
              >
                {color ? null : (
                  <span className="text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)]">A</span>
                )}
              </button>
            ))}
          </span>
          <span className="flex items-center justify-end gap-2">
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
              onClick={cancel}
            >
              {t('commonDocEditor.tagCancel')}
            </button>
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--danger-color-6)]"
              onClick={remove}
            >
              {t('commonDocEditor.tagDelete')}
            </button>
            <button
              type="button"
              className="rounded bg-[var(--brand-color-6)] px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-anti)]"
              onClick={save}
            >
              {t('commonDocEditor.tagSave')}
            </button>
          </span>
        </span>
      ) : null}
    </span>
  )
}

export default BsDocumentTagBlock
