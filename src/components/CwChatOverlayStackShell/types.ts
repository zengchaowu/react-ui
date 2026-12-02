import type { ReactNode } from 'react'

export interface CwChatOverlayStackShellProps {
  /** list 为根，detail 为 push 层 */
  stack: 'list' | 'detail'
  pageClass?: string
  /** `list` 具名插槽 */
  listSlot?: ReactNode
  /** `detail` 具名插槽 */
  detailSlot?: ReactNode
  /** 等价 Vue `$attrs.class`（与根节点类合并） */
  className?: string
}