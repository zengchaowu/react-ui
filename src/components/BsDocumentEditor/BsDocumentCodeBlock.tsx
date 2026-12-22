import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { clampDocumentCodeBlockHeight } from '@zengchaowu/shared/functions/editor/clampDocumentCodeBlockHeight'
import { normalizeDocumentCodeLanguage } from '@zengchaowu/shared/functions/code/normalizeDocumentCodeLanguage'
import { docInlineText } from '@zengchaowu/shared/functions/editor/doc/docTree'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  compareDocPoints,
  docBlockEndPoint,
  docBlockStartPoint,
} from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { BS_DOCUMENT_CODE_LANGUAGE_OPTIONS } from '@zengchaowu/ui-shared/components/BsDocumentEditor/codeBlock'
import { CwSelect } from '../CwSelect/CwSelect'
import { CwMarkdownCodeBlockFrame } from '../CwMarkdown/blocks/CwMarkdownCodeBlockFrame'
import { markdownBase } from '../CwMarkdown/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useSharedUiText } from '../../i18n/domains/sharedUi'
import { showMessage } from '../../utils/appMessage'
import '../CwMarkdown/blocks/cw-markdown-code-highlight.css'
import { useBsDocumentEditorContext } from './context'
import { buildDocCodeSegments } from '@zengchaowu/ui-shared/components/BsDocumentEditor/inlineItems'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'

export interface BsDocumentCodeBlockProps {
  node: DocNode
  path: number[]
}

/**
 * 文档代码块：语法高亮、语言切换、复制、折叠与高度拖拽。
 *
 * 外壳直接复用 CwMarkdown 的 `CwMarkdownCodeBlockFrame`（折叠、选中外框、工具栏一致）；
 * 高亮函数由宿主注入（`state.highlightCode`），组件库不依赖 highlight.js；
 * 编辑本身仍走统一的文本块路径，正文容器上带 `data-doc-path`，光标映射与段落一致；
 * 标记放在带内边距的容器上，点击代码块留白也能命中块并落光标。
 */
export function BsDocumentCodeBlock({ node, path }: BsDocumentCodeBlockProps) {
  const { controller, readonly, highlightCode, state } = useBsDocumentEditorContext()
  const t = useCommonDocEditorText()
  const tShared = useSharedUiText()

  const hostRef = useRef<HTMLDivElement | null>(null)
  const [dragHeight, setDragHeight] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(true)
  const resizeRef = useRef({ pointerId: null as number | null, startY: 0, startHeight: 0 })

  const language = normalizeDocumentCodeLanguage(node.attrs?.language)
  const code = docInlineText(node.content)
  const segments = buildDocCodeSegments(
    code,
    highlightCode?.(code, language || undefined) ?? [],
  )

  const anchor = state.selection.anchor
  const head = state.selection.head
  const from = compareDocPoints(anchor, head) <= 0 ? anchor : head
  const to = from === anchor ? head : anchor
  /** 边框高亮：整块被选中或光标位于代码块内部 */
  // 右侧光标槽在代码块外面，不算代码块处于编辑状态
  const highlighted =
    anchor.affinity !== 'block-right' &&
    head.affinity !== 'block-right' &&
    compareDocPoints(to, docBlockStartPoint(path)) >= 0 &&
    compareDocPoints(from, docBlockEndPoint(state.doc, path)) <= 0

  const rawHeight = node.attrs?.height
  const nodeHeight = typeof rawHeight === 'number' && rawHeight > 0 ? rawHeight : null
  /** 正文区高度：拖拽中取拖拽值，否则取节点属性；null 表示默认自适应高度 */
  const displayHeight = dragHeight ?? nodeHeight

  const languageOptions = [
    { value: '', label: t('commonDocEditor.codeBlockPlainText') },
    ...BS_DOCUMENT_CODE_LANGUAGE_OPTIONS.map((item) => ({ value: item.value, label: item.label })),
  ]

  const frameTexts = {
    codeBlockCopyAriaLabel: tShared('sharedUi.markdown.codeBlockCopyAriaLabel'),
    codeBlockExpandAriaLabel: tShared('sharedUi.markdown.codeBlockExpandAriaLabel'),
    codeBlockCollapseAriaLabel: tShared('sharedUi.markdown.codeBlockCollapseAriaLabel'),
  }

  function onLanguageChange(value: unknown) {
    if (typeof value !== 'string') return
    controller.execute({
      type: 'setNodeAttrs',
      path,
      attrs: { language: value || null },
    })
  }

  async function copyCode() {
    const ok = await copyTextToClipboard(code)
    showMessage(
      ok ? t('commonDocEditor.codeBlockCopied') : t('commonDocEditor.codeBlockCopyFailed'),
      ok ? 'success' : 'error',
    )
  }

  /** 点击代码块四边热区：整块选中 */
  function onBorderPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (readonly) return
    event.preventDefault()
    event.stopPropagation()
    const anchorPoint = docBlockStartPoint(path)
    const headPoint = docBlockEndPoint(state.doc, path)
    const host = event.currentTarget.closest<HTMLElement>('[contenteditable="true"]')
    host?.focus()
    controller.execute({
      type: 'setSelection',
      selection: { anchor: anchorPoint, head: headPoint },
    })
  }

  function startResize(event: ReactPointerEvent<HTMLSpanElement>) {
    if (readonly) return
    const host = hostRef.current
    if (!host) return
    event.preventDefault()
    event.stopPropagation()
    const body = host.querySelector<HTMLElement>('[data-cw-md-code-body]') ?? host
    resizeRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: body.getBoundingClientRect().height,
    }
    setDragHeight(Math.round(resizeRef.current.startHeight))
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onResizeMove(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    if (event.pointerId !== session.pointerId) return
    setDragHeight(
      clampDocumentCodeBlockHeight(session.startHeight, event.clientY - session.startY, window.innerHeight),
    )
  }

  function stopResize(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    if (event.pointerId !== session.pointerId) return
    const handle = event.currentTarget
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
    const height = clampDocumentCodeBlockHeight(
      session.startHeight,
      event.clientY - session.startY,
      window.innerHeight,
    )
    session.pointerId = null
    setDragHeight(null)
    controller.execute({ type: 'setNodeAttrs', path, attrs: { height } })
  }

  return (
    <div
      ref={hostRef}
      className="bs-doc-code-block group relative my-[0.65em]"
      data-doc-code-block=""
      data-doc-code={language || null}
    >
      <CwMarkdownCodeBlockFrame
        className="!my-0"
        copyText={code}
        contentHeight={displayHeight}
        contentHeightTransition={dragHeight == null}
        highlighted={highlighted}
        borderInteractive={!readonly}
        onBorderPointerDown={onBorderPointerDown}
        onExpandedChange={setExpanded}
        texts={frameTexts}
        copyHandler={() => {
          void copyCode()
        }}
        languageContent={
          readonly ? (
            <span className={markdownBase.codeBlockLang}>
              {language || t('commonDocEditor.codeBlockPlainText')}
            </span>
          ) : (
            <span
              onPointerDown={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <CwSelect
                value={language}
                options={languageOptions}
                inputAppearance="plain"
                popupPlacement="bottom"
                size="small"
                className="[&_.cw-input]:!text-xs [&_.cw-input_input]:!text-xs"
                onChange={onLanguageChange}
              />
            </span>
          )
        }
      >
        <pre className="m-0 whitespace-pre-wrap break-words font-inherit">
          <code
            className={`hljs block ${markdownBase.codeBlockInner}`}
            data-doc-path={docPathKey(path)}
          >
            {segments.map((segment) => (
              <span key={`${segment.start}`} className={segment.className}>
                {segment.text}
              </span>
            ))}
            {segments.length === 0 || code.endsWith('\n') ? <br /> : null}
          </code>
        </pre>
      </CwMarkdownCodeBlockFrame>
      {!readonly && expanded ? (
        <span
          className="absolute bottom-0 left-1/2 z-[var(--z-index-sticky)] flex h-3 w-[86px] select-none -translate-x-1/2 translate-y-1/2 cursor-row-resize items-center justify-center rounded-full bg-[var(--bg-color-container)] opacity-0 shadow-[0_0_1px_rgba(0,0,0,0.16),0_1px_4px_rgba(23,26,29,0.16)] transition-opacity duration-200 group-hover:opacity-100"
          role="separator"
          aria-orientation="horizontal"
          aria-label={t('commonDocEditor.codeBlockResizeHeight')}
          contentEditable={false}
          onPointerDown={startResize}
          onPointerMove={onResizeMove}
          onPointerUp={stopResize}
          onPointerCancel={stopResize}
          onClick={(event) => event.stopPropagation()}
        >
          <svg width="13" height="5" viewBox="0 0 13 5" fill="none" aria-hidden="true">
            <path d="M1 1H12" stroke="var(--text-color-primary)" strokeOpacity="0.4" strokeLinecap="round" />
            <path d="M1 4H12" stroke="var(--text-color-primary)" strokeOpacity="0.4" strokeLinecap="round" />
          </svg>
        </span>
      ) : null}
    </div>
  )
}

export default BsDocumentCodeBlock
