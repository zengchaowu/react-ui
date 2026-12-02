import { useMemo } from 'react'
import { useWalletApi } from '@zengchaowu/shared/functions/chat/api/wallet'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { createBrowserWalletPayPasswordSessionAccess } from '@zengchaowu/shared/functions/wallet/createBrowserWalletPayPasswordSessionAccess'
import { CwChatMobileSubPage } from '../CwChatMobileSubPage'
import { CwWalletPayPasswordPanel } from '../CwWalletPayPasswordPanel'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatWalletPayPasswordSetupStackPaneProps } from './types'

export default function BsChatWalletPayPasswordSetupStackPane({
  onCancel,
  onComplete,
}: BsChatWalletPayPasswordSetupStackPaneProps) {
  const t = useCwText()

  const walletPayPasswordSession = useMemo(
    () => createBrowserWalletPayPasswordSessionAccess(getAuthSub),
    [],
  )

  const walletApi = useWalletApi()

  async function submitPassword(password: string) {
    await walletApi.setPayPassword({
      password,
      confirmPassword: password,
    })
    walletPayPasswordSession.markSet()
  }

  return (
    <CwChatMobileSubPage
      title={t('chatIm.wallet.payPasswordSetupTitle')}
      pageClass="bg-[var(--bg-color-container)]"
      onBack={() => onCancel?.()}
    >
      <CwWalletPayPasswordPanel
        mode="setup"
        embedded
        submitPassword={submitPassword}
        onCancel={() => onCancel?.()}
        onComplete={(password) => onComplete?.(password)}
      />
    </CwChatMobileSubPage>
  )
}