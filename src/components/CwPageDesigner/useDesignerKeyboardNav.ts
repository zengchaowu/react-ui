import type { ComponentNode } from '@zengchaowu/page-dsl'
import { findNodeById, locateNode } from './story-helpers/dsl'

/** `useDesignerKeyboardNav` 的注入项 */
export interface UseDesignerKeyboardNavDeps {
  /** 读取当前页面 root */
  getRoot: () => ComponentNode
  /** 读取当前选中 id */
  getSelectedId: () => string | null
  /** 写入选中 id */
  setSelectedId: (id: string | null) => void
}

/** 画布方向键 / Tab 导航 */
export interface DesignerKeyboardNav {
  /** 选中上一个兄弟（无选中时选中 root） */
  goPrevSibling: () => void
  /** 选中下一个兄弟 / 第一个子节点（无选中时选中 root） */
  goNextSibling: () => void
  /** 选中第一个子节点 */
  goFirstChild: () => void
  /** 选中父节点 */
  goParent: () => void
}

/**
 * 设计器方向键 / Tab 导航：在页面节点树上移动选中态
 *
 * 与键盘事件的绑定留在 Shell，这里只提供纯导航动作。
 *
 * @param deps 注入项：root / 选中 id 的读写
 * @returns 四个导航动作
 */
export function useDesignerKeyboardNav(deps: UseDesignerKeyboardNavDeps): DesignerKeyboardNav {
  function findParentOf(nodeId: string): ComponentNode | null {
    const root = deps.getRoot()
    if (nodeId === root.id) return null
    const found = locateNode(root, nodeId)
    return found ? findNodeById(root, found.parent.id) : null
  }

  function getSiblingInfo(nodeId: string) {
    const root = deps.getRoot()
    if (nodeId === root.id) return null
    return locateNode(root, nodeId)
  }

  function goPrevSibling(): void {
    const selectedId = deps.getSelectedId()
    const root = deps.getRoot()
    if (!selectedId) {
      deps.setSelectedId(root.id)
      return
    }
    const cur = getSiblingInfo(selectedId)
    if (!cur) return
    if (cur.index === 0) {
      const parent = findParentOf(selectedId)
      if (parent) deps.setSelectedId(parent.id)
      return
    }
    deps.setSelectedId(cur.list[cur.index - 1].id)
  }

  function goNextSibling(): void {
    const selectedId = deps.getSelectedId()
    const root = deps.getRoot()
    if (!selectedId) {
      deps.setSelectedId(root.id)
      return
    }
    const cur = getSiblingInfo(selectedId)
    if (!cur) return
    // 有子节点先进第一个
    const node = cur.list[cur.index]
    const kids = node.slots?.default ?? []
    if (kids.length > 0) {
      deps.setSelectedId(kids[0].id)
      return
    }
    if (cur.index < cur.list.length - 1) {
      deps.setSelectedId(cur.list[cur.index + 1].id)
      return
    }
    // 最后一个 → 向上找父级的下一个兄弟
    let walk: ComponentNode | null = node
    while (walk) {
      const parent = findParentOf(walk.id)
      if (!parent) break
      const parentSibs = getSiblingInfo(parent.id)
      if (parentSibs && parentSibs.index < parentSibs.list.length - 1) {
        deps.setSelectedId(parentSibs.list[parentSibs.index + 1].id)
        return
      }
      walk = parent
    }
  }

  function goFirstChild(): void {
    const selectedId = deps.getSelectedId()
    if (!selectedId) return
    const cur = findNodeById(deps.getRoot(), selectedId)
    const kids = cur?.slots?.default ?? []
    if (kids.length > 0) deps.setSelectedId(kids[0].id)
  }

  function goParent(): void {
    const selectedId = deps.getSelectedId()
    if (!selectedId || selectedId === deps.getRoot().id) return
    const parent = findParentOf(selectedId)
    if (parent) deps.setSelectedId(parent.id)
  }

  return { goPrevSibling, goNextSibling, goFirstChild, goParent }
}