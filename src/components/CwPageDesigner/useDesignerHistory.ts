import { useRef } from 'react'
import type { PageDocument } from '@zengchaowu/page-dsl'
import { createSnapshotHistory } from '@zengchaowu/shared/functions/state/createSnapshotHistory'
import type { SnapshotHistory } from '@zengchaowu/shared/functions/state/createSnapshotHistory'

/** 历史步数上限 */
const HISTORY_LIMIT = 60

/** `useDesignerHistory` 的注入项 */
export interface UseDesignerHistoryDeps {
  /** 只读模式：撤销 / 重做直接忽略 */
  readonly: boolean
  /** 读取当前全部页面（序列化快照用） */
  getPages: () => PageDocument[]
  /** 用快照恢复全部页面（由调用方处理 activePageId 与选中态兜底） */
  restorePages: (pages: PageDocument[]) => void
  /** 撤销 / 重做成功后触发重渲染 + 持久化通知 */
  onChange: () => void
}

/** 设计器撤销 / 重做能力 */
export interface DesignerHistory {
  /** 记录一步（前后快照相同则不记录） */
  commit: (label: string, apply: () => void) => void
  /** 记录一步并触发重渲染 + 持久化通知 */
  applyChange: (label: string, apply: () => void) => void
  /** 撤销一步，返回被撤销的标签；无可撤销时返回 null */
  undo: () => { label: string } | null
  /** 重做一步，返回被重做的标签；无可重做时返回 null */
  redo: () => { label: string } | null
  /** 是否可撤销 */
  canUndo: boolean
  /** 是否可重做 */
  canRedo: boolean
  /** 下一步撤销标签 */
  undoLabel: string
  /** 下一步重做标签 */
  redoLabel: string
}

/**
 * 设计器撤销 / 重做：在操作边界前后各序列化一次，真的改了才记一步
 *
 * 这样一次拖拽 / 一次输入只产生一条历史，不需要 deep watch。
 *
 * @param deps 注入项：只读标记、页面读写与变更通知
 * @returns 撤销 / 重做 API（含 canUndo / undoLabel 等渲染用派生值）
 */
export function useDesignerHistory(deps: UseDesignerHistoryDeps): DesignerHistory {
  const historyRef = useRef<SnapshotHistory | null>(null)
  if (!historyRef.current) historyRef.current = createSnapshotHistory({ limit: HISTORY_LIMIT })
  const history = historyRef.current

  function serialize(): string {
    return JSON.stringify(deps.getPages())
  }

  function commit(label: string, apply: () => void): void {
    const before = serialize()
    apply()
    history.commit(label, before, serialize())
  }

  function applyChange(label: string, apply: () => void): void {
    commit(label, apply)
    deps.onChange()
  }

  function undo(): { label: string } | null {
    if (deps.readonly) return null
    const entry = history.undo()
    if (!entry) return null
    deps.restorePages(JSON.parse(entry.before) as PageDocument[])
    deps.onChange()
    return { label: entry.label }
  }

  function redo(): { label: string } | null {
    if (deps.readonly) return null
    const entry = history.redo()
    if (!entry) return null
    deps.restorePages(JSON.parse(entry.after) as PageDocument[])
    deps.onChange()
    return { label: entry.label }
  }

  return {
    commit,
    applyChange,
    undo,
    redo,
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
    undoLabel: history.getUndoLabel(),
    redoLabel: history.getRedoLabel(),
  }
}