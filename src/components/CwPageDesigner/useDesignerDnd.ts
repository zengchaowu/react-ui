import type { ComponentNode } from '@zengchaowu/page-dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import { findNodeById, getSlot, locateNode } from './story-helpers/dsl'

/** `useDesignerDnd` 的注入项 */
export interface UseDesignerDndDeps {
  /** 只读：拖拽直接忽略 */
  readonly: boolean
  /** 读取当前页面 root */
  getRoot: () => ComponentNode
  /** 记录一步并触发重渲染 + 持久化通知 */
  applyChange: (label: string, apply: () => void) => void
  /** 写入选中 id */
  setSelectedId: (id: string | null) => void
  /** 轻提示 */
  flashToast: (text: string, kind?: 'ok' | 'warn') => void
}

/** 拖拽落点（组件库拖入 / 画布内移动） */
export interface DesignerDropPayload {
  node: ComponentNode
  parentId: string
  slotName: string
  index: number
}

/** 移动落点 */
export interface DesignerMovePayload {
  nodeId: string
  parentId: string
  slotName: string
  index: number
}

/** 图层树拖拽位置 */
export type DesignerTreeDropPosition = 'before' | 'after' | 'inside'

/** 设计器拖拽处理：从组件库拖入、画布内移动、图层树重排 */
export interface DesignerDnd {
  handleDrop: (payload: DesignerDropPayload) => void
  handleMove: (payload: DesignerMovePayload) => void
  handleTreeReorder: (
    nodeId: string,
    targetId: string,
    position: DesignerTreeDropPosition,
  ) => void
}

/**
 * 设计器拖拽处理
 *
 * 图层树只给 before/after/inside 语义，这里统一换算成 `handleMove` 需要的 parent/slot/index。
 *
 * @param deps 注入项：只读标记、DSL 读写与提示能力
 * @returns handleDrop / handleMove / handleTreeReorder
 */
export function useDesignerDnd(deps: UseDesignerDndDeps): DesignerDnd {
  const t = useCwText()

  function handleDrop(payload: DesignerDropPayload): void {
    if (deps.readonly) return
    const parent = findNodeById(deps.getRoot(), payload.parentId)
    if (!parent) return
    deps.applyChange(t('designer.shell.commitDropComponent'), () => {
      const list = getSlot(parent, payload.slotName)
      list.splice(Math.min(payload.index, list.length), 0, payload.node)
    })
    deps.setSelectedId(payload.node.id)
    deps.flashToast(t('designer.shell.toastDropped', { type: payload.node.type }))
  }

  function handleMove(payload: DesignerMovePayload): void {
    if (deps.readonly) return
    const root = deps.getRoot()
    const parent = findNodeById(root, payload.parentId)
    if (!parent) return
    const from = locateNode(root, payload.nodeId)
    if (!from) return
    deps.applyChange(t('designer.shell.commitMoveComponent'), () => {
      const [node] = from.list.splice(from.index, 1)
      const list = getSlot(parent, payload.slotName)
      const insertIdx =
        from.list === list && from.index < payload.index ? payload.index - 1 : payload.index
      list.splice(Math.min(insertIdx, list.length), 0, node)
    })
    deps.flashToast(t('designer.shell.toastMoved'))
  }

  function handleTreeReorder(
    nodeId: string,
    targetId: string,
    position: DesignerTreeDropPosition,
  ): void {
    const root = deps.getRoot()
    if (!nodeId || !targetId || nodeId === targetId) return
    // 根节点不可移动
    if (nodeId === root.id) return
    // 不能把节点拖进自己的子树
    const moving = findNodeById(root, nodeId)
    if (moving && findNodeById(moving, targetId)) return

    if (position === 'inside') {
      const targetNode = findNodeById(root, targetId)
      if (!targetNode) return
      handleMove({
        nodeId,
        parentId: targetId,
        slotName: 'default',
        index: getSlot(targetNode, 'default').length,
      })
      return
    }

    const target = locateNode(root, targetId)
    if (!target) return
    const slotName =
      Object.entries(target.parent.slots ?? {}).find(([, list]) => list === target.list)?.[0] ??
      'default'
    handleMove({
      nodeId,
      parentId: target.parent.id,
      slotName,
      index: position === 'before' ? target.index : target.index + 1,
    })
  }

  return { handleDrop, handleMove, handleTreeReorder }
}