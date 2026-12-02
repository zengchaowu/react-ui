import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  ComponentType,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
} from 'react'
import type { ComponentNode, PageRuntimeContext } from '@zengchaowu/page-dsl'
import {
  getComponentDefinition,
  getPreviewHint,
  getPreviewMock,
  resolveCanvasDisplay,
} from '@zengchaowu/page-dsl'
import DesignerMock from './designer-mocks/DesignerMock'
import type { DndContext } from './dnd'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import './PageNode.css'

/** 节点在父级 slot 中的位置，用于同辈定位插入（before / after） */
export interface PageNodeParentSlot {
  parentId: string
  slotName: string
  index: number
}

export interface PageNodeProps {
  node: ComponentNode
  /** type → 真实 React 组件的映射 */
  componentMap: Record<string, ComponentType<any>>
  selectedId?: string | null
  /** 拖拽上下文；不传则退化为纯渲染（如 Story 预览） */
  dnd?: DndContext
  /** 父级槽位信息；根节点没有 */
  parent?: PageNodeParentSlot
  /**
   * 页面运行时：解释 node.events 里的 DSL 动作（setState / handler）。
   * 不传则只做纯渲染（Story 预览 / 静态演示）。
   */
  runtime?: PageRuntimeContext
  /**
   * 给画布上的真实组件注入事件 handler——让哑巴渲染变成可交互的 Demo。
   *   按 node.id 匹配 → 精准控制某个实例
   *   按 type 匹配 → 同类型所有节点共享 handler
   * 宿主显式注入的 handler 与 DSL events 串行执行（DSL 先、宿主后）。
   */
  handlers?: Record<string, Record<string, (...args: any[]) => void>>
  /** Vue `select` 事件 */
  onSelect?: (id: string) => void
  /** Vue `contextmenu` 事件 */
  onContextMenu?: (id: string, event: ReactMouseEvent) => void
}

/** Vue 具名插槽名 → React slot prop 名（`title-extra` → `titleExtraSlot`） */
function toSlotPropName(slotName: string): string {
  const camel = slotName.replace(/[-_]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase())
  return `${camel}Slot`
}

function hasPaint(el: HTMLElement): boolean {
  const style = getComputedStyle(el)
  const bg = style.backgroundColor
  const hasBackground =
    !!bg && !/^(transparent|rgba?\(\s*0,\s*0,\s*0,\s*0\s*\))$/.test(bg)
  const hasBorder =
    parseFloat(style.borderTopWidth) > 0 || parseFloat(style.borderBottomWidth) > 0
  return (
    hasBackground ||
    (!!style.backgroundImage && style.backgroundImage !== 'none') ||
    (!!style.maskImage && style.maskImage !== 'none') ||
    hasBorder ||
    (!!style.boxShadow && style.boxShadow !== 'none')
  )
}

function hasPaintDeep(host: HTMLElement): boolean {
  if (hasPaint(host)) return true
  const descendants = host.querySelectorAll<HTMLElement>('*')
  for (let i = 0; i < Math.min(descendants.length, 20); i++) {
    if (hasPaint(descendants[i])) return true
  }
  return false
}

/** 字体图标靠 ::before 伪元素出字形，textContent 为空但肉眼可见 */
function hasPseudoContent(host: HTMLElement): boolean {
  const targets = [host, ...Array.from(host.querySelectorAll<HTMLElement>('*')).slice(0, 20)]
  for (const el of targets) {
    for (const pseudo of ['::before', '::after'] as const) {
      const content = getComputedStyle(el, pseudo).content
      if (content && content !== 'none' && content !== 'normal' && content !== '""') return true
    }
  }
  return false
}

/** 容器边缘判定（px）：靠近上下边缘时按「兄弟插入」处理，否则按「放进容器」处理 */
const EDGE = 8

/**
 * PageNode — 递归渲染单个 ComponentNode
 *
 * 核心：按 `componentMap` 取到真实组件动态渲染，slots 里的子节点递归嵌套，形成完整的组件树。
 *
 * 设计器特化：
 *   - 悬停显示极细轮廓，选中显示品牌色描边 + 左上角类型标签
 *   - 未知组件（不在 componentMap 里）显示黄色警告占位
 *   - 拖拽落点解析：由内向外冒泡，最内层可接收的节点胜出
 */
export function PageNode({
  node,
  componentMap,
  selectedId,
  dnd,
  parent,
  runtime,
  handlers,
  onSelect,
  onContextMenu,
}: PageNodeProps) {
  const t = useCwText()

  /** DSL 事件绑定 → React 回调：交给 runtime 顺序执行动作 */
  const dslHandlers = useMemo<Record<string, (...args: unknown[]) => void>>(() => {
    const events = node.events
    if (!events) return {}
    const result: Record<string, (...args: unknown[]) => void> = {}
    for (const [eventName, actions] of Object.entries(events)) {
      result[eventName] = (...args: unknown[]) =>
        void runtime?.runActions(actions, args, eventName, node.id)
    }
    return result
  }, [node.events, node.id, runtime])

  /** props 顶层允许 {$state} 引用，交给 runtime 解析；无 runtime 时按字面量渲染 */
  const boundProps = useMemo<Record<string, unknown>>(() => {
    if (!runtime) return node.props ?? {}
    return runtime.resolveProps(node.props)
  }, [node.props, runtime])

  /** 节点级可见性：缺省可见；无 runtime 时只认字面量 false */
  const isVisible = runtime ? runtime.isNodeVisible(node) : node.visible !== false

  /**
   * 合并两类 handler，同一事件按「DSL 先、宿主后」串行执行：
   *   1. DSL events（声明在 PageDocument 里）
   *   2. 宿主显式注入（node.id 精确 → type 通用），追加执行，不再覆盖 DSL 监听
   */
  const mergedHandlers = useMemo<Record<string, (...args: any[]) => void>>(() => {
    const dsl = dslHandlers
    if (!handlers) return dsl
    const byType = handlers[node.type]
    const byId = handlers[node.id]
    const result: Record<string, (...args: any[]) => void> = { ...dsl }
    for (const source of [byType, byId]) {
      if (!source) continue
      for (const [eventName, hostFn] of Object.entries(source)) {
        const dslFn = result[eventName]
        result[eventName] = dslFn
          ? (...args: any[]) => {
              dslFn(...args)
              hostFn(...args)
            }
          : hostFn
      }
    }
    return result
  }, [dslHandlers, handlers, node.id, node.type])

  const vueComp = componentMap[node.type]
  const isSelected = selectedId === node.id
  /** 示意图区块：只在占位块里渲染，用于「裸渲染为空」的组件 */
  const mockBlocks = useMemo(() => getPreviewMock(node.type), [node.type])
  /** 占位块说明文案：优先取 DESIGNER_PREVIEWS.hint */
  const previewHint = useMemo(() => getPreviewHint(node.type), [node.type])
  const isKnown = !!vueComp

  /** 仅最内层节点显示悬停轮廓，避免整条祖先链一起高亮 */
  const [isHovered, setIsHovered] = useState(false)

  function onMouseOver(event: ReactMouseEvent): void {
    const wrapper = event.currentTarget as HTMLElement
    const target = event.target as HTMLElement | null
    setIsHovered(!!target && target.closest('.page-node-wrapper') === wrapper)
  }

  function onMouseLeaveNode(): void {
    setIsHovered(false)
  }

  const definition = useMemo(() => getComponentDefinition(node.type), [node.type])

  /**
   * 画布布局契约：
   * - block：wrapper 撑满父容器宽度，避免 width:100% / absolute 类组件塌成 0
   * - inline：宽度由内容决定（按钮/标签/图标等）
   */
  const canvasStyle = useMemo<Record<string, string>>(() => {
    const style: Record<string, string> = {}
    if (resolveCanvasDisplay(definition) === 'inline') {
      style.display = 'inline-block'
      style.width = 'auto'
      style.verticalAlign = 'top'
    } else {
      style.display = 'block'
      style.width = '100%'
      style.minWidth = '0'
    }
    const canvas = definition?.canvas
    if (canvas?.minWidth !== undefined) style.minWidth = `${canvas.minWidth}px`
    if (canvas?.minHeight !== undefined) style.minHeight = `${canvas.minHeight}px`
    return style
  }, [definition])

  const defaultChildren = node.slots?.['default'] ?? []
  const namedSlots = Object.entries(node.slots ?? {}).filter(([name]) => name !== 'default')

  /** 容器型组件 + 空 slot → 显示画布占位提示 */
  const hasDefaultSlot = !!definition?.slots?.['default']
  const allSlotsEmpty = Object.keys(definition?.slots ?? {}).every(
    (name) => !(node.slots?.[name]?.length ?? 0),
  )
  const emptyHintText = definition?.canvas?.emptyHint ?? ''
  const isEmptyContainer = !!emptyHintText && allSlotsEmpty

  /** 画布为空：节点下面一个子节点都没有 */
  const hasAnyChildren = Object.values(node.slots ?? {}).some((list) => (list?.length ?? 0) > 0)

  /** 宿主驱动的壳组件（浮动窗口等）：不论是否测量到尺寸，空态一律显示占位 + 示意层 */
  const forceGhost = !!definition?.canvas?.forceGhost && !hasAnyChildren

  const contentRef = useRef<HTMLDivElement | null>(null)
  const [isBlank, setIsBlank] = useState(false)

  /** 有 slot 但没配置 feed 数据也照样塌成 0 高，统一兜底 */
  const showGhost = (isBlank || forceGhost) && !(isEmptyContainer && !hasDefaultSlot)

  const measureBlank = useCallback(() => {
    const host = contentRef.current?.firstElementChild as HTMLElement | null | undefined
    if (!host) {
      setIsBlank(false)
      return
    }
    // 以「有没有可见渲染」为准，而不是高度：进度条这类组件本身只有 6px 高
    const hasText = (host.textContent ?? '').trim().length > 0
    const hasMedia = !!host.querySelector(
      'img,svg,canvas,video,picture,input,button,textarea,select,[contenteditable],[role="textbox"]',
    )
    setIsBlank(!(hasText || hasMedia || hasPaintDeep(host) || hasPseudoContent(host)))
  }, [])

  useEffect(() => {
    measureBlank()
  }, [measureBlank, node.props, node.slots, isVisible])

  useEffect(() => {
    // 首屏异步渲染（图片 / canvas / 字体）后再量一次
    const timer = window.setTimeout(measureBlank, 200)
    return () => {
      window.clearTimeout(timer)
    }
  }, [measureBlank])

  const hoverSide = dnd?.hover && dnd.hover.nodeId === node.id ? dnd.hover.side : null

  const isContainerNode = !!definition?.slots?.['default']
  const canDrag = !!dnd && !!parent

  function setHover(side: 'before' | 'after' | 'inside'): void {
    if (!dnd) return
    if (dnd.hover?.nodeId === node.id && dnd.hover.side === side) return
    dnd.setHover({ nodeId: node.id, side })
  }

  function claim(event: ReactDragEvent, side: 'before' | 'after' | 'inside'): void {
    event.preventDefault()
    event.stopPropagation()
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = dnd?.dragging?.kind === 'move' ? 'move' : 'copy'
    }
    setHover(side)
  }

  function onDragOver(event: ReactDragEvent): void {
    if (!dnd?.dragging) return

    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const nearEdge =
      event.clientY - rect.top <= EDGE || rect.bottom - event.clientY <= EDGE

    // 容器内部（非边缘）→ 放进容器末尾
    if (isContainerNode && !nearEdge && dnd.canAccept(node.id, 'default')) {
      claim(event, 'inside')
      return
    }

    // 作为兄弟节点定位插入（交给父级槽位）
    if (!parent || !dnd.canAccept(parent.parentId, parent.slotName)) return
    claim(event, event.clientY < rect.top + rect.height / 2 ? 'before' : 'after')
  }

  function onDragLeave(): void {
    if (dnd?.hover?.nodeId === node.id) dnd.setHover(null)
  }

  function onDrop(event: ReactDragEvent): void {
    const side = hoverSide
    if (!dnd?.dragging || !side) return

    event.preventDefault()
    event.stopPropagation()

    if (side === 'inside') {
      dnd.insert({
        parentId: node.id,
        slotName: 'default',
        index: defaultChildren.length,
      })
    } else {
      if (!parent) return
      dnd.insert({
        parentId: parent.parentId,
        slotName: parent.slotName,
        index: side === 'before' ? parent.index : parent.index + 1,
      })
    }
    dnd.reset()
  }

  function onHandleDragStart(event: ReactDragEvent): void {
    if (!dnd) return
    dnd.setDragging({ kind: 'move', nodeId: node.id })
    if (event.dataTransfer) {
      // 必须写入数据，否则部分浏览器不触发 drag 流程
      event.dataTransfer.setData('application/x-cw-node', node.id)
      event.dataTransfer.effectAllowed = 'move'
    }
  }

  function onHandleDragEnd(): void {
    dnd?.reset()
  }

  if (!isVisible) return null

  const childrenOf = (slotName: string, list: ComponentNode[]): ReactNode =>
    list.map((child, index) => (
      <PageNode
        key={child.id}
        node={child}
        componentMap={componentMap}
        selectedId={selectedId}
        dnd={dnd}
        parent={{ parentId: node.id, slotName, index }}
        handlers={handlers}
        runtime={runtime}
        onSelect={onSelect}
        onContextMenu={onContextMenu}
      />
    ))

  /** 未知组件 → 占位提示 */
  if (!isKnown) {
    return (
      <div
        className="page-node-unknown"
        data-page-node-id={node.id}
        title={t('designer.canvas.unknownNodeTitle', { type: node.type })}
      >
        ⚠️ {node.type}
      </div>
    )
  }

  const Comp = vueComp
  const slotProps: Record<string, unknown> = {}
  for (const [slotName, children] of namedSlots) {
    slotProps[toSlotPropName(slotName)] = childrenOf(slotName, children)
  }

  const defaultSlotContent = defaultChildren.length ? (
    childrenOf('default', defaultChildren)
  ) : isEmptyContainer && hasDefaultSlot ? (
    <div className="page-node-empty-hint">{emptyHintText}</div>
  ) : null

  return (
    <>
      <div
        className={[
          'page-node-wrapper',
          isSelected ? 'selected' : '',
          isHovered ? 'is-hovered' : '',
          hoverSide === 'inside' ? 'is-drop-inside' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        data-page-node-id={node.id}
        style={canvasStyle}
        onClick={(event) => {
          event.stopPropagation()
          onSelect?.(node.id)
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          onContextMenu?.(node.id, event)
        }}
        onMouseOver={onMouseOver}
        onMouseLeave={onMouseLeaveNode}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        {/* 选中标签：左上角浮动类型徽标 */}
        {isSelected ? (
          <span className="page-node-tag">
            <span className="page-node-tag-icon">{definition?.icon || '◻'}</span>
            <span className="page-node-tag-name">{node.type}</span>
          </span>
        ) : null}

        {/* 插入指示线：作为兄弟节点插入时显示 */}
        {hoverSide === 'before' ? (
          <div className="page-node-drop-line page-node-drop-line--before" />
        ) : null}
        {hoverSide === 'after' ? (
          <div className="page-node-drop-line page-node-drop-line--after" />
        ) : null}

        {/* 拖动已有节点排序（根节点不可移动） */}
        {canDrag ? (
          <div
            className="page-node-drag-handle"
            draggable="true"
            title={t('designer.canvas.dragHandle')}
            onDragStart={(event) => {
              event.stopPropagation()
              onHandleDragStart(event)
            }}
            onDragEnd={onHandleDragEnd}
          >
            ⠿
          </div>
        ) : null}

        <div ref={contentRef} className="page-node-content">
          <Comp {...boundProps} {...mergedHandlers} {...slotProps}>
            {defaultSlotContent}
          </Comp>
        </div>
      </div>

      {/* 只有命名 slot 的容器（如左右分栏）→ 提示放在组件下方，否则组件塌成 0 高 */}
      {isEmptyContainer && !hasDefaultSlot ? (
        <div className="page-node-empty-hint page-node-empty-hint--below">{emptyHintText}</div>
      ) : null}

      {/* 无数据组件 → 画布占位，保证可选中 / 可拖动 */}
      {showGhost ? (
        <div className="page-node-ghost">
          <span className="page-node-ghost-icon">{definition?.icon || '📦'}</span>
          <span className="page-node-ghost-name">{node.type}</span>
          <span className="page-node-ghost-tip">
            {previewHint || emptyHintText || t('designer.canvas.emptyContent')}
          </span>
          {/* 交互态 / 宿主驱动组件：画一张示意图，说明它的形态与用法 */}
          {mockBlocks ? (
            <div className="page-node-ghost-mock pointer-events-none mt-2 w-full text-left">
              <DesignerMock blocks={mockBlocks} />
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

export default PageNode