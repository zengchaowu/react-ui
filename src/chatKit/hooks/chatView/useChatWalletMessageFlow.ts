import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { TransferMemberOption } from '../../../components/BsChatTransferMemberPickerPanel/types'
import { showMessage } from '../../../utils/appMessage'
import { translateCwText } from '../../../i18n'
// 副作用：注册 chatIm 域文案（命令式提示语只能走 translateCwText）
import '../../../i18n/domains/chatIm'
import { useChatWalletRedEnvelopeFlow } from './useChatWalletRedEnvelopeFlow'
import { useChatWalletSendFlow } from './useChatWalletSendFlow'

export interface UseChatWalletMessageFlowOptions {
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  /** 更新消息列表（对应 Vue `messages.value = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getCurrentConversation: () => ChatConversation | null
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  refreshConversationsFromDexie?: () => Promise<void>
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  resolveUserProfile?: (
    userId: string,
  ) => { name: string; avatar?: string } | undefined
  prepareTransferMemberCandidates?: () => Promise<TransferMemberOption[]>
  /** 订阅消息列表变化（红包详情浮层依据） */
  subscribeMessages?: (listener: () => void) => () => void
}

/**
 * 钱包消息（红包 / 转账）聚合：工具栏发送入口 + 气泡点击。
 * 对应 Vue `useChatWalletMessageFlow`。
 */
export function useChatWalletMessageFlow(options: UseChatWalletMessageFlowOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const redEnvelopeFlow = useChatWalletRedEnvelopeFlow({
    getActiveId: options.getActiveId,
    getMessages: options.getMessages,
    setMessages: options.setMessages,
    getCurrentConversation: options.getCurrentConversation,
    imRowsToChatMessagesWithProfiles: options.imRowsToChatMessagesWithProfiles,
    refreshConversationsFromDexie: options.refreshConversationsFromDexie,
    scheduleScrollMessagesToBottom: options.scheduleScrollMessagesToBottom,
    resolveUserProfile: options.resolveUserProfile,
    subscribeMessages: options.subscribeMessages,
  })

  const sendFlow = useChatWalletSendFlow({
    getActiveId: options.getActiveId,
    getCurrentConversation: options.getCurrentConversation,
    prepareTransferMemberCandidates: options.prepareTransferMemberCandidates,
    mergeServerWalletMessage: redEnvelopeFlow.mergeServerWalletMessage,
  })

  const handleWalletMessageClick = useCallback(
    (message: ChatMessage) => {
      if (message.type === 'red_envelope' && message.redEnvelope) {
        redEnvelopeFlow.openRedEnvelopeOverlay(message)
        return
      }

      if (message.type === 'transfer' && message.walletTransfer) {
        const t = message.walletTransfer
        showMessage(
          translateCwText(
            message.isOwn
              ? 'chatIm.walletFlow.transferSentAmount'
              : 'chatIm.walletFlow.transferReceivedAmount',
            { amount: t.amount.toFixed(2) },
          ),
          'info',
        )
      }
    },
    [redEnvelopeFlow],
  )

  return {
    sendingWallet: sendFlow.sendingWallet,
    handleWalletToolbarAction: sendFlow.handleWalletToolbarAction,
    handleWalletMessageClick,
  }
}