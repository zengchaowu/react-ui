import { createElement } from 'react'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import { readIsBelowMdViewport } from '@zengchaowu/shared/functions/browser/readLayoutViewportSignals'
import { openResponsiveOverlayDialog } from '../../lib/openResponsiveOverlayDialog'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import type { CwNarrowStackComponent } from '../CwNarrowStackHost/registry'
import type { ShowDynamicDialogReturn } from '../CwDynamicDialog/showDynamicDialog'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 aiChatUser 文案，translateCwText 才能取到
import '../../i18n/domains/aiChatUser'

const POINTS_RECHARGE_MODAL_CLASS =
  'flex w-full max-w-md flex-col overflow-hidden rounded-xl'

const POINTS_RECHARGE_BODY_CLASS =
  'flex min-h-0 flex-1 flex-col overflow-hidden p-0'

/**
 * 打开积分充值弹窗的通用编排。
 * 弹窗组件由宿主注入（各产品可传自己的 BsAiChatPointsRechargeDialog 薄壳）。
 */
export function showAiChatPointsRechargeOverlay(
  component: CwNarrowStackComponent,
): ShowDynamicDialogReturn {
  const stacked = tryPushCwNarrowStackPage(component, {
    narrow: true,
  })
  if (stacked) return stacked

  const isBelowMd = readIsBelowMdViewport()
  const header = createElement(
    'div',
    { className: CW_OVERLAY_HEADER_TITLE_CLASS },
    translateCwText('aiChatUser.points.title'),
  )

  let closeDialog = () => {}
  const dialog = openResponsiveOverlayDialog({
    isBelowMd,
    contentClass: POINTS_RECHARGE_MODAL_CLASS,
    render: () =>
      createElement(component, {
        close: () => closeDialog(),
        narrow: isBelowMd,
      }),
    config: {
      fullscreen: {
        closeOnClickOutside: false,
        body: { class: POINTS_RECHARGE_BODY_CLASS },
      },
      modal: {
        header,
        closeOnClickOutside: true,
        body: { class: POINTS_RECHARGE_BODY_CLASS },
      },
    },
  })
  closeDialog = () => dialog.close()
  return dialog
}