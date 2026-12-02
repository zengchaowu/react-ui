import type { ComponentNode } from '@zengchaowu/page-dsl'

/**
 * 拖拽会话模型
 *
 * dataTransfer 在 dragover 阶段读不到 getData（浏览器限制），
 * 因此「正在拖什么」统一放在这个上下文里，由 PageNode 递归共享。
 */
export type DragPayload =
  | { kind: 'new'; type: string }
  | { kind: 'move'; nodeId: string }

/** 插入位置：parentId 的 slotName 槽位第 index 个位置 */
export interface InsertTarget {
  parentId: string
  slotName: string
  index: number
}

/** 悬停落点：作为兄弟节点的 before/after，或容器内部 inside */
export interface HoverState {
  nodeId: string
  side: 'before' | 'after' | 'inside'
}

export interface DndContext {
  dragging: DragPayload | null
  hover: HoverState | null
  /** 目标槽位能否接收当前拖拽内容（allowTypes / maxChildren / 禁止拖入自身子孙） */
  canAccept(parentId: string, slotName: string): boolean
  /** 执行插入（新建 or 移动） */
  insert(target: InsertTarget): void
  /** 清空拖拽状态 */
  reset(): void
  /** 写入当前拖拽内容（Vue 端直接改 `dnd.dragging`） */
  setDragging(dragging: DragPayload | null): void
  /** 写入悬停落点（Vue 端直接改 `dnd.hover`） */
  setHover(hover: HoverState | null): void
}

export interface DropComponentPayload extends InsertTarget {
  node: ComponentNode
}

export interface MoveNodePayload extends InsertTarget {
  nodeId: string
}

/** 左侧组件库 → 画布：当前正在拖的组件类型（模块级共享） */
export const panelDrag: { type: string | null } = { type: null }