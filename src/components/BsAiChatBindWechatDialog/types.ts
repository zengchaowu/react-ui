import type { AiChatWechatBindDeps } from '../aiChat/types'

export type { AiChatWechatBindDeps, WechatBindQrcodeResult } from '../aiChat/types'

export interface ShowAiChatBindWechatDialogOptions {
  /** 宿主注入的账号绑定能力 */
  deps: AiChatWechatBindDeps
  /** 弹窗标题，默认「绑定微信」 */
  title?: string
  /** 绑定成功回调（宿主刷新当前用户） */
  onBound?: () => void
}