/** 远程协助类型选择弹层内容（对应 vue-ui BsRemoteAssistTypeSheetContent） */
export interface BsRemoteAssistTypeSheetContentProps {
  /** 选择发起方：`self` = 请求对方协助，`peer` = 协助对方 */
  onSelect: (role: 'self' | 'peer') => void
  onCancel: () => void
}