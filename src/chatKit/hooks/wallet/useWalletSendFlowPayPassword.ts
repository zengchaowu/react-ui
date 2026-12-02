import { useRef, useState } from 'react'
import { useWalletApi } from '@zengchaowu/shared/functions/chat/api/wallet'
import { PayPasswordPromptCancelledError } from '@zengchaowu/shared/functions/wallet/walletPayPasswordFlowSession'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { formatWalletPayPasswordLockedMessage } from '@zengchaowu/shared/functions/wallet/walletPayPasswordUi'
import { openChatWalletPayPasswordVerifySheet } from '../../lib/openChatWalletPayPasswordVerifySheet'

export interface WalletPayPasswordSessionAccess {
  isSet: () => boolean
  markSet: () => void
  clear: () => void
}

export type WalletSendPayPasswordPane = 'send' | 'setup'

export interface UseWalletSendFlowPayPasswordOptions {
  walletPayPasswordSession: WalletPayPasswordSessionAccess
}

/** 钱包发送流程中的支付密码获取（校验已有密码 / 栈内设置新密码） */
export function useWalletSendFlowPayPassword(options: UseWalletSendFlowPayPasswordOptions) {
  const { walletPayPasswordSession } = options
  const walletApi = useWalletApi()

  const [pane, setPane] = useState<WalletSendPayPasswordPane>('send')

  const payPasswordStackLayer: 'list' | 'detail' = pane === 'send' ? 'list' : 'detail'

  const setupPasswordWaiterRef = useRef<{
    resolve: (password: string) => void
    reject: (reason: Error) => void
  } | null>(null)

  async function queryPayPasswordIsSet(): Promise<boolean> {
    if (walletPayPasswordSession.isSet()) {
      return true
    }

    try {
      const status = await walletApi.getPayPasswordStatus()
      if (status.isLocked) {
        throw new Error(formatWalletPayPasswordLockedMessage(status.lockedUntil))
      }
      if (status.isSet) {
        walletPayPasswordSession.markSet()
        return true
      }
      return false
    } catch (e) {
      if (walletPayPasswordSession.isSet()) {
        return true
      }
      throw e
    }
  }

  function waitSetupOnStack(): Promise<string> {
    return new Promise((resolve, reject) => {
      setupPasswordWaiterRef.current = { resolve, reject }
      setPane('setup')
    })
  }

  async function resolvePayPassword(): Promise<string> {
    let isSet = false
    try {
      isSet = await queryPayPasswordIsSet()
    } catch (e) {
      throw new Error(apiErrorMessageFrom(e) || '无法获取支付密码状态')
    }

    if (!isSet) {
      return waitSetupOnStack()
    }

    return openChatWalletPayPasswordVerifySheet()
  }

  function onSetupComplete(password: string) {
    walletPayPasswordSession.markSet()
    setupPasswordWaiterRef.current?.resolve(password)
    setupPasswordWaiterRef.current = null
    setPane('send')
  }

  function onSetupCancel() {
    setupPasswordWaiterRef.current?.reject(new PayPasswordPromptCancelledError())
    setupPasswordWaiterRef.current = null
    setPane('send')
  }

  return {
    pane,
    payPasswordStackLayer,
    resolvePayPassword,
    onSetupComplete,
    onSetupCancel,
  }
}