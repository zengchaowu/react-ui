/** BsImPeerProfileDialog 对外契约：IM 用户资料卡（弹窗内容）。 */
export interface BsImPeerProfileDialogProps {
  peerUserId: string
  /** 列表里已有的展示信息，在接口返回前先显示 */
  seedName?: string
  seedAvatar?: string
  /** 会话管理员在会话设置中查看成员时可移除 */
  showRemoveMember?: boolean
  /** 等价 Vue `onRemoveMember` prop */
  onRemoveMember?: () => void
  /** 由 openImPeerProfileDialog 注入（DynamicDialog 无 router 上下文） */
  onStartChat?: () => void | Promise<void>
  close: () => void
}