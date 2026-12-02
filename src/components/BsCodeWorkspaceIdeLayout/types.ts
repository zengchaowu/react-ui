import type { ReactNode } from 'react'

/** BsCodeWorkspaceIdeLayout 对外契约：左侧面板可收起的 IDE 布局根。 */
export interface BsCodeWorkspaceIdeLayoutProps {
  /** 左侧面板宽度，宿主受控 */
  sidebarSize?: string
  /** 是否显示左侧面板，宿主受控 */
  sidebarOpen?: boolean
  /** 编辑区尺寸，宿主受控 */
  chatSize?: string
  /** 底栏尺寸，宿主受控 */
  bottomSize?: string
  /** 是否显示右侧对话栏，宿主受控 */
  chatOpen?: boolean
  /** 是否显示底栏，宿主受控 */
  bottomOpen?: boolean
  /** `sidebar` 具名插槽 */
  sidebarSlot?: ReactNode
  /** `editor` 具名插槽 */
  editorSlot?: ReactNode
  /** `chat` 具名插槽 */
  chatSlot?: ReactNode
  /** `bottom` 具名插槽 */
  bottomSlot?: ReactNode
  /** 等价 Vue `@update:sidebarSize` */
  onSidebarSizeChange?: (value: string) => void
  /** 等价 Vue `@update:sidebarOpen` */
  onSidebarOpenChange?: (value: boolean) => void
  /** 等价 Vue `@update:chatSize` */
  onChatSizeChange?: (value: string) => void
  /** 等价 Vue `@update:bottomSize` */
  onBottomSizeChange?: (value: string) => void
  /** 等价 Vue `@update:chatOpen` */
  onChatOpenChange?: (value: boolean) => void
  /** 等价 Vue `@update:bottomOpen` */
  onBottomOpenChange?: (value: boolean) => void
  /** 等价 Vue `@sizes-commit` */
  onSizesCommit?: () => void
}