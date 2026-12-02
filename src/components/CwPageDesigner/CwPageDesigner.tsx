import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  ComponentType,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
} from 'react'
import type {
  ComponentNode,
  HandlerRegistry,
  PageDocument,
  PageRuntimeContext,
} from '@zengchaowu/page-dsl'
import {
  createInitialState,
  createPageRuntime,
  createPreviewNode,
  getComponentDefinition,
} from '@zengchaowu/page-dsl'
import PageNode from './PageNode'
import PageLayerHost from './PageLayerHost'
import { generatedReactMap } from './reactMap'
import type { LayerHostAdapters } from './layer-hosts'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import {
  panelDrag,
  type DndContext,
  type DragPayload,
  type DropComponentPayload,
  type HoverState,
  type InsertTarget,
  type MoveNodePayload,
} from './dnd'
import './CwPageDesigner.css'

export interface CwPageDesignerProps {
  /** 页面 DSL */
  document: PageDocument
  /** 当前选中的组件实例 id（PropertyPanel 同步用） */
  selectedId?: string | null
  /**
   * 画布上真实 React 组件的事件 handler 透传（宿主显式注入）。
   *   key = node.id 或 component type
   *   value = { 'submit': (text) => {...}, 'update:modelValue': (v) => {...} }
   * DSL 里声明的事件（node.events）优先级低于这里的注入。
   */
  handlers?: Record<string, Record<string, (...args: any[]) => void>>
  /**
   * DSL 事件里 handler 动作的实现表（key === HandlerDefinition.name）。
   * 只在页面里声明名字，实现由宿主在这里注入。
   */
  handlerRegistry?: HandlerRegistry
  /** 浮层宿主适配器覆盖项（key 为 'dialog' | 'sheet'）。 */
  layerAdapters?: LayerHostAdapters
  /** type → 真实 React 组件映射；缺省使用自动生成的 reactMap */
  componentMap?: Record<string, ComponentType<any>>
  /** 选中变化（Vue `select`） */
  onSelect?: (id: string | null) => void
  /** 从组件库拖入新组件 → 请求宿主插到指定位置（Vue `drop-component`） */
  onDropComponent?: (payload: DropComponentPayload) => void
  /** 拖动画布内已有节点 → 请求宿主移动到指定位置（Vue `move-node`） */
  onMoveNode?: (payload: MoveNodePayload) => void
  /** 画布内节点被右键点击 → 宿主决定弹什么菜单（Vue `node-contextmenu`） */
  onNodeContextMenu?: (id: string, event: ReactMouseEvent) => void
}

function findNode(
  node: ComponentNode | null | undefined,
  id: string,
): ComponentNode | null {
  if (!node) return null
  if (node.id === id) return node
  for (const children of Object.values(node.slots ?? {})) {
    for (const child of children) {
      const found = findNode(child, id)
      if (found) return found
    }
  }
  return null
}

/**
 * CwPageDesigner — 低代码页面设计器（渲染层）
 *
 * 职责：按 Page DSL JSON 动态挂载真实组件树。
 * 它本身不做 PropertyPanel 编辑——那是上层设计器的事。
 * 这个组件只负责：
 *   1. 接收 PageDocument DSL
 *   2. 按 DSL 递归渲染真实组件
 *   3. 提供选中态（蓝色 outline）
 *   4. 解析拖拽落点，回调「插入/移动」请求（真正的写入由宿主完成）
 *
 * 架构：顶层容器 + PageNode（递归单元）+ dnd 上下文（落点解析）
 */
export function CwPageDesigner({
  document,
  selectedId,
  handlers,
  handlerRegistry,
  layerAdapters,
  componentMap,
  onSelect,
  onDropComponent,
  onMoveNode,
  onNodeContextMenu,
}: CwPageDesignerProps) {
  const t = useCwText()

  /** type → 真实 React 组件映射 */
  const resolvedComponentMap = componentMap ?? generatedReactMap

  const documentRef = useRef(document)
  documentRef.current = document

  // ---------------------------------------------------------------------------
  // 页面运行时 —— 画布上的事件 / 弹层预览都走 DSL，而不是各写一套
  // ---------------------------------------------------------------------------

  /** 页面状态：从 document.state 克隆，画布里的交互不写回 DSL */
  const stateRef = useRef<Record<string, unknown>>(
    createInitialState({
      state: document?.state,
      stateSchema: document?.stateSchema,
    }),
  )

  const [runtimeVersion, setRuntimeVersion] = useState(0)

  /** 页面状态变化后重渲染，并刷新 runtime 身份让下游 effect 重新同步（浮层可见性） */
  const bumpRuntime = useCallback(() => {
    setRuntimeVersion((version) => version + 1)
  }, [])

  /** 切页 / 页面 state 被编辑 / 重新应用页面时重置预览状态 */
  useEffect(() => {
    const next = createInitialState({
      state: documentRef.current?.state,
      stateSchema: documentRef.current?.stateSchema,
    })
    const target = stateRef.current
    for (const key of Object.keys(target)) delete target[key]
    Object.assign(target, next)
    bumpRuntime()
  }, [bumpRuntime, document?.id, document?.state])

  const runtime = useMemo<PageRuntimeContext>(() => {
    const base = createPageRuntime({ state: stateRef.current, handlers: handlerRegistry })
    return {
      ...base,
      // 原地写入 state 后强制重渲染，等价 Vue 的 reactive 追踪
      setState: (path: string, value: unknown) => {
        base.setState(path, value)
        bumpRuntime()
      },
    }
  }, [bumpRuntime, handlerRegistry, runtimeVersion])

  // ---------------------------------------------------------------------------
  // 拖拽上下文
  // ---------------------------------------------------------------------------

  const [dragging, setDragging] = useState<DragPayload | null>(null)
  const [hover, setHover] = useState<HoverState | null>(null)
  const draggingRef = useRef(dragging)
  draggingRef.current = dragging

  /** id 是否等于 ancestorId 或位于其子树内 */
  function isSelfOrDescendant(ancestorId: string, id: string): boolean {
    const ancestor = findNode(documentRef.current?.root, ancestorId)
    return !!ancestor && !!findNode(ancestor, id)
  }

  function createNode(type: string): ComponentNode {
    // 与 Default Story 共用 page-dsl 的预览构造：props / 示例子节点都来自 DESIGNER_PREVIEWS
    return createPreviewNode(
      type,
      `${type.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    )
  }

  const canAccept = useCallback((parentId: string, slotName: string): boolean => {
    const current = draggingRef.current
    if (!current) return false

    const parentNode = findNode(documentRef.current?.root, parentId)
    if (!parentNode) return false

    const slot = getComponentDefinition(parentNode.type)?.slots?.[slotName]
    if (!slot) return false

    const children = parentNode.slots?.[slotName] ?? []
    if (slot.maxChildren !== undefined && children.length >= slot.maxChildren) return false

    const type =
      current.kind === 'new'
        ? current.type
        : findNode(documentRef.current?.root, current.nodeId)?.type
    if (slot.allowTypes && slot.allowTypes.length > 0 && (!type || !slot.allowTypes.includes(type))) {
      return false
    }

    // 不能把节点拖进自己或自己的子孙
    if (current.kind === 'move' && isSelfOrDescendant(current.nodeId, parentId)) return false

    return true
  }, [])

  const reset = useCallback(() => {
    setDragging(null)
    setHover(null)
  }, [])

  const insert = useCallback(
    (target: InsertTarget) => {
      const current = draggingRef.current
      if (!current) return

      if (current.kind === 'new') {
        const node = createNode(current.type)
        onDropComponent?.({ node, ...target })
        onSelect?.(node.id)
      } else {
        onMoveNode?.({ nodeId: current.nodeId, ...target })
        onSelect?.(current.nodeId)
      }
      reset()
    },
    [onDropComponent, onMoveNode, onSelect, reset],
  )

  const dnd = useMemo<DndContext>(
    () => ({
      dragging,
      hover,
      canAccept,
      insert,
      reset,
      setDragging,
      setHover,
    }),
    [canAccept, dragging, hover, insert, reset],
  )

  // ---------------------------------------------------------------------------
  // 画布空白区域：兜底投放到根容器末尾
  // ---------------------------------------------------------------------------

  function onRootDragOver(event: ReactDragEvent): void {
    if (!dnd.dragging) return
    event.preventDefault()
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = dnd.dragging.kind === 'move' ? 'move' : 'copy'
    }
  }

  function onRootDragEnter(): void {
    if (!dnd.dragging && panelDrag.type) {
      setDragging({ kind: 'new', type: panelDrag.type })
    }
  }

  function onRootDrop(event: ReactDragEvent): void {
    const root = documentRef.current?.root
    if (!root || !dnd.dragging) return
    event.preventDefault()
    dnd.insert({
      parentId: root.id,
      slotName: 'default',
      index: (root.slots?.['default'] ?? []).length,
    })
  }

  /** 拖拽在画布外结束时清理状态 */
  useEffect(() => {
    const onWindowDragEnd = () => reset()
    window.addEventListener('dragend', onWindowDragEnd)
    window.addEventListener('drop', onWindowDragEnd)
    return () => {
      window.removeEventListener('dragend', onWindowDragEnd)
      window.removeEventListener('drop', onWindowDragEnd)
    }
  }, [reset])

  return (
    <div
      className={['cw-page-designer', dnd.dragging ? 'is-drop-target' : '']
        .filter(Boolean)
        .join(' ')}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        onSelect?.(null)
      }}
      onDragOver={onRootDragOver}
      onDragEnter={onRootDragEnter}
      onDrop={onRootDrop}
    >
      {/* document.root 必存在（validatePageDocument 保证） */}
      {document?.root ? (
        <PageNode
          node={document.root}
          componentMap={resolvedComponentMap}
          selectedId={selectedId}
          dnd={dnd}
          handlers={handlers}
          runtime={runtime}
          onSelect={(id) => onSelect?.(id)}
          onContextMenu={(id, event) => onNodeContextMenu?.(id, event)}
        />
      ) : (
        <div className="cw-page-designer-empty">{t('designer.canvas.emptyDocument')}</div>
      )}

      {/* 声明式浮层：可见性从 state 派生 */}
      <PageLayerHost
        layers={document?.layers}
        componentMap={resolvedComponentMap}
        runtime={runtime}
        adapters={layerAdapters}
      />
    </div>
  )
}

export default CwPageDesigner