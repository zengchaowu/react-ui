import { createElement } from 'react'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import {
  showDynamicDialog,
  type ShowDynamicDialogReturn,
} from '../CwDynamicDialog/showDynamicDialog'
import BsAiChatBindWechatDialog from './BsAiChatBindWechatDialog'
import type { ShowAiChatBindWechatDialogOptions } from './types'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 commonChatKit 文案，translateCwText 才能取到
import '../../i18n/domains/commonChatKit'

/** 宽度贴合二维码（13.75rem 二维码 + 左右 p-4），覆盖 CwDynamicDialog 默认 max-w-lg */
const BIND_WECHAT_MODAL_CONTENT_CLASS =
  '!max-w-[min(100%,15.75rem)] w-full overflow-hidden rounded-xl bg-[var(--bg-color-container)] p-0'

/** 绑定微信弹窗的函数式入口 */
export function showAiChatBindWechatDialog(
  options: ShowAiChatBindWechatDialogOptions,
): ShowDynamicDialogReturn {
  let close = () => {}
  const dialog = showDynamicDialog({
    component: createElement(BsAiChatBindWechatDialog, {
      deps: options.deps,
      onBound: () => {
        options.onBound?.()
        close()
      },
    }),
    config: {
      header: createElement(
        'div',
        { className: CW_OVERLAY_HEADER_TITLE_CLASS },
        options.title ?? translateCwText('commonChatKit.account.bindWechat'),
      ),
      bodyPadding: false,
      bodyScroll: false,
      content: { class: BIND_WECHAT_MODAL_CONTENT_CLASS },
    },
  })
  close = () => dialog.close()
  return dialog
}