export interface ShowAiChatShareImageDialogOptions {
  /** 待分享 / 预览的图片 dataUrl */
  imageUrl: string
  /** 分享动作进行中（驱动按钮 loading），需保持响应式 */
  getSharing?: () => boolean
  /** 关闭预览（外层清理预览态） */
  onClose?: () => void
  /** 点击「分享」打开分享面板 */
  onShare?: () => void
}