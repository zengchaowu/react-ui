import { createElement } from 'react'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import {
  showDynamicDialog,
  type ShowDynamicDialogReturn,
} from '../CwDynamicDialog/showDynamicDialog'
import BsAiChatSessionRenameDialog from './BsAiChatSessionRenameDialog'
import type { ShowAiChatSessionRenameDialogOptions } from './types'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 common 文案，translateCwText 才能取到
import '../../i18n/domains/common'

/** 预编译 tailwind 无任意值 max-w-[…]；用 max-w-sm(24rem) */
const RENAME_MODAL_CONTENT_CLASS = 'w-full max-w-sm'

/** 重命名会话弹窗的函数式入口 */
export function showAiChatSessionRenameDialog(
  options: ShowAiChatSessionRenameDialogOptions,
): ShowDynamicDialogReturn {
  let close = () => {}
  const dialog = showDynamicDialog({
    component: createElement(BsAiChatSessionRenameDialog, {
      initialTitle: options.initialTitle,
      close: () => close(),
      onConfirm: (title: string) => {
        void Promise.resolve(options.onConfirm(title)).then((ok) => {
          if (ok) close()
        })
      },
    }),
    config: {
      content: { class: RENAME_MODAL_CONTENT_CLASS },
      header: createElement(
        'div',
        { className: options.headerClass ?? CW_OVERLAY_HEADER_TITLE_CLASS },
        options.title ?? translateCwText('common.aiChatSessionRename.title'),
      ),
    },
  })
  close = () => dialog.close()
  return dialog
}