import { createElement } from 'react'
import { PayPasswordPromptCancelledError } from '@zengchaowu/shared/functions/wallet/walletPayPasswordFlowSession'
import { readIsBelowMdViewport } from '@zengchaowu/shared/functions/browser/readLayoutViewportSignals'
import { CwWalletPayPasswordPanel } from '../../components/CwWalletPayPasswordPanel'
import { showDynamicSheet } from '../../components/CwDynamicSheet'
import { openChatWalletOverlayDialog } from './openChatWalletOverlayDialog'

/** 已设支付密码时输入 6 位：窄屏半屏 Sheet，宽屏 Dialog 宿主（对应 Vue `openChatWalletPayPasswordVerifySheet`） */
export function openChatWalletPayPasswordVerifySheet(): Promise<string> {
  return new Promise((resolve, reject) => {
    let closer = () => {}
    let settled = false

    const finishCancel = () => {
      if (settled) return
      settled = true
      reject(new PayPasswordPromptCancelledError())
    }

    const finishSuccess = (password: string) => {
      if (settled) return
      settled = true
      resolve(password)
    }

    const bindOverlayClose = (promise: Promise<'close' | 'cancel'>) => {
      void promise.then(() => {
        finishCancel()
      })
    }

    const isBelowMd = readIsBelowMdViewport()

    const panel = createElement(CwWalletPayPasswordPanel, {
      mode: 'verify',
      presentation: isBelowMd ? 'sheet' : 'page',
      embedded: !isBelowMd,
      submitPassword: async () => {},
      onCancel: () => {
        closer()
        finishCancel()
      },
      onComplete: (password: string) => {
        closer()
        finishSuccess(password)
      },
    })

    if (isBelowMd) {
      const open = showDynamicSheet({
        component: panel,
        config: {
          direction: 'bottom',
          bodyPadding: false,
          closeOnClickOutside: false,
          showDragHandle: true,
          dragToClose: true,
          safeAreaInset: { bottom: true },
        },
      })
      closer = open.close
      bindOverlayClose(open.promise)
      return
    }

    const open = openChatWalletOverlayDialog({
      isBelowMd: false,
      host: 'payPasswordVerify',
      render: ({ close }) => {
        closer = close
        return panel
      },
    })
    closer = open.close
    bindOverlayClose(open.promise)
  })
}