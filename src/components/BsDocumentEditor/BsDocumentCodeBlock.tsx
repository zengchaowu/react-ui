import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { clampDocumentCodeBlockHeight } from '@zengchaowu/shared/functions/editor/clampDocumentCodeBlockHeight'
import { normalizeDocumentCodeLanguage } from '@zengchaowu/shared/functions/code/normalizeDocumentCodeLanguage'
import { isSupportedMermaidDiagramSource } from '@zengchaowu/shared/functions/markdown/mermaidDiagramPolicy'
import { docInlineText } from '@zengchaowu/shared/functions/editor/doc/docTree'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { isDocSelectionWholeBlock } from '@zengchaowu/shared/functions/editor/doc/docBlockInteraction'
import { selectWholeDocBlockAt } from '@zengchaowu/ui-shared/components/BsDocumentEditor/input/selectWholeDocBlockAt'
import {
  BS_DOCUMENT_CODE_LANGUAGE_OPTIONS,
  isDocumentMermaidLanguage,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/codeBlock'
import { documentCodeFileExtension } from '@zengchaowu/shared/functions/code/documentCodeFileLanguage'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading/CwLoading'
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
  const { controller, readonly, highlightCode, renderMermaid, codeExport, state } =
    useBsDocumentEditorContext()
  const t = useCommonDocEditorText()
  const tShared = useSharedUiText()

  const hostRef = useRef<HTMLDivElement | null>(null)
  const [dragHeight, setDragHeight] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(true)
  const resizeRef = useRef({
    pointerId: null as number | null,
    startY: 0,
    startHeight: 0,
    /** 拖拽期间锁定的块顶位置：高度只允许向下延伸，顶部在视口中不能动 */
    top: 0,
    scroller: null as HTMLElement | null,
    frame: 0,
  })

  /** 正文滚动视口：CwDiv 的 viewport 在容器根节点内部 */
  function resolveResizeScroller(el: HTMLElement): HTMLElement | null {
    const host = el.closest('.bs-doc-scroll, .bs-doc-cell-scroll')
    return host?.querySelector<HTMLElement>('.cw-div__viewport') ?? null
  }

  /**
   * 校正滚动，让代码块顶部在拖动期间保持不动。
   *
   * 块变高会改变虚拟滚动的上方占位（spacer 高度随高度索引重算），视口内容整体位移；
   * 浏览器原生 scroll anchoring 在「拖动块自己就是锚点」时补偿方向相反，表现为上面在动。
   * 这里按块顶在视口中的实际位移反向补偿滚动，保证只有底边跟着手柄走。
   */
  function lockBlockTop() {
    const session = resizeRef.current
    if (session.frame) return
    session.frame = window.requestAnimationFrame(() => {
      session.frame = 0
      const el = hostRef.current
      if (!el || session.pointerId == null) return
      const delta = el.getBoundingClientRect().top - session.top
      if (Math.abs(delta) < 0.5) return
      if (session.scroller) session.scroller.scrollTop += delta
      else window.scrollBy(0, delta)
    })
  }

  const language = normalizeDocumentCodeLanguage(node.attrs?.language)
  const code = docInlineText(node.content)
  const segments = buildDocCodeSegments(
    code,
    highlightCode?.(code, language || undefined) ?? [],
  )

  const isMermaidSource =
    isDocumentMermaidLanguage(language) ||
    (!language && isSupportedMermaidDiagramSource(code))
  const mermaidSupported = isMermaidSource && typeof renderMermaid === 'function'
  /** 默认视图：只读（查看）默认看图表，编辑态默认看源码 */
  const [mermaidMode, setMermaidMode] = useState<'diagram' | 'code'>(readonly ? 'diagram' : 'code')
  const [mermaidSvg, setMermaidSvg] = useState('')
  const [mermaidLoading, setMermaidLoading] = useState(false)
  const [mermaidFailed, setMermaidFailed] = useState(false)
  const mermaidToggleLabel =
    mermaidMode === 'diagram'
      ? t('commonDocEditor.codeBlockMermaidToggleCode')
      : t('commonDocEditor.codeBlockMermaidToggleDiagram')

  useEffect(() => {
    setMermaidMode(readonly ? 'diagram' : 'code')
  }, [readonly])

  useEffect(() => {
    if (!mermaidSupported || !renderMermaid) {
      setMermaidSvg('')
      setMermaidFailed(false)
      setMermaidLoading(false)
      setMermaidMode('code')
      return undefined
    }

    if (mermaidMode !== 'diagram') {
      setMermaidLoading(false)
      return undefined
    }

    let cancelled = false
    setMermaidLoading(true)
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const svg = await renderMermaid(code)
          if (cancelled) return
          setMermaidSvg(svg)
          setMermaidFailed(!svg)
        } catch (error) {
          console.error('[BsDocumentCodeBlock] mermaid render failed', error)
          if (cancelled) return
          setMermaidSvg('')
          setMermaidFailed(true)
        } finally {
          if (!cancelled) setMermaidLoading(false)
        }
      })()
    }, 280)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [code, mermaidMode, mermaidSupported, renderMermaid])

  /** 蓝色边框只表示整块被选中；光标进入块内不高亮 */
  const highlighted = isDocSelectionWholeBlock(state.doc, state.selection, path)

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

  /** 顶栏导出：把代码块原文下载成源码文件（宿主注入下载实现，不注入时不显示按钮） */
  function exportCode() {
    codeExport?.onExport({ code, language })
  }

  const exportLabel = t('commonDocEditor.codeBlockExportFile', {
    ext: documentCodeFileExtension(language),
  })

  /** 点击代码块四边热区：整块选中 */
  function onBorderPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (readonly) return
    event.stopPropagation()
    selectWholeDocBlockAt({
      doc: state.doc,
      path,
      controller,
      event,
      root: event.currentTarget.closest<HTMLElement>('[contenteditable="true"]'),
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
      top: host.getBoundingClientRect().top,
      scroller: resolveResizeScroller(host),
      frame: 0,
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
    lockBlockTop()
  }

  function stopResize(event: ReactPointerEvent<HTMLSpanElement>) {
    const session = resizeRef.current
    if (event.pointerId !== session.pointerId) return
    const handle = event.currentTarget
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
    if (session.frame) {
      cancelAnimationFrame(session.frame)
      session.frame = 0
    }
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
      data-doc-block-box="codeBlock"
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
        actions={
          <>
            {mermaidSupported ? (
              <span
                className="mr-1 inline-flex items-center"
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="rounded px-2 py-1 text-[length:var(--font-size-caption)] leading-none text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                  onClick={(event) => {
                    event.stopPropagation()
                    // 切到预览时源码区会被隐藏，先把焦点移走，避免光标留在不可见的编辑节点里
                    if (mermaidMode === 'code' && document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur()
                    }
                    setMermaidMode((current) => (current === 'diagram' ? 'code' : 'diagram'))
                  }}
                >
                  {mermaidToggleLabel}
                </button>
              </span>
            ) : null}
            {codeExport ? (
              <div
                role="button"
                tabIndex={0}
                className={markdownBase.codeBlockCopyBtn}
                aria-label={exportLabel}
                title={exportLabel}
                onPointerDown={(event) => {
                  event.stopPropagation()
                  event.preventDefault()
                  exportCode()
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  event.stopPropagation()
                  exportCode()
                }}
              >
                <CwIcon name="common--action--download-line" prefix="icon" size={0.75} />
              </div>
            ) : null}
          </>
        }
      >
        {mermaidSupported && mermaidMode === 'diagram' ? (
          <div
            className="min-w-0 py-2"
            contentEditable={false}
            onPointerDown={(event) => event.stopPropagation()}
          >
            {mermaidLoading && !mermaidSvg ? (
              <div
                className="flex min-h-[8rem] items-center justify-center text-[var(--text-color-secondary)]"
                aria-busy="true"
              >
                <CwLoading type="spinner" size="small" />
              </div>
            ) : mermaidFailed ? (
              <div className="space-y-2 rounded bg-[var(--bg-color-component-hover)] p-3">
                <p className="m-0 text-[length:var(--font-size-caption)] leading-relaxed text-[var(--text-color-secondary)]">
                  {t('commonDocEditor.codeBlockMermaidRenderFailed')}
                </p>
                <pre className="m-0 max-h-[20rem] overflow-auto whitespace-pre-wrap break-words font-mono text-[length:var(--font-size-caption)] text-[var(--text-color-primary)]">
                  <code>{code}</code>
                </pre>
              </div>
            ) : mermaidSvg ? (
              <div
                className="mermaid-preview min-w-0 max-w-full overflow-x-auto [&_svg]:mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:max-w-full"
                dangerouslySetInnerHTML={{ __html: mermaidSvg }}
              />
            ) : (
              <div className="min-h-[8rem]" aria-hidden="true" />
            )}
          </div>
        ) : null}
        <pre
          className="m-0 whitespace-pre-wrap break-words font-inherit"
          style={{ display: mermaidSupported && mermaidMode === 'diagram' ? 'none' : undefined }}
        >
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
