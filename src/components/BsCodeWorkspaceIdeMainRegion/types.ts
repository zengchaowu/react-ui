import type { ReactNode } from 'react'

/** BsCodeWorkspaceIdeMainRegion 对外契约：编辑区 / 底栏 / 右侧对话栏分区。 */
export interface BsCodeWorkspaceIdeMainRegionProps {
  /** 编辑区（左侧 / 上方）尺寸，宿主受控 */
  chatSize?: string
  /** 底栏尺寸，宿主受控 */
  bottomSize?: string
  /** 是否显示右侧对话栏，宿主受控 */
  chatOpen?: boolean
  /** 是否显示底栏，宿主受控 */
  bottomOpen?: boolean
  /** `editor` 具名插槽 */
  editorSlot?: ReactNode
  /** `chat` 具名插槽 */
  chatSlot?: ReactNode
  /** `bottom` 具名插槽（未提供时渲染占位） */
  bottomSlot?: ReactNode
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
  className?: string
}