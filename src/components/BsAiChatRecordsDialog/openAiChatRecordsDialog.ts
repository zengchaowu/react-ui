import { createElement } from 'react'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import { readIsBelowMdViewport } from '@zengchaowu/shared/functions/browser/readLayoutViewportSignals'
import { openResponsiveOverlayDialog } from '../../lib/openResponsiveOverlayDialog'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import type { CwNarrowStackComponent } from '../CwNarrowStackHost/registry'
import type { ShowDynamicDialogReturn } from '../CwDynamicDialog/showDynamicDialog'
import BsAiChatRecordsDialog from './BsAiChatRecordsDialog'
import type { AiChatRecordsDialogDeps } from './types'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 aiChatList 文案，translateCwText 才能取到
import '../../i18n/domains/aiChatList'

const RECORDS_MODAL_CLASS = 'flex w-full max-w-md flex-col overflow-hidden rounded-xl'

const RECORDS_BODY_CLASS = 'flex min-h-0 flex-1 flex-col overflow-hidden p-0'

/** 打开积分 / 余额记录弹窗（窄屏推站内页，宽屏走响应式 overlay） */
export function openAiChatRecordsDialog(
  kind: 'points' | 'wallet',
  deps: AiChatRecordsDialogDeps,
): ShowDynamicDialogReturn {
  const loaders =
    kind === 'points'
      ? { loadPointsRecords: deps.loadPointsRecords }
      : { loadWalletTransactions: deps.loadWalletTransactions }

  const stacked = tryPushCwNarrowStackPage(
    BsAiChatRecordsDialog as unknown as CwNarrowStackComponent,
    {
      narrow: true,
      kind,
      ...loaders,
    },
  )
  if (stacked) return stacked

  const isBelowMd = readIsBelowMdViewport()
  const titleText = translateCwText(
    kind === 'points'
      ? 'aiChatList.records.pointsTitle'
      : 'aiChatList.records.walletTitle',
  )
  const header = createElement(
    'div',
    { className: CW_OVERLAY_HEADER_TITLE_CLASS },
    titleText,
  )

  let closeDialog = () => {}
  const dialog = openResponsiveOverlayDialog({
    isBelowMd,
    contentClass: RECORDS_MODAL_CLASS,
    render: () =>
      createElement(BsAiChatRecordsDialog, {
        kind,
        close: () => closeDialog(),
        narrow: isBelowMd,
        ...loaders,
      }),
    config: {
      fullscreen: {
        closeOnClickOutside: false,
        body: { class: RECORDS_BODY_CLASS },
      },
      modal: {
        header,
        closeOnClickOutside: true,
        body: { class: RECORDS_BODY_CLASS },
      },
    },
  })
  closeDialog = () => dialog.close()
  return dialog
}