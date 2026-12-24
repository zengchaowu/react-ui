import type { HTMLAttributes } from 'react'
import type {
  CwEditableCellBlock,
  CwEditableGrid,
  CwEditableRemoteSelection,
  CwEditableSelection,
  CwEditableTableExpose,
  CwEditableTableHistory,
  CwEditableTableProps,
  CwEditableTableTexts,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'

/** 合并块的浮层切片（位置在测量后回填） */
export interface EditableMergePiece {
  key: string
  anchorKey: string
  row: number
  col: number
  showText: boolean
  text: string
  /** 合并锚点上的富内容块（含图片时浮层里同样按块渲染） */
  blocks?: CwEditableCellBlock[]
  align: 'left' | 'center' | 'right'
  css?: Record<string, string>
  borderShadow?: string
  borderRight?: boolean
  borderBottom?: boolean
  edge: 'body' | 'header'
  style: Record<string, string>
}

/** Emits（Vue defineEmits 的 React 回调等价） */
export interface CwEditableTableEmits {
  onModelValueChange?: (grid: CwEditableGrid) => void
  onSelectionChange?: (selection: CwEditableSelection | null) => void
  onChange?: (grid: CwEditableGrid) => void
}

export interface CwEditableTableComponentProps
  extends CwEditableTableProps,
    CwEditableTableEmits,
    Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children' | 'onChange'> {
  className?: string
}

/** defineExpose 暴露的实例 API */
export type CwEditableTableHandle = CwEditableTableExpose

export type EditableCommitMove = 'stay' | 'down' | 'up' | 'left' | 'right'

/**
 * 草稿的订阅源：正在编辑的单元格与编辑栏各自订阅它。
 * 草稿走内核 state 会让每次击键都重渲染整张表。
 */
export type EditableDraftStore = {
  get: () => string
  set: (value: string) => void
  subscribe: (listener: () => void) => () => void
}

export type EditableRemoteBadge = {
  color: string
  name: string
  avatar: string
  initial: string
}

export type EditableTexts = CwEditableTableTexts
export type EditableHistory = CwEditableTableHistory
export type EditableRemoteSelection = CwEditableRemoteSelection
