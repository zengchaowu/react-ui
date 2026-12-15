import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  PointerEvent as ReactPointerEvent,
} from 'react'
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from '@zengchaowu/ui-shared-rich-text-react'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { normalizeDocumentCodeLanguage } from '@zengchaowu/shared/functions/code/normalizeDocumentCodeLanguage'
import { clampDocumentCodeBlockHeight } from '@zengchaowu/shared/functions/editor/clampDocumentCodeBlockHeight'
import { clearBsDocumentNodeSelection } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/nodeSelection'
import { useBsDocumentNodeSelection } from './useBsDocumentNodeSelection'
import { useBsDocumentEditable } from './useBsDocumentEditable'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwMarkdown/texts'
import { BS_DOCUMENT_CODE_LANGUAGE_OPTIONS } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/codeBlock'
import CwMarkdownCodeBlockFrame from '../CwMarkdown/blocks/CwMarkdownCodeBlockFrame'
import { CwSelect } from '../CwSelect/CwSelect'
import { CW_SELECT_POPUP_SHELL_CLASS } from '../CwSelect/styles'
import { CwMarkdownContext } from '../CwMarkdown/context'
import type { CwMarkdownContextValue } from '../CwMarkdown/types'
import { markdownBase } from '../CwMarkdown/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useSharedUiText } from '../../i18n/domains/sharedUi'
import '../CwMarkdown/blocks/cw-markdown-code-highlight.css'

const noop = () => {}
const languagePopupClass = [
  CW_SELECT_POPUP_SHELL_CLASS,
  '[&_[role=listbox]]:!max-h-56 [&_[role=option]]:!text-xs',
].join(' ')

export function BsDocumentCodeBlockNodeView({
  editor,
  node,
  getPos,
  updateAttributes,
}: NodeViewProps) {
  const tDoc = useCommonDocEditorText()
  const tShared = useSharedUiText()
  const editable = useBsDocumentEditable(editor)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const [dragHeight, setDragHeight] = useState<number | null>(null)
  /** 与代码块框架同步的折叠状态：收起时隐藏高度拖拽手柄 */
  const [codeBlockExpanded, setCodeBlockExpanded] = useState(true)
  const resize = useRef<{ pointerId: number | null; startY: number; startHeight: number; currentHeight: number }>({
    pointerId: null,
    startY: 0,
    startHeight: 0,
    currentHeight: 0,
  })
  const language = normalizeDocumentCodeLanguage(node.attrs.language)
  const nodeHeight = typeof node.attrs.height === 'number' && node.attrs.height > 0
    ? node.attrs.height
    : null
  const displayHeight = dragHeight ?? nodeHeight
  const plainTextLabel = tDoc('commonDocEditor.codeBlockPlainText')
  const copyAriaLabel = tShared('sharedUi.markdown.codeBlockCopyAriaLabel')
  const previewAriaLabel = tShared('sharedUi.markdown.codeBlockPreviewAriaLabel')
  const expandAriaLabel = tShared('sharedUi.markdown.codeBlockExpandAriaLabel')
  const collapseAriaLabel = tShared('sharedUi.markdown.codeBlockCollapseAriaLabel')
  const { solelySelected, inSelection } = useBsDocumentNodeSelection(editor, getPos)
  const languageOptions = useMemo(() => {
    const options = [
      { value: '', label: plainTextLabel },
      ...BS_DOCUMENT_CODE_LANGUAGE_OPTIONS,
    ]
    if (language && !options.some((option) => option.value === language)) {
      options.push({ value: language, label: language })
    }
    return options
  }, [language, plainTextLabel])
  const texts = useMemo(() => ({
    ...defaultTexts,
    codeBlockCopyAriaLabel: copyAriaLabel,
    codeBlockPreviewAriaLabel: previewAriaLabel,
    codeBlockExpandAriaLabel: expandAriaLabel,
    codeBlockCollapseAriaLabel: collapseAriaLabel,
  }), [copyAriaLabel, previewAriaLabel, expandAriaLabel, collapseAriaLabel])
  const context = useMemo<CwMarkdownContextValue>(() => ({
    styles: markdownBase,
    texts,
    disabled: false,
    readonly: !editable,
    size: 'medium',
    onLinkClick: noop,
    onImageClick: noop,
    onImageContextMenu: noop,
    onCodeBlockCopy: ({ code }) => {
      void copyTextToClipboard(code)
    },
    onCodeBlockPreview: noop,
    codeBlockPreviewLanguages: [],
    codeBlockExtensions: [],
    inlineImageExtensions: [],
    codeBlockDefaultExpanded: true,
  }), [editable, texts])

  function onLanguageChange(value: unknown) {
    if (typeof value !== 'string') return
    updateAttributes({ language: value || null })
  }

  function selectSelf(event: ReactPointerEvent<HTMLElement>) {
    if (!editable) return
    event.preventDefault()
    event.stopPropagation()
    editor.commands.setNodeSelection(getPos())
  }

  /** 滚动条事件不交给 ProseMirror，其余区域保持正常文本交互。 */
  function onWrapperPointerDown(event: ReactPointerEvent<HTMLElement>) {
    const target = event.target
    if (target instanceof Element && target.closest('.cw-div__scrollbar')) event.stopPropagation()
  }

  useEffect(() => {
    if (!solelySelected) return
    function onDocumentPointerDown(event: PointerEvent) {
      if (!(event.target instanceof Element)) return
      const target = event.target
      const wrapper = contentRef.current?.closest('[data-node-view-wrapper]')
      if (wrapper?.contains(target) || target.closest('.cw-popup')) return
      const pos = getPos()
      // 等编辑器先处理本次点击；其它文本已产生新选区时无需再清理。
      queueMicrotask(() => clearBsDocumentNodeSelection(editor, pos))
    }
    document.addEventListener('pointerdown', onDocumentPointerDown)
    return () => document.removeEventListener('pointerdown', onDocumentPointerDown)
  }, [editor, solelySelected, getPos, node])

  function startResize(event: ReactPointerEvent<HTMLSpanElement>) {
    const element = contentRef.current?.closest('.cw-div') ?? contentRef.current
    if (!element) return
    event.preventDefault()
    const startHeight = element.getBoundingClientRect().height
    resize.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight,
      currentHeight: Math.round(startHeight),
    }
    setDragHeight(resize.current.currentHeight)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onResizeMove(event: ReactPointerEvent<HTMLSpanElement>) {
    const state = resize.current
    if (event.pointerId !== state.pointerId) return
    state.currentHeight = clampDocumentCodeBlockHeight(
      state.startHeight,
      event.clientY - state.startY,
      window.innerHeight,
    )
    setDragHeight(state.currentHeight)
  }

  function stopResize(event: ReactPointerEvent<HTMLSpanElement>) {
    const state = resize.current
    if (event.pointerId !== state.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    resize.current.pointerId = null
    updateAttributes({ height: state.currentHeight })
    setDragHeight(null)
  }

  return (
    <NodeViewWrapper
      className="cw-markdown group relative block"
      onPointerDown={onWrapperPointerDown}
    >
      <CwMarkdownContext.Provider value={context}>
        <CwMarkdownCodeBlockFrame
          languageLabel={editable ? undefined : language || undefined}
          actions={editable ? (
            <div
              className="mr-1"
              data-cw-md-code-action
              contentEditable={false}
              onPointerDown={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <CwSelect
                value={language}
                options={languageOptions}
                inputAppearance="plain"
                popupPlacement="bottom"
                popupClass={languagePopupClass}
                className="[&_.cw-input]:!text-xs [&_.cw-input_input]:!text-xs"
                size="small"
                onChange={onLanguageChange}
              />
            </div>
          ) : undefined}
          copyText={node.textContent}
          contentHeight={displayHeight}
          borderInteractive={editable}
          highlighted={editable && inSelection}
          onBorderPointerDown={selectSelf}
          onExpandedChange={setCodeBlockExpanded}
        >
          <div ref={contentRef} className={markdownBase.codeBlockInner}>
            <pre className="!m-0 !rounded-none whitespace-pre-wrap break-words !border-0 !bg-transparent !p-0 font-mono">
              <NodeViewContent as="code" className="hljs !rounded-none !bg-transparent !p-0" />
            </pre>
          </div>
        </CwMarkdownCodeBlockFrame>
      </CwMarkdownContext.Provider>
      {editable && codeBlockExpanded ? (
        <span
          className={`absolute bottom-0 left-1/2 z-[999] flex h-3 w-[86px] select-none -translate-x-1/2 translate-y-1/2 cursor-row-resize items-center justify-center rounded-full bg-white shadow-[0_0_1px_rgba(0,0,0,0.16),0_1px_4px_rgba(23,26,29,0.16)] transition-all duration-200 ${solelySelected || inSelection || dragHeight !== null ? 'opacity-100' : 'opacity-0'}`}
          role="separator"
          aria-orientation="horizontal"
          aria-label={tDoc('commonDocEditor.codeBlockResizeHeight')}
          contentEditable={false}
          onPointerDown={(event) => {
            event.stopPropagation()
            startResize(event)
          }}
          onPointerMove={(event) => {
            event.stopPropagation()
            onResizeMove(event)
          }}
          onPointerUp={(event) => {
            event.stopPropagation()
            stopResize(event)
          }}
          onPointerCancel={(event) => {
            event.stopPropagation()
            stopResize(event)
          }}
          onClick={(event) => event.stopPropagation()}
        >
          <svg width="13" height="5" viewBox="0 0 13 5" fill="none" aria-hidden="true">
            <path d="M1 1H12" stroke="#171A1D" strokeOpacity="0.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M1 4H12" stroke="#171A1D" strokeOpacity="0.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      ) : null}
    </NodeViewWrapper>
  )
}

export default BsDocumentCodeBlockNodeView
