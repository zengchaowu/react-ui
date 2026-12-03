import { useEffect, useMemo, useState } from 'react'
import { PayPasswordPromptCancelledError } from '@zengchaowu/shared/functions/wallet/walletPayPasswordFlowSession'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { createBrowserWalletPayPasswordSessionAccess } from '@zengchaowu/shared/functions/wallet/createBrowserWalletPayPasswordSessionAccess'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { walletFlowDialogLeadingNav } from '@zengchaowu/shared/constants/chat/walletFlowLeadingNav'
import { chatOverlayDialogContentSurfaceClass } from '@zengchaowu/ui-shared/constants/chat/chatOverlayDialog'
import { CwStackShell } from '../CwStackShell'
import { CwChatOverlayStackShell } from '../CwChatOverlayStackShell'
import { CwChatMobileSubPage } from '../CwChatMobileSubPage'
import { CwChatOverlayFlowListHeader } from '../CwChatOverlayFlowListHeader'
import { BsChatWalletPayPasswordSetupStackPane } from '../BsChatWalletPayPasswordSetupStackPane'
import { BsChatRedEnvelopeSendPanel } from '../BsChatRedEnvelopeSendPanel'
import { BsChatTransferMemberPickerPanel } from '../BsChatTransferMemberPickerPanel'
import type { TransferMemberOption } from '../BsChatTransferMemberPickerPanel'
import { BsChatTransferSendPanel } from '../BsChatTransferSendPanel'
import { useWalletSendFlowPayPassword } from '../../chatKit/hooks/wallet/useWalletSendFlowPayPassword'
import { showApiError, showMessage } from '../../utils/appMessage'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatWalletSendFlowHostProps, ChatWalletSendSubmitPayload } from './types'

/**
 * 后端错误提示的哨兵文案（协议值，不翻译）：
 * 命中说明用户尚未设置支付密码，需要清空本地支付密码会话。
 */
const PAY_PASSWORD_NOT_SET_MESSAGE = '请先设置支付密码' // i18n-ignore: 后端错误文案哨兵

export default function BsChatWalletSendFlowHost(props: BsChatWalletSendFlowHostProps) {
  const {
    mode,
    memberCount = 2,
    availableBalance,
    layoutHost = 'fullscreen',
    dialogFrameHeader = false,
    submitWithPayPassword,
    onClose,
  } = props

  const t = useCwText()

  const walletPayPasswordSession = useMemo(
    () => createBrowserWalletPayPasswordSessionAccess(getAuthSub),
    [],
  )

  const { pane, payPasswordStackLayer, resolvePayPassword, onSetupComplete, onSetupCancel } =
    useWalletSendFlowPayPassword({ walletPayPasswordSession })

  const [selectedTransferReceiver, setSelectedTransferReceiver] =
    useState<TransferMemberOption | null>(null)

  const transferMembers = useMemo(() => props.transferMembers ?? [], [props.transferMembers])

  const isMultiMemberTransfer = mode === 'transfer' && transferMembers.length > 1

  const singleTransferReceiver =
    mode === 'transfer' && transferMembers.length === 1
      ? (transferMembers[0] ?? null)
      : null

  const transferStackLayer: 'list' | 'detail' =
    mode !== 'transfer'
      ? 'list'
      : !isMultiMemberTransfer
        ? 'list'
        : selectedTransferReceiver
          ? 'detail'
          : 'list'

  const sendFlowListLeadingNav = walletFlowDialogLeadingNav(layoutHost, 'list')
  const sendFlowDetailLeadingNav = walletFlowDialogLeadingNav(layoutHost, 'detail')

  const dialogStackLayer = (() => {
    if (layoutHost !== 'dialog') return 'list'
    if (pane === 'setup') return 'detail'
    if (isMultiMemberTransfer && selectedTransferReceiver) return 'detail'
    return 'list'
  })()

  // 对应 Vue `watch(transferMembers, { immediate: true })`
  useEffect(() => {
    if (mode !== 'transfer') {
      setSelectedTransferReceiver(null)
      return
    }
    if (transferMembers.length === 1) {
      setSelectedTransferReceiver(transferMembers[0] ?? null)
      return
    }
    setSelectedTransferReceiver(null)
  }, [mode, transferMembers])

  function activeTransferReceiver(): TransferMemberOption | null {
    if (mode !== 'transfer') return null
    return selectedTransferReceiver ?? singleTransferReceiver
  }

  function handleClose() {
    onClose?.()
  }

  async function handleSendSubmit(payload: ChatWalletSendSubmitPayload) {
    const receiver = activeTransferReceiver()
    if (mode === 'transfer' && !receiver) {
      showMessage(t('chatIm.transfer.selectReceiver'), 'warning')
      return
    }

    const merged: ChatWalletSendSubmitPayload =
      mode === 'transfer' && receiver
        ? {
            ...payload,
            receiverId: receiver.userId,
            receiverName: receiver.name,
          }
        : payload

    try {
      const payPassword = await resolvePayPassword()
      await submitWithPayPassword(merged, payPassword)
      walletPayPasswordSession.markSet()
      handleClose()
    } catch (e) {
      if (e instanceof PayPasswordPromptCancelledError) {
        throw e
      }
      const message = apiErrorMessageFrom(e)
      if (message.includes(PAY_PASSWORD_NOT_SET_MESSAGE)) {
        walletPayPasswordSession.clear()
      }
      showApiError(e, 'error')
      if (!message) {
        showMessage(
          mode === 'transfer'
            ? t('chatIm.transfer.transferFailed')
            : t('chatIm.transfer.sendFailed'),
          'error',
        )
      }
      throw e
    }
  }

  function onTransferPickerSelect(member: TransferMemberOption) {
    setSelectedTransferReceiver(member)
  }

  function onTransferAmountCancel() {
    if (isMultiMemberTransfer) {
      setSelectedTransferReceiver(null)
      return
    }
    handleClose()
  }

  const redEnvelopePanel = (host: 'fullscreen' | 'dialog', embedded: boolean) => (
    <BsChatRedEnvelopeSendPanel
      layoutHost={host}
      embedded={embedded}
      memberCount={memberCount}
      availableBalance={availableBalance}
      submitRequest={handleSendSubmit}
      onCancel={handleClose}
      onSuccess={handleClose}
    />
  )

  const transferSendPanel = (
    receiver: TransferMemberOption,
    host: 'fullscreen' | 'dialog',
    embedded: boolean,
  ) => (
    <BsChatTransferSendPanel
      layoutHost={host}
      embedded={embedded}
      receiver={receiver}
      availableBalance={availableBalance}
      submitRequest={handleSendSubmit}
      onCancel={handleClose}
      onSuccess={handleClose}
    />
  )

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {layoutHost === 'dialog' ? (
        <CwChatOverlayStackShell
          stack={dialogStackLayer}
          pageClass={chatOverlayDialogContentSurfaceClass}
          listSlot={
            dialogFrameHeader ? (
              <div
                className={[
                  'flex h-full min-h-0 w-full flex-col',
                  chatOverlayDialogContentSurfaceClass,
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {mode === 'red_envelope'
                  ? redEnvelopePanel('dialog', true)
                  : singleTransferReceiver
                    ? transferSendPanel(singleTransferReceiver, 'dialog', true)
                    : null}
              </div>
            ) : (
              <>
                {mode === 'red_envelope' ? (
                  <CwChatMobileSubPage
                    title={t('chatIm.redEnvelope.sendTitle')}
                    leadingNav={sendFlowListLeadingNav}
                    onBack={handleClose}
                  >
                    {redEnvelopePanel('dialog', true)}
                  </CwChatMobileSubPage>
                ) : isMultiMemberTransfer ? (
                  <div
                    className={[
                      'flex h-full min-h-0 w-full flex-col',
                      chatOverlayDialogContentSurfaceClass,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <CwChatOverlayFlowListHeader
                      title={t('chatIm.transfer.pickerTitle')}
                      onClose={handleClose}
                    />
                    <div className="min-h-0 flex-1 overflow-y-auto">
                      <BsChatTransferMemberPickerPanel
                        layoutHost="dialog"
                        embedded
                        members={transferMembers}
                        onCancel={handleClose}
                        onSelect={onTransferPickerSelect}
                      />
                    </div>
                  </div>
                ) : singleTransferReceiver ? (
                  <CwChatMobileSubPage
                    title={t('chatIm.transfer.title')}
                    leadingNav={sendFlowListLeadingNav}
                    onBack={handleClose}
                  >
                    {transferSendPanel(singleTransferReceiver, 'dialog', true)}
                  </CwChatMobileSubPage>
                ) : null}
              </>
            )
          }
          detailSlot={
            <>
              {selectedTransferReceiver && pane === 'send' ? (
                <CwChatMobileSubPage
                  title={t('chatIm.transfer.title')}
                  leadingNav={sendFlowDetailLeadingNav}
                  onBack={onTransferAmountCancel}
                >
                  <BsChatTransferSendPanel
                    layoutHost="dialog"
                    embedded
                    receiver={selectedTransferReceiver}
                    availableBalance={availableBalance}
                    submitRequest={handleSendSubmit}
                    onCancel={onTransferAmountCancel}
                    onSuccess={handleClose}
                  />
                </CwChatMobileSubPage>
              ) : pane === 'setup' ? (
                <BsChatWalletPayPasswordSetupStackPane
                  onCancel={onSetupCancel}
                  onComplete={onSetupComplete}
                />
              ) : null}
            </>
          }
        />
      ) : (
        <CwStackShell
          stack={payPasswordStackLayer}
          listSlot={
            <CwStackShell
              stack={transferStackLayer}
              listSlot={
                mode === 'red_envelope' ? (
                  <BsChatRedEnvelopeSendPanel
                    layoutHost={layoutHost}
                    leadingNav={sendFlowListLeadingNav}
                    memberCount={memberCount}
                    availableBalance={availableBalance}
                    submitRequest={handleSendSubmit}
                    onCancel={handleClose}
                    onSuccess={handleClose}
                  />
                ) : isMultiMemberTransfer ? (
                  <BsChatTransferMemberPickerPanel
                    layoutHost={layoutHost}
                    leadingNav={sendFlowListLeadingNav}
                    members={transferMembers}
                    onCancel={handleClose}
                    onSelect={onTransferPickerSelect}
                  />
                ) : singleTransferReceiver ? (
                  <BsChatTransferSendPanel
                    layoutHost={layoutHost}
                    leadingNav={sendFlowListLeadingNav}
                    receiver={singleTransferReceiver}
                    availableBalance={availableBalance}
                    submitRequest={handleSendSubmit}
                    onCancel={handleClose}
                    onSuccess={handleClose}
                  />
                ) : null
              }
              detailSlot={
                selectedTransferReceiver ? (
                  <BsChatTransferSendPanel
                    layoutHost={layoutHost}
                    leadingNav={sendFlowDetailLeadingNav}
                    receiver={selectedTransferReceiver}
                    availableBalance={availableBalance}
                    submitRequest={handleSendSubmit}
                    onCancel={onTransferAmountCancel}
                    onSuccess={handleClose}
                  />
                ) : null
              }
            />
          }
          detailSlot={
            <BsChatWalletPayPasswordSetupStackPane
              onCancel={onSetupCancel}
              onComplete={onSetupComplete}
            />
          }
        />
      )}
    </div>
  )
}