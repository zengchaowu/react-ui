import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import type { CwChatToolbarActionPayload } from '@zengchaowu/ui-shared/components/CwChatToolbar/types'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import { useImWalletApi } from '@zengchaowu/shared/functions/chat/api/imWallet'
import { useWalletApi } from '@zengchaowu/shared/functions/chat/api/wallet'
import type { TransferMemberOption } from '../../../components/BsChatTransferMemberPickerPanel/types'
import ChatWalletSendFlowHost from '../../../components/BsChatWalletSendFlowHost/BsChatWalletSendFlowHost'
import type {
  BsChatWalletSendFlowHostProps,
  ChatWalletSendSubmitPayload,
} from '../../../components/BsChatWalletSendFlowHost/types'
import { showMessage } from '../../../utils/appMessage'
import { translateCwText } from '../../../i18n'
// 副作用：注册 chatIm 域文案（钱包发送成功 / 失败提示；本模块不在组件内，只能走 translateCwText）
import '../../../i18n/domains/chatIm'
import { useChatLayoutViewport } from '../chatLayout/useChatLayoutViewport'
import { newImClientMessageIdFromBrowser } from '@zengchaowu/shared/functions/im/newImClientMessageIdFromBrowser'
import { patchTransferReceiverNameInImMessage } from '@zengchaowu/shared/functions/im/imWalletTransferPatch'
import { asImApiMessage } from '@zengchaowu/shared/functions/im/imApiBridge'
import {
  openChatWalletOverlayDialog,
  resolveWalletLayoutHost,
  resolveWalletSendDialogPresentation,
} from '../../lib/openChatWalletOverlayDialog'

export interface UseChatWalletSendFlowOptions {
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  /** 当前会话对象（对应 Vue `currentConversation.value`） */
  getCurrentConversation: () => ChatConversation | null
  prepareTransferMemberCandidates?: () => Promise<TransferMemberOption[]>
  mergeServerWalletMessage: (row: ImMessage) => Promise<void>
}

function newClientMessageId(): string {
  return newImClientMessageIdFromBrowser()
}

type WalletSendHostBridgeProps = Omit<BsChatWalletSendFlowHostProps, 'availableBalance'> & {
  getBalance: () => Promise<number | null>
}

/**
 * 发送流宿主：可用余额异步拉取后再渲染（React 命令式弹窗不会因外部 ref 变化重渲染，
 * 因此把余额请求放进桥接组件自身的 effect）。
 */
function WalletSendHostBridge({ getBalance, ...hostProps }: WalletSendHostBridgeProps) {
  const [availableBalance, setAvailableBalance] = useState<number | null>(null)
  const getBalanceRef = useRef(getBalance)
  getBalanceRef.current = getBalance

  useEffect(() => {
    let cancelled = false
    void getBalanceRef.current().then(
      (balance) => {
        if (!cancelled) setAvailableBalance(balance)
      },
      () => {
        /* 余额拉取失败不影响发送 */
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  return createElement(ChatWalletSendFlowHost, { ...hostProps, availableBalance })
}

/**
 * 转账 / 红包发送入口：工具栏点击 → 打开钱包发送浮层 → 支付密码验证后发 IM 消息。
 * 对应 Vue `useChatWalletSendFlow`。
 */
export function useChatWalletSendFlow(options: UseChatWalletSendFlowOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const { isBelowMd } = useChatLayoutViewport()
  const imWalletApi = useImWalletApi()
  const walletApi = useWalletApi()

  function walletLayoutHost() {
    return resolveWalletLayoutHost(isBelowMd)
  }

  /** Vue 侧该 ref 从未被置 true，保持同形返回普通布尔值 */
  const sendingWallet = false

  const getBalance = useCallback(async (): Promise<number | null> => {
    const b = await walletApi.getBalance()
    return b.available_balance
  }, [walletApi])

  const openWalletSendOverlay = useCallback(
    (mode: 'transfer' | 'red_envelope') => {
      const conv = optionsRef.current.getCurrentConversation()
      if (!conv) {
        showMessage(translateCwText('chatIm.walletFlow.noConversation'), 'warning')
        return
      }
      const cid = optionsRef.current.getActiveId()?.trim()
      if (!cid) return

      let activeWalletOverlay: { close: () => void } | null = null

      const submitWithPayPassword = async (
        payload: ChatWalletSendSubmitPayload,
        payPassword: string,
      ) => {
        const clientMessageId = newClientMessageId()
        let row =
          mode === 'transfer'
            ? await imWalletApi.sendTransfer({
                conversationId: cid,
                amount: payload.amount,
                greeting: payload.greeting,
                clientMessageId,
                receiverId: payload.receiverId,
                payPassword,
              })
            : await imWalletApi.sendRedEnvelope({
                conversationId: cid,
                amount: payload.amount,
                greeting: payload.greeting,
                clientMessageId,
                packetType: payload.packetType,
                packetCount: payload.packetCount,
                payPassword,
              })
        if (mode === 'transfer' && payload.receiverName?.trim()) {
          row = patchTransferReceiverNameInImMessage(
            asImApiMessage(row),
            payload.receiverName,
          ) as unknown as typeof row
        }
        await optionsRef.current.mergeServerWalletMessage(row)
        showMessage(
          translateCwText(
            mode === 'transfer'
              ? 'chatIm.walletFlow.transferSent'
              : 'chatIm.walletFlow.redEnvelopeSent',
          ),
          'success',
        )
        activeWalletOverlay?.close()
      }

      void (async () => {
        let transferMembers: TransferMemberOption[] = []
        if (mode === 'transfer') {
          transferMembers = (await optionsRef.current.prepareTransferMemberCandidates?.()) ?? []
          if (transferMembers.length === 0) {
            showMessage(translateCwText('chatIm.walletFlow.noTransferMembers'), 'warning')
            return
          }
        }

        const memberCount = optionsRef.current.getCurrentConversation()?.memberCount ?? 2
        const sendDialog = resolveWalletSendDialogPresentation({
          isBelowMd,
          mode,
          transferMemberCount: transferMembers.length,
        })
        activeWalletOverlay = openChatWalletOverlayDialog({
          isBelowMd,
          host: 'send',
          title: sendDialog.title,
          render: ({ close }) =>
            createElement(WalletSendHostBridge, {
              mode,
              layoutHost: walletLayoutHost(),
              dialogFrameHeader: sendDialog.dialogFrameHeader,
              memberCount,
              transferMembers: mode === 'transfer' ? transferMembers : undefined,
              getBalance,
              submitWithPayPassword,
              onClose: close,
            }),
        })
      })()
    },
    [imWalletApi, isBelowMd, getBalance],
  )

  const handleWalletToolbarAction = useCallback(
    (payload: CwChatToolbarActionPayload): boolean => {
      if (payload.key === 'transfer') {
        openWalletSendOverlay('transfer')
        return true
      }
      if (payload.key === 'red_envelope') {
        openWalletSendOverlay('red_envelope')
        return true
      }
      return false
    },
    [openWalletSendOverlay],
  )

  return {
    sendingWallet,
    openWalletSendOverlay,
    handleWalletToolbarAction,
  }
}