import type { CodeWorkspaceOfficeMember } from '@zengchaowu/shared/functions/codeWorkspace/visualTypes'

/** BsCodeWorkspaceProjectRoomThree 对外契约：three.js 项目虚拟房间。 */
export interface BsCodeWorkspaceProjectRoomThreeProps {
  /** 主题色（保留透传，当前场景未使用） */
  accentColor?: string
  /** 房间内成员 */
  members?: CodeWorkspaceOfficeMember[]
  /** 观看者 user sub（判定「自己」） */
  viewerUserSub?: string
  className?: string
}