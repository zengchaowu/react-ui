import type { CodeWorkspaceOfficeMember } from '@zengchaowu/shared/functions/codeWorkspace/visualTypes'

/** BsCodeWorkspaceRoomLayout 对外契约：3D 房间 + IDE / 聊天入口。 */
export interface BsCodeWorkspaceRoomLayoutProps {
  /** 主题色（透传给 3D 房间） */
  accentColor: string
  /** 房间内成员 */
  members: CodeWorkspaceOfficeMember[]
  /** 聊天浮层是否展开（按钮高亮） */
  chatPopupOpen: boolean
  /** 观看者 user sub（判定「自己」） */
  viewerUserSub?: string
  /** 等价 Vue `@open-ide` */
  onOpenIde?: () => void
  /** 等价 Vue `@open-chat` */
  onOpenChat?: () => void
}