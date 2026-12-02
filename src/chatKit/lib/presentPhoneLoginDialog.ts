import { showLoginDialog } from '../../components/CwLoginDialog/showLoginDialog'
import type {
  ShowLoginDialogOptions,
  ShowLoginDialogResult,
} from '../../components/CwLoginDialog/types'

/**
 * 手机号登录弹窗（对应 Vue `chatKit/lib/presentPhoneLoginDialog`）。
 * Vue 在窄屏会推进 CwStack；React 侧 `showLoginDialog` 本身为 overlay 实现，
 * 因此这里直接委托并保持同一返回语义。
 */
export function presentPhoneLoginDialog(
  options: ShowLoginDialogOptions,
): Promise<ShowLoginDialogResult | 'cancel'> {
  return showLoginDialog(options)
}