export interface CwChatNewConversationDialogProps {
  /** 提交目标用户 id；返回 true 时由组件关闭弹窗 */
  onSubmit: (peerUserId: string) => Promise<boolean>
  /** 关闭当前弹窗（命令式宿主传入） */
  close: () => void
}