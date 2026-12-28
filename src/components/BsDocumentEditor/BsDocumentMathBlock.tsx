/**
 * 公式节点视图：行内与块级共用。
 *
 * 模型里只有 LaTeX 源码，排版由宿主注入的 `renderFormula` 现算
 * （组件库不引 KaTeX）；未注入时退回源码文本，编辑能力不受影响。
 * 点击公式进入编辑，刚插入的空公式自动打开编辑器，省一次点击。
 */
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { docMathLatex, normalizeDocMathLatex } from '@zengchaowu/shared/functions/editor/doc/docMath'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'

export interface BsDocumentMathBlockProps {
  node: DocNode
  path: number[]
  inline?: boolean
  atomStart?: number
  selected?: boolean
}

export function BsDocumentMathBlock({ node, path, inline, atomStart, selected }: BsDocumentMathBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const latex = docMathLatex(node)
  const display = inline !== true
  const pathKey = docPathKey(path)

  const render = ctx.renderFormula
  const rendered = render && latex ? render(latex, { display }) : ''

  /** 刚插入的空公式直接进入编辑态 */
  const [editing, setEditing] = useState(() => !latex && !ctx.readonly)
  const [draft, setDraft] = useState(latex)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (editing) textareaRef.current?.focus()
  }, [editing])

  const draftHtml = (() => {
    const value = normalizeDocMathLatex(draft)
    return render && value ? render(value, { display }) : ''
  })()

  function openEditor() {
    if (ctx.readonly || editing) return
    setDraft(latex)
    setEditing(true)
  }

  function closeEditor() {
    setEditing(false)
  }

  function save() {
    const value = normalizeDocMathLatex(draft)
    setEditing(false)
    if (value === latex) return
    ctx.controller.execute({ type: 'setNodeAttrs', path, attrs: { latex: value } })
  }

  /**
   * 删除公式：行内公式按一个 atom 删掉（块内偏移 atomStart..+1），
   * 块级公式整块摘掉；源码为空时「取消」也走这里，避免留下空 atom。
   */
  function remove() {
    setEditing(false)
    if (inline) {
      const start = atomStart ?? 0
      const blockPath = path.slice(0, -1)
      ctx.controller.execute({
        type: 'deleteRange',
        selection: {
          anchor: { path: blockPath, offset: start },
          head: { path: blockPath, offset: start + 1 },
        },
      })
      return
    }
    ctx.controller.execute({ type: 'deleteBlock', path })
  }

  function cancel() {
    if (latex) {
      closeEditor()
      return
    }
    remove()
  }

  function onKeydown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
      return
    }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      save()
    }
  }

  const content = rendered ? (
    <span className="bs-doc-math-render" dangerouslySetInnerHTML={{ __html: rendered }} />
  ) : (
    <span className="bs-doc-math-raw font-mono text-[var(--brand-color-6)]">
      {latex || t('commonDocEditor.mathEmpty')}
    </span>
  )

  const editor = editing ? (
    <span
      className="absolute left-0 top-full z-[var(--z-index-float)] mt-1 flex w-[320px] flex-col gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-component)] p-2 shadow-lg"
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <textarea
        ref={textareaRef}
        className="h-16 w-full resize-none rounded border border-[var(--border-color)] bg-transparent p-1.5 font-mono text-[length:var(--font-size-caption)] text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
        placeholder={t('commonDocEditor.mathPlaceholder')}
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeydown}
      />
      {draftHtml ? (
        <span
          className="bs-doc-math-preview min-h-[1.5em] overflow-x-auto px-1 text-[var(--text-color-primary)]"
          dangerouslySetInnerHTML={{ __html: draftHtml }}
        />
      ) : null}
      <span className="flex items-center justify-end gap-2">
        <button
          type="button"
          className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
          onClick={cancel}
        >
          {t('commonDocEditor.mathCancel')}
        </button>
        <button
          type="button"
          className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--danger-color-6)]"
          onClick={remove}
        >
          {t('commonDocEditor.mathDelete')}
        </button>
        <button
          type="button"
          className="rounded bg-[var(--brand-color-6)] px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-anti)]"
          onClick={save}
        >
          {t('commonDocEditor.mathSave')}
        </button>
      </span>
    </span>
  ) : null

  const className = `bs-doc-math relative ${
    inline ? 'inline-flex items-center' : 'my-[0.55em] flex flex-col items-center'
  }${selected ? ' rounded bg-[var(--button-brand-tint-active-bg)]' : ''}`

  // 行内公式是 span，块级公式是 div：两者共用同一份渲染与编辑面板
  if (inline) {
    return (
      <span
        className={className}
        contentEditable={false}
        onPointerDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
          openEditor()
        }}
      >
        {content}
        {editor}
      </span>
    )
  }

  return (
    <div
      data-doc-path={pathKey}
      data-doc-block-math
      data-latex={latex}
      className={className}
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
        openEditor()
      }}
    >
      {content}
      {/* 块级 atom 的光标槽：模型偏移 1（块尾）映射到这里 */}
      <span data-doc-block-caret className="bs-doc-block-caret" aria-hidden="true">
        {'\u200B'}
      </span>
      {editor}
    </div>
  )
}

export default BsDocumentMathBlock
