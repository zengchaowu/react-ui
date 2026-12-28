import type { ComponentType, CSSProperties, ReactNode } from 'react'
import {
  DOC_HARD_BREAK_NODE,
  type DocNode,
} from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  docSelectionCoversBlock,
  docSelectionCoversRange,
} from '@zengchaowu/shared/functions/editor/doc/docSelection'
import {
  docFirstLeafBlock,
  isDocTextBlock,
  isSameDocPath,
} from '@zengchaowu/shared/functions/editor/doc/docTree'
import {
  docMarkClassNames,
  docMarkHref,
  docMarkStyles,
  docNodeIndentStyle,
  docNodeKind,
  docNodeTag,
  docNodeTextAlign,
} from '@zengchaowu/shared/functions/editor/doc/docSchema'
import type { DocNodeViewProps } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import {
  DOC_MAX_COLUMNS,
  DOC_MIN_COLUMNS,
  docColumnsCount,
  docColumnsStyle,
  isDocColumnsNode,
} from '@zengchaowu/shared/functions/editor/doc/docColumns'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'
import { buildDocInlineItems, type DocInlineItem } from '@zengchaowu/ui-shared/components/BsDocumentEditor/inlineItems'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { resolveDocAtomView, resolveDocNodeView } from './nodeViews'

export interface BsDocumentNodeProps {
  node: DocNode
  path: number[]
}

/** 文本块的语义标签（段落 / 代码块 / 标题），由 schema 决定 */
type TextBlockTag = 'p' | 'pre' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

/** 容器标签的通用属性：具体标签由 schema 决定 */
interface ContainerTagProps {
  className?: string
  style?: CSSProperties
  'data-type'?: string
  start?: number
  children?: ReactNode
}

/** 容器节点的视觉 class：属于组件库排版契约，结构信息仍在 schema 里 */
const CONTAINER_CLASS: Record<string, string> = {
  bulletList: 'list-disc pl-6',
  orderedList: 'list-decimal pl-6',
  taskList: 'list-disc pl-6 bs-doc-task-list !list-none !pl-[0.15rem]',
  listItem: 'my-[0.12em]',
  blockquote:
    'my-[0.65em] border-l-[3px] border-[var(--border-color)] py-[0.15rem] pl-[0.85rem] text-[var(--text-color-secondary)]',
  callout: 'bs-doc-callout',
  columns: 'bs-doc-columns group relative my-[0.35em]',
  column: 'bs-doc-column min-w-0',
}

/** 栏数切换档位：2..4（一栏没有意义，再多正文栏宽放不下） */
const COLUMN_OPTIONS = Array.from(
  { length: DOC_MAX_COLUMNS - DOC_MIN_COLUMNS + 1 },
  (_, index) => DOC_MIN_COLUMNS + index,
)

/**
 * 行内渲染项：在 `buildDocInlineItems` 之上补齐「渲染什么」。
 *
 * 文字片段带上 schema 生成的 class / 样式与链接地址，atom 带上注册表里的视图组件，
 * 渲染逻辑因此没有按节点类型的条件分支。
 */
interface DocInlineRenderItem extends Omit<DocInlineItem, 'kind'> {
  kind: 'text' | 'atom' | 'break'
  component?: ComponentType<DocNodeViewProps>
  href?: string | null
  classNames?: string[]
  styles?: Record<string, string>
  selected?: boolean
}

/**
 * 文档树递归渲染。
 *
 * 节点能力来自 shared 的 `docSchema`（标签、是否文本块、行内标记的 class / 样式），
 * 复杂节点（代码块 / 分割线 / 图片 / 表格）走 `nodeViews` 注册表；
 * 这里只剩两件事：文本块渲染行内内容、容器递归渲染子块。
 *
 * `data-doc-path` / `data-doc-offset` 与光标映射约定见 `@zengchaowu/ui-shared/components/BsDocumentEditor/dom`：
 * 文本块带路径、文字片段与行内 atom 带偏移，
 * 于是「文档点 ↔ DOM 位置」可以在不知道渲染细节的情况下互转。
 */
export function BsDocumentNode({ node, path }: BsDocumentNodeProps) {
  const { controller, state, readonly, placeholder, blockRenderKey } = useBsDocumentEditorContext()
  const t = useCommonDocEditorText()
  const pathKey = docPathKey(path)
  const isTextBlock = isDocTextBlock(node)

  const blockStyle: CSSProperties = (() => {
    const align = docNodeTextAlign(node)
    return {
      ...docNodeIndentStyle(node),
      ...(align ? { textAlign: align } : {}),
    }
  })()

  /** 空段落占位符只挂在整篇文档的第一个叶子块上 */
  const showPlaceholder = (() => {
    if (node.type !== 'paragraph') return undefined
    if (node.content?.length) return undefined
    const first = docFirstLeafBlock(state.doc)
    if (!first || !isSameDocPath(first.path, path)) return undefined
    return placeholder || undefined
  })()

  /** 行内 atom 是否被选区完整覆盖 */
  function isInlineAtomSelected(start: number, length: number): boolean {
    if (readonly) return false
    return docSelectionCoversRange(
      state.doc,
      state.selection,
      { path: [...path], offset: start },
      { path: [...path], offset: start + length },
    )
  }

  /** 行内渲染项：文字片段补 class / 样式，atom 补注册表里的视图组件 */
  const inlineRenderItems: DocInlineRenderItem[] = (() => {
    const items: DocInlineRenderItem[] = []
    for (const item of buildDocInlineItems(node.content)) {
      if (item.kind === 'text') {
        const marks = item.node.marks
        items.push({
          ...item,
          kind: 'text',
          href: docMarkHref(marks),
          classNames: docMarkClassNames(marks),
          styles: docMarkStyles(marks),
        })
        continue
      }
      const atom = resolveDocAtomView(item.node.type)
      if (atom) {
        items.push({
          ...item,
          kind: 'atom',
          component: atom.component,
          selected: isInlineAtomSelected(item.start, item.length),
        })
        continue
      }
      if (item.node.type === DOC_HARD_BREAK_NODE) items.push({ ...item, kind: 'break' })
    }
    return items
  })()

  /** 块级 atom 是否被选区完整覆盖（Ctrl+A / 跨块拖选包含整条分割线也算） */
  const blockSelected = (() => {
    if (readonly) return false
    return docSelectionCoversBlock(state.doc, state.selection, path)
  })()

  /** 任务项勾选：写回 item 的 checked 属性 */
  function toggleChecked() {
    if (readonly) return
    controller.execute({
      type: 'setNodeAttrs',
      path,
      attrs: { checked: node.attrs?.checked !== true },
    })
  }

  /** 子节点渲染：列表 / 引用 / 列表项 / 任务项共用 */
  const renderChildren = () =>
    (node.content ?? []).map((child, index) => (
      <BsDocumentNode key={blockRenderKey([...path, index])} node={child} path={[...path, index]} />
    ))

  // 注册表里的复杂节点视图：代码块 / 分割线 / 独占一行的图片与表格
  const leafView = resolveDocNodeView(node.type)
  if (leafView) {
    const LeafView = leafView.component
    return leafView.selectable
      ? <LeafView node={node} path={path} selected={blockSelected} />
      : <LeafView node={node} path={path} />
  }

  // 文本块：段落 / 标题，直接承载行内内容
  if (isTextBlock) {
    const TextTag = docNodeTag(node) as TextBlockTag
    return (
      <TextTag data-doc-path={pathKey} data-placeholder={showPlaceholder} style={blockStyle}>
        {inlineRenderItems.map((item) => {
          // 图片与表格是行内 atom：整块不可编辑，单击进入「节点选中」
          if (item.kind === 'atom' && item.component) {
            const AtomView = item.component
            return (
              <span
                key={item.key}
                data-doc-atom={item.node.type}
                data-doc-offset={item.start}
                className="bs-doc-inline-atom"
                contentEditable={false}
              >
                <AtomView
                  node={item.node}
                  path={[...path, item.index]}
                  inline
                  atomStart={item.start}
                  selected={item.selected}
                />
              </span>
            )
          }
          if (item.kind === 'break') {
            return (
              <br key={item.key} data-doc-atom={DOC_HARD_BREAK_NODE} data-doc-offset={item.start} />
            )
          }
          // 文字片段：链接渲染成 a，其余是带 schema class 的 span
          if (item.href) {
            return (
              <a
                key={item.key}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                data-doc-offset={item.start}
                className={(item.classNames ?? []).join(' ')}
                style={item.styles}
              >
                {item.node.text}
              </a>
            )
          }
          return (
            <span
              key={item.key}
              data-doc-offset={item.start}
              className={(item.classNames ?? []).join(' ')}
              style={item.styles}
            >
              {item.node.text}
            </span>
          )
        })}
        {/* 空块 / 硬换行结尾补占位 <br>：没有它这一块（或换行后的新行）就没有行盒，
            上下方向键进不来，光标也落不下去 */}
        {inlineRenderItems.length === 0 || inlineRenderItems[inlineRenderItems.length - 1]?.kind === 'break' ? <br /> : null}
      </TextTag>
    )
  }

  // 任务项：带勾选框的列表项
  if (node.type === 'taskItem') {
    return (
      <li className="my-[0.12em] flex items-start gap-2" data-type="taskItem">
        <input
          type="checkbox"
          className="mt-[0.45em] h-4 w-4 shrink-0 cursor-pointer accent-[var(--brand-color-6)]"
          checked={node.attrs?.checked === true}
          disabled={readonly}
          contentEditable={false}
          aria-label={t('commonDocEditor.taskCheckbox')}
          onChange={toggleChecked}
        />
        <div className="min-w-0 flex-1">{renderChildren()}</div>
      </li>
    )
  }

  // 未登记的原子节点不渲染，避免把不可编辑内容画成容器
  if (docNodeKind(node.type) !== 'container') return null

  // 其它容器：列表 / 引用 / 分栏
  const ContainerTag = docNodeTag(node) as unknown as ComponentType<ContainerTagProps>
  const orderedStart = (() => {
    const value = Number(node.attrs?.start ?? 1)
    return Number.isFinite(value) && value > 0 ? value : 1
  })()
  const columns = isDocColumnsNode(node)
  const columnsCount = columns ? docColumnsCount(node) : 0

  /** 分栏的栏数切换：绝对定位脱离网格流，hover 时出现 */
  function setColumnsCount(count: number) {
    if (readonly || count === columnsCount) return
    controller.execute({ type: 'setColumnsCount', path, count })
  }

  return (
    <ContainerTag
      className={CONTAINER_CLASS[node.type] ?? ''}
      style={docColumnsStyle(node) as CSSProperties}
      data-type={node.type === 'taskList' ? 'taskList' : undefined}
      start={node.type === 'orderedList' ? orderedStart : undefined}
    >
      {columns && !readonly ? (
        <div
          className="absolute -top-[1.7em] right-0 flex items-center gap-1 rounded-md bg-[var(--bg-color-component)] px-1 py-0.5 opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100"
          contentEditable={false}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          {COLUMN_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              className={`h-5 w-5 rounded text-[length:var(--font-size-caption)] leading-none transition-colors duration-150 ${
                count === columnsCount
                  ? 'bg-[var(--button-brand-tint-active-bg)] text-[var(--brand-color-6)]'
                  : 'text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]'
              }`}
              title={`${t('commonDocEditor.insertColumns')} ${count}`}
              onClick={() => setColumnsCount(count)}
            >
              {count}
            </button>
          ))}
        </div>
      ) : null}
      {renderChildren()}
    </ContainerTag>
  )
}

export default BsDocumentNode
