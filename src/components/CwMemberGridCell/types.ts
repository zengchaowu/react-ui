import type { MouseEvent as ReactMouseEvent } from 'react'

export interface CwMemberGridCellProps {
  /** 成员展示名；`variant="add"` 时可省略 */
  label?: string
  avatarUrl?: string
  selected?: boolean
  variant?: 'member' | 'add'
  disabled?: boolean
  /**
   * compact：会话设置等密集网格（方头像 40、虚线添加格）
   * comfortable：创建多人会话选人等（圆角方头像 48、方角添加格）
   */
  density?: 'compact' | 'comfortable'
  /** 覆盖默认可访问名称 */
  ariaLabel?: string
  /** 头像右上角角标（如项目负责人） */
  lead?: boolean
  /** hover 头像时显示「设为负责人」操作（如 Agent 等场景） */
  showLeadHoverAction?: boolean
  /** 等价 Vue `@click` */
  onClick?: () => void
  /** 等价 Vue `@contextmenu` */
  onContextMenu?: (event: ReactMouseEvent) => void
  /** 等价 Vue `@lead-action` */
  onLeadAction?: () => void
}