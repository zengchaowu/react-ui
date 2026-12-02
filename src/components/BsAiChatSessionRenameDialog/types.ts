export interface ShowAiChatSessionRenameDialogOptions {
  /** 输入框初始标题 */
  initialTitle: string
  /** 弹窗标题，默认「重命名会话」 */
  title?: string
  /** 弹窗小节标题类名（由宿主布局常量注入） */
  headerClass?: string
  /** 返回 true 表示重命名成功，弹窗自动关闭 */
  onConfirm: (title: string) => boolean | Promise<boolean>
}