/**
 * 电子表格块：一个小型二维文本表。
 *
 * 只存单元格文本，渲染成只读表格；点击打开浮层，用 TSV 文本编辑（可直接粘贴 Excel 内容），
 * 空表在插入后自动展开编辑，取消且仍为空时把块整块删掉。
 */
import { useEffect, useRef, useState } from 'react'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  docSheetRows,
  formatDocSheetText,
  parseDocSheetText,
} from '@zengchaowu/shared/functions/editor/doc/docSheet'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'

export interface BsDocumentSheetBlockProps {
  node: DocNode
  path: number[]
  selected?: boolean
}

export function BsDocumentSheetBlock({ node, path, selected }: BsDocumentSheetBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const rows = docSheetRows(node)
  const pathKey = docPathKey(path)
  const isEmpty = rows.length === 0

  /** 刚插入的空表直接进入编辑态 */
  const [editing, setEditing] = useState(() => isEmpty && !ctx.readonly)
  const [draft, setDraft] = useState(formatDocSheetText(rows))
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (editing) textareaRef.current?.focus()
  }, [editing])

  function openEditor() {
    if (ctx.readonly || editing) return
    setDraft(formatDocSheetText(rows))
    setEditing(true)
  }

  function remove() {
    setEditing(false)
    ctx.controller.execute({ type: 'deleteBlock', path })
  }

  function save() {
    const nextRows = parseDocSheetText(draft)
    setEditing(false)
    if (!nextRows.length) {
      remove()
      return
    }
    ctx.controller.execute({ type: 'setNodeAttrs', path, attrs: { rows: nextRows } })
  }

  function cancel() {
    if (!isEmpty) {
      setEditing(false)
      return
    }
    remove()
  }

  return (
    <div
      data-doc-path={pathKey}
      data-doc-sheet-block
      className="bs-doc-sheet relative my-[0.65em]"
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {/* 只读表格：单元格不可编辑，改数据走编辑浮层 */}
      <div
        className={`max-w-full overflow-x-auto rounded-lg border ${
          selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]'
        }`}
        onDoubleClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          openEditor()
        }}
      >
        {isEmpty ? (
          <div className="px-3 py-2 text-[length:var(--font-size-caption)] text-[var(--text-color-placeholder)]">
            {t('commonDocEditor.sheetEmpty')}
          </div>
        ) : (
          <table className="w-full border-collapse text-[length:var(--font-size-caption)]">
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={`min-w-[72px] border border-[var(--border-color)] px-2 py-1 text-[var(--text-color-primary)]${
                        rowIndex === 0
                          ? ' bg-[var(--bg-color-component-hover)] font-semibold'
                          : ''
                      }`}
                    >
                      {cell || '\u200B'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 编辑浮层：TSV 文本，Enter 换行，Esc 取消 */}
      {editing ? (
        <div
          className="absolute left-0 top-full z-[var(--z-index-float)] mt-1 flex w-[340px] flex-col gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-component)] p-2 shadow-lg"
          contentEditable={false}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              cancel()
            }
          }}
        >
          <textarea
            ref={textareaRef}
            rows={6}
            className="w-full resize-y rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 font-mono text-[length:var(--font-size-caption)] text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
            placeholder={t('commonDocEditor.sheetPlaceholder')}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <span className="flex items-center justify-end gap-2">
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
              onClick={cancel}
            >
              {t('commonDocEditor.sheetCancel')}
            </button>
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--danger-color-6)]"
              onClick={remove}
            >
              {t('commonDocEditor.sheetDelete')}
            </button>
            <button
              type="button"
              className="rounded bg-[var(--brand-color-6)] px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-anti)]"
              onClick={save}
            >
              {t('commonDocEditor.sheetSave')}
            </button>
          </span>
        </div>
      ) : null}

      {/* 块级 atom 的光标槽 */}
      <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
        {'\u200B'}
      </span>
    </div>
  )
}

export default BsDocumentSheetBlock
