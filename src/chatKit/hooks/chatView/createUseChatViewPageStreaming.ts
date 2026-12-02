import { useEffect, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import { useChatViewAiReplyStream } from './aiReplyStream/useChatViewAiReplyStream'
import {
  createChatViewMediaOutboundPipeline,
  type ChatViewMediaOutboundPipeline,
  type ChatViewMediaOutboundPipelineImApi,
} from './createChatViewMediaOutboundPipeline'
import { useChatViewMentionInputs } from './useChatViewMentionInputs'
import {
  useChatViewChatProfiles,
  type ChatViewChatUserProfile,
} from './useChatViewChatProfiles'
import type {
  AiReplyStreamSocket,
  UseChatViewAiReplyStreamOptions,
} from './chatViewAiReplyStreamTypes'

/** 聊天页编排（useChatViewPageCore）对「流式与档案域」暴露的最小结构 */
export interface ChatViewPageStreamingCore {
  imApi: ChatViewMediaOutboundPipelineImApi
  /** 当前消息列表（对应 Vue `messages`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  /** 当前会话 id（对应 Vue `activeId`） */
  getActiveId: () => string | null
  /** 会话列表（对应 Vue `conversations`） */
  getConversations: () => ChatConversation[]
  /** 当前会话对象（对应 Vue `currentConversation`） */
  getCurrentConversation: () => ChatConversation | null
  dispatchOutboundSend: UseChatViewAiReplyStreamOptions['dispatchOutboundSend']
  conversationMemberProfileCache: Map<string, Map<string, ChatViewChatUserProfile>>
  /** 多人成员缓存版本号（对应 Vue `conversationMemberProfileCacheTick`） */
  conversationMemberProfileCacheTick: number
  knownUserProfileCache: Map<string, ChatViewChatUserProfile>
  /** 已知用户缓存版本号（对应 Vue `knownUserProfileCacheTick`） */
  knownUserProfileCacheTick: number
  ensureConversationMemberProfiles: (conversationId: string, force?: boolean) => Promise<void>
  setMediaUploadProgress: (clientMessageId: string, value: number | null) => void
  setMediaAwaitingServerOss: (clientMessageId: string, value: boolean) => void
  revokeLocalMediaPreview: (clientMessageId: string) => void
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  refreshConversationsFromDexie: () => Promise<void>
  setActiveStandaloneMediaClientMessageId: (clientMessageId: string | null) => void
  imRowsToChatMessagesWithProfiles: (rows: ImMessage[], uid: string) => Promise<ChatMessage[]>
  /**
   * 侧边缓冲气泡追加入口（对应 Vue `appendFromSideBufferRef`）：
   * core 持有该容器，流式域在挂载后把实现写进 `fn`，供消息列表同步时补挂 AI 气泡。
   */
  appendFromSideBufferRef?: { fn: ((cid: string) => void) | null }
}

/** 站点注入：IM 长连接、加入会话、未登录引导 */
export interface CreateUseChatViewPageStreamingDeps {
  /** IM 长连接 getter（对应 Vue `socketRef`）；缺省读 `readImCallSocket()` */
  getSocket?: () => AiReplyStreamSocket | null | undefined
  /** 加入 / 离开会话房间（对应 Vue `emitJoinConversation`） */
  emitJoinConversation?: (conversationId: string | null) => void
  onRequireLogin: () => void | Promise<unknown>
}

/**
 * 聊天页流式与档案域：AI 回复流、媒体出站管线、@ 提及候选、用户档案解析。
 * 对应 Vue `createUseChatViewPageStreaming`；React 侧所有 Ref 入参改为 getter，
 * 媒体出站管线用 ref 只创建一次（保留上传中的 in-flight 状态）。
 */
export function createUseChatViewPageStreaming(deps: CreateUseChatViewPageStreamingDeps) {
  return function useChatViewPageStreaming(core: ChatViewPageStreamingCore) {
    const coreRef = useRef(core)
    coreRef.current = core
    const depsRef = useRef(deps)
    depsRef.current = deps

    const {
      imApi,
      conversationMemberProfileCache,
      conversationMemberProfileCacheTick,
      knownUserProfileCache,
      knownUserProfileCacheTick,
      ensureConversationMemberProfiles,
      setMediaUploadProgress,
      setMediaAwaitingServerOss,
      revokeLocalMediaPreview,
      patchActiveConversationMessageByClientId,
      refreshConversationsFromDexie,
      setActiveStandaloneMediaClientMessageId,
      imRowsToChatMessagesWithProfiles,
      appendFromSideBufferRef,
    } = core

    function resolveStreamSenderFromCache(
      conversationId: string,
      userId: string,
    ): { name?: string; avatar?: string } | null {
      const cid = normalizeImConversationId(conversationId)
      const uid = userId.trim()
      if (!cid || !uid) return null
      return conversationMemberProfileCache.get(cid)?.get(uid) ?? null
    }

    const {
      appendAiStreamBubbleFromSideBufferIfNeeded,
      activeAiStreamRunId,
      outboundHoldActive,
      isMessageInputDisabled,
      enqueueOrDispatchOutbound,
      onStopActiveAiReply,
      onAiReplyStart,
      onAiReplyDelta,
      onAiReplyThoughtDelta,
      onAiReplyTaskNote,
      onAiReplyDone,
      onAiReplyToolStart,
      onAiReplyToolDone,
      onRetryAgentProxy,
    } = useChatViewAiReplyStream({
      getMessages: () => coreRef.current.getMessages(),
      setMessages: (updater) => coreRef.current.setMessages(updater),
      getActiveId: () => coreRef.current.getActiveId(),
      getConversations: () => coreRef.current.getConversations(),
      getCurrentConversation: () => coreRef.current.getCurrentConversation(),
      dispatchOutboundSend: (...args) => coreRef.current.dispatchOutboundSend(...args),
      resolveStreamSender: resolveStreamSenderFromCache,
      getStreamSenderProfileEpoch: () => coreRef.current.conversationMemberProfileCacheTick,
      outboundHoldSurface: 'chat',
      getSocket: () => depsRef.current.getSocket?.(),
      emitJoinConversation: (conversationId) =>
        depsRef.current.emitJoinConversation?.(conversationId),
    })

    // Vue 在 setup 内直接赋值；React 侧在提交后写入，并在卸载时复位
    useEffect(() => {
      if (!appendFromSideBufferRef) return
      appendFromSideBufferRef.fn = appendAiStreamBubbleFromSideBufferIfNeeded
      return () => {
        appendFromSideBufferRef.fn = null
      }
    }, [appendFromSideBufferRef, appendAiStreamBubbleFromSideBufferIfNeeded])

    const mediaPipelineRef = useRef<ChatViewMediaOutboundPipeline | null>(null)
    if (!mediaPipelineRef.current) {
      mediaPipelineRef.current = createChatViewMediaOutboundPipeline({
        imApi,
        getActiveConversationId: () => coreRef.current.getActiveId(),
        setMessages: (updater) => coreRef.current.setMessages(updater),
        setMediaUploadProgress: (...args) => coreRef.current.setMediaUploadProgress(...args),
        setMediaAwaitingServerOss: (...args) => coreRef.current.setMediaAwaitingServerOss(...args),
        revokeLocalMediaPreview: (...args) => coreRef.current.revokeLocalMediaPreview(...args),
        patchActiveConversationMessageByClientId: (...args) =>
          coreRef.current.patchActiveConversationMessageByClientId(...args),
        refreshConversationsFromDexie: () => coreRef.current.refreshConversationsFromDexie(),
        setActiveStandaloneMediaClientMessageId: (clientMessageId) =>
          coreRef.current.setActiveStandaloneMediaClientMessageId(clientMessageId),
        imRowsToChatMessagesWithProfiles: (...args) =>
          coreRef.current.imRowsToChatMessagesWithProfiles(...args),
        onRequireLogin: () => depsRef.current.onRequireLogin(),
      })
    }
    const {
      sendToolbarPickedAsStandaloneMedia,
      sendVoiceMessage,
      retryFailedStandaloneMedia,
    } = mediaPipelineRef.current

    const {
      messageInputMentionItems,
      chatMentionLabelResolver,
      chatMentionProfileResolver,
    } = useChatViewMentionInputs({
      activeId: core.getActiveId(),
      currentConversation: core.getCurrentConversation(),
      conversationMemberProfileCache,
      conversationMemberProfileCacheTick,
      knownUserProfileCache,
      knownUserProfileCacheTick,
    })

    const {
      resolveForwardMentionLabel,
      resolveChatUserProfile,
      prepareTransferMemberCandidates,
    } = useChatViewChatProfiles({
      getActiveId: () => coreRef.current.getActiveId(),
      getCurrentConversation: () => coreRef.current.getCurrentConversation(),
      getMessages: () => coreRef.current.getMessages(),
      conversationMemberProfileCache,
      knownUserProfileCache,
      getChatMentionLabelResolver: () => chatMentionLabelResolver,
      getChatMentionProfileResolver: () => chatMentionProfileResolver,
      ensureConversationMemberProfiles: (...args) =>
        coreRef.current.ensureConversationMemberProfiles(...args),
    })

    return {
      activeAiStreamRunId,
      outboundHoldActive,
      isMessageInputDisabled,
      enqueueOrDispatchOutbound,
      onStopActiveAiReply,
      onAiReplyStart,
      onAiReplyDelta,
      onAiReplyThoughtDelta,
      onAiReplyTaskNote,
      onAiReplyDone,
      onAiReplyToolStart,
      onAiReplyToolDone,
      onRetryAgentProxy,
      sendToolbarPickedAsStandaloneMedia,
      sendVoiceMessage,
      retryFailedStandaloneMedia,
      messageInputMentionItems,
      chatMentionLabelResolver,
      chatMentionProfileResolver,
      resolveForwardMentionLabel,
      resolveChatUserProfile,
      prepareTransferMemberCandidates,
      appendAiStreamBubbleFromSideBufferIfNeeded,
    }
  }
}