import { useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { CwIcon } from '../../CwIcon'
import { CwDiv } from '../../CwDiv'
import { useCwMarkdownContext } from '../context'

const BORDER_HIT_CLASSES = [
  'inset-x-0 top-0 h-[3px]',
  'inset-x-0 bottom-0 h-[3px]',
  'inset-y-0 left-0 w-[3px]',
  'inset-y-0 right-0 w-[3px]',
]

export interface CwMarkdownCodeBlockFrameProps {
  /** 顶栏语言标签；不传则不展示 */
  languageLabel?: string
  /** 自定义语言区域，如编辑器内的语言选择器 */
  languageContent?: ReactNode
  /** 复制按钮写入剪贴板的文本 */
  copyText: string
  /** 初始是否展开正文（默认 true） */
  defaultExpanded?: boolean
  /** 可编辑代码块正文高度；普通 Markdown 不传 */
  contentHeight?: number | null
  /** 仅点击最外框本身时触发，子内容不会冒泡成整块选中 */
  onBorderPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void
  /** 是否启用四边 3px 选中热区 */
  borderInteractive?: boolean
  /** 高亮外框：整块选中或光标位于代码块内部 */
  highlighted?: boolean
  /** 折叠状态变化；宿主的附加手柄（如文档代码块高度拖拽）据此显隐 */
  onExpandedChange?: (expanded: boolean) => void
  /** 顶栏操作区（渲染在复制按钮左侧），如代码块执行按钮 */
  actions?: ReactNode
  children?: ReactNode
}

export function CwMarkdownCodeBlockFrame({
  languageLabel,
  languageContent,
  copyText,
  defaultExpanded = true,
  contentHeight,
  onBorderPointerDown,
  onExpandedChange,
  borderInteractive = false,
  highlighted = false,
  actions,
  children,
}: CwMarkdownCodeBlockFrameProps) {
  const ctx = useCwMarkdownContext()
  const [expanded, setExpanded] = useState(defaultExpanded)

  function toggleExpand() {
    const next = !expanded
    setExpanded(next)
    onExpandedChange?.(next)
  }

  function onToggleKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    toggleExpand()
  }

  function onCopyCode(event: MouseEvent<HTMLDivElement>) {
    const text = copyText
    if (!text) return
    ctx.onCodeBlockCopy({ code: text, event })
  }

  return (
    <div
      className={[
        ctx.styles.codeBlock,
        highlighted ? '!border-[var(--brand-color-6)]' : '',
        borderInteractive ? 'transition-colors hover:!border-[var(--brand-color-6)]' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {borderInteractive && onBorderPointerDown
        ? BORDER_HIT_CLASSES.map((hitClass) => (
            <span
              key={hitClass}
              className={`absolute z-10 cursor-pointer ${hitClass}`}
              aria-hidden="true"
              contentEditable={false}
              onPointerDown={onBorderPointerDown}
            />
          ))
        : null}
      <div
        className={[ctx.styles.codeBlockToolbar, expanded ? ctx.styles.codeBlockToolbarDivider : '']
          .filter(Boolean)
          .join(' ')}
        contentEditable={false}
      >
        <span
          role="button"
          tabIndex={0}
          data-cw-md-code-toggle
          className={ctx.styles.codeBlockToggleBtn}
          aria-label={
            expanded
              ? ctx.texts.codeBlockCollapseAriaLabel
              : ctx.texts.codeBlockExpandAriaLabel
          }
          onClick={(event) => {
            event.stopPropagation()
            toggleExpand()
          }}
          onKeyDown={onToggleKeyDown}
        >
          <span
            className={[
              'inline-flex transition-transform duration-200 ease-out',
              expanded ? 'rotate-180' : 'rotate-0',
            ].join(' ')}
          >
            <CwIcon
              name="common--dir--arrow-down-line"
              prefix="icon"
              size={0.75}
            />
          </span>
        </span>
        {languageContent ?? (languageLabel ? (
          <span className={ctx.styles.codeBlockLang}>{languageLabel}</span>
        ) : null)}
        <div className="min-w-0 flex-1 self-stretch" aria-hidden="true" />
        {actions}
        <div
          role="button"
          tabIndex={0}
          data-cw-md-code-copy
          className={ctx.styles.codeBlockCopyBtn}
          aria-label={ctx.texts.codeBlockCopyAriaLabel}
          onClick={(event) => {
            event.stopPropagation()
            onCopyCode(event)
          }}
        >
          <CwIcon name="common--action--copy-line" prefix="icon" size={0.75} />
        </div>
      </div>
      <div
        className={ctx.styles.codeBlockExpand}
        style={{
          gridTemplateRows: expanded ? '1fr' : '0fr',
          overflow: 'hidden',
          transition: 'grid-template-rows 280ms cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <CwDiv
          className={ctx.styles.codeBlockExpandInner}
          style={
            contentHeight
              ? {
                  height: expanded ? `${contentHeight}px` : '0px',
                  minHeight: expanded ? undefined : 0,
                  maxHeight: 'none',
                  transition: 'height 280ms cubic-bezier(0.4, 0, 0.2, 1)',
                }
              : undefined
          }
          persistScrollbar
          data-cw-md-code-action
        >
          {children}
        </CwDiv>
      </div>
    </div>
  )
}

export default CwMarkdownCodeBlockFrame
