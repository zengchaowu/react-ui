export interface ShowAiChatBindPhoneDialogOptions {
  /** 预填手机号 */
  initialPhone?: string
  /** 弹窗标题，默认「绑定手机号」 */
  title?: string
  /** 窄屏栈页形态 */
  narrow?: boolean
  /** 发送绑定手机号验证码 */
  sendSms: (phone: string) => Promise<{ success: boolean; error?: string }>
  /** 校验验证码并绑定手机号 */
  bindPhone: (phone: string, code: string) => Promise<unknown>
  /** 绑定成功回调（宿主刷新当前用户） */
  onBound?: () => void
}