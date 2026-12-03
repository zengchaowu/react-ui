import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { createChatViewMediaOssUploadRunner } from './chatViewMediaOutboundOssUpload'
import { createChatViewMediaQueueRun } from './chatViewMediaOutboundQueueRun'
import { createChatViewMediaOutboundSelection } from '@zengchaowu/shared/functions/chat/lib/createChatViewMediaOutboundSelection'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { showMessage } from '../../../utils/appMessage'
import { translateCwText } from '../../../i18n'

export type ChatViewMediaOutboundPipelineImApi = Pick<
  ReturnType<typeof useImApi>,
  'registerMediaOutbound' | 'completeMediaUpload' | 'failMediaUpload' | 'getMessages'
>

export interface ChatViewMediaOutboundPipelineOptions {
  imApi: ChatViewMediaOutboundPipelineImApi
  getActiveConversationId: () => string | null
  /** 更新消息列表（对应 Vue `messages.value`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  setMediaUploadProgress: (clientMessageId: string, value: number | null) => void
  setMediaAwaitingServerOss: (clientMessageId: string, value: boolean) => void
  revokeLocalMediaPreview: (clientMessageId: string) => void
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  setActiveStandaloneMediaClientMessageId?: (clientMessageId: string | null) => void
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string,
  ) => Promise<ChatMessage[]>
  /** 未登录时的站点登录引导（原 promptPhoneLogin） */
  onRequireLogin: () => void | Promise<unknown>
}

export interface ChatViewMediaOutboundPipeline {
  sendToolbarPickedAsStandaloneMedia: (toolKey: string, files: File[]) => Promise<void>
  sendVoiceMessage: (payload: {
    file: File
    durationMs: number
    previewUrl: string
  }) => Promise<void>
  /** 上传失败后凭 Dexie 本地副本重新走注册+OSS+落库 */
  retryFailedStandaloneMedia: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<
    'ok' | 'upload_failed' | 'no_blob' | 'blob_not_persisted' | 'not_retryable' | 'skipped'
  >
}

/**
 * 媒体出站管线工厂：只负责组装各阶段（选择校验 → 本地草稿 → 注册/上传 → 队列调度与重试），
 * 并保持对外 API 不变。对应 Vue `createChatViewMediaOutboundPipeline`。
 */
export function createChatViewMediaOutboundPipeline(
  options: ChatViewMediaOutboundPipelineOptions,
): ChatViewMediaOutboundPipeline {
  const {
    imApi,
    getActiveConversationId,
    setMessages,
    setMediaUploadProgress,
    setMediaAwaitingServerOss,
    revokeLocalMediaPreview,
    patchActiveConversationMessageByClientId,
    refreshConversationsFromDexie,
    setActiveStandaloneMediaClientMessageId,
    imRowsToChatMessagesWithProfiles,
    onRequireLogin,
  } = options

  const mediaPipelineInflight = new Set<string>()

  // 上传与进度事件
  const { mediaUploadOssCompleteLoop } = createChatViewMediaOssUploadRunner({
    imApi,
    setMessages,
    getActiveConversationId,
    setMediaUploadProgress,
    setMediaAwaitingServerOss,
    revokeLocalMediaPreview,
    patchActiveConversationMessageByClientId,
    refreshConversationsFromDexie,
    imRowsToChatMessagesWithProfiles,
  })

  // 队列调度与重试
  const {
    withActiveStandaloneMedia,
    runMediaPipelineRegisterAndUpload,
    retryFailedStandaloneMedia,
  } = createChatViewMediaQueueRun({
    imApi,
    getActiveConversationId,
    setMessages,
    patchActiveConversationMessageByClientId,
    setActiveStandaloneMediaClientMessageId,
    mediaPipelineInflight,
    mediaUploadOssCompleteLoop,
  })

  // 选择与校验
  const { sendToolbarPickedAsStandaloneMedia, sendVoiceMessage } =
    createChatViewMediaOutboundSelection({
      getActiveConversationId,
      mediaPipelineInflight,
      withActiveStandaloneMedia,
      runMediaPipelineRegisterAndUpload,
      patchActiveConversationMessageByClientId,
      refreshConversationsFromDexie,
      getUserId: getAuthSub,
      notifyMissingConversation: () =>
        showMessage(translateCwText('commonChatKit.chatView.selectConversationFirst'), 'warning'),
      onRequireLogin,
    })

  return {
    sendToolbarPickedAsStandaloneMedia,
    sendVoiceMessage,
    retryFailedStandaloneMedia,
  }
}