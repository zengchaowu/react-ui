import { createElement } from 'react'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import {
  showDynamicDialog,
  type ShowDynamicDialogReturn,
} from '../CwDynamicDialog/showDynamicDialog'
import BsAiChatBindPhoneDialog from './BsAiChatBindPhoneDialog'
import type { ShowAiChatBindPhoneDialogOptions } from './types'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 commonChatKit 文案，translateCwText 才能取到
import '../../i18n/domains/commonChatKit'

const BIND_PHONE_MODAL_CONTENT_CLASS =
  'w-full max-w-sm overflow-hidden rounded-xl bg-[var(--bg-color-container)] p-0'

/** 绑定手机号弹窗的函数式入口 */
export function showAiChatBindPhoneDialog(
  options: ShowAiChatBindPhoneDialogOptions,
): ShowDynamicDialogReturn {
  let close = () => {}
  const dialog = showDynamicDialog({
    component: createElement(BsAiChatBindPhoneDialog, {
      initialPhone: options.initialPhone,
      narrow: options.narrow,
      sendSms: options.sendSms,
      bindPhone: options.bindPhone,
      onBound: () => {
        options.onBound?.()
        close()
      },
    }),
    config: {
      header: createElement(
        'div',
        { className: CW_OVERLAY_HEADER_TITLE_CLASS },
        options.title ?? translateCwText('commonChatKit.account.bindPhone'),
      ),
      bodyPadding: false,
      bodyScroll: false,
      content: { class: BIND_PHONE_MODAL_CONTENT_CLASS },
    },
  })
  close = () => dialog.close()
  return dialog
}