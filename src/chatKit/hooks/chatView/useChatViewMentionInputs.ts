import { useMemo } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import {
  buildChatMentionInputItemSpecs,
  resolveChatMentionDisplayLabel,
} from '@zengchaowu/shared/functions/im/imMentionInputItems'
import type { CwMessageInputMentionItem } from '../../../components/CwChatMessageCell/mentionProfile.types'

/** 会话成员 / 已知用户的最小资料结构 */
export interface ChatViewMentionProfile {
  name: string
  avatar?: string
}

export interface UseChatViewMentionInputsOptions {
  activeId: string | null
  currentConversation: ChatConversation | null
  conversationMemberProfileCache: Map<string, Map<string, ChatViewMentionProfile>>
  /** 成员资料缓存版本号：变化时重算（对应 Vue 的 Ref 依赖） */
  conversationMemberProfileCacheTick: number
  knownUserProfileCache: Map<string, ChatViewMentionProfile>
  /** 已知用户资料缓存版本号 */
  knownUserProfileCacheTick: number
}

/**
 * 输入框 @ 候选与显示名解析（对应 Vue `useChatViewMentionInputs`）。
 * 仅多人会话返回候选；单聊 / 无会话返回 `undefined`。
 */
export function useChatViewMentionInputs(options: UseChatViewMentionInputsOptions) {
  const {
    activeId,
    currentConversation,
    conversationMemberProfileCache,
    conversationMemberProfileCacheTick,
    knownUserProfileCache,
    knownUserProfileCacheTick,
  } = options

  const messageInputMentionItems = useMemo((): CwMessageInputMentionItem[] | undefined => {
    void conversationMemberProfileCacheTick
    const cid = activeId
    if (!cid || !chatConversationIsMultiParty(currentConversation)) return undefined
    const members = conversationMemberProfileCache.get(cid)
    if (!members || members.size === 0) return []
    return buildChatMentionInputItemSpecs({
      members,
      myUserId: getAuthSub(),
      shortId: imMessageShortId,
    }) as CwMessageInputMentionItem[]
  }, [
    activeId,
    currentConversation,
    conversationMemberProfileCache,
    conversationMemberProfileCacheTick,
  ])

  const chatMentionLabelResolver = useMemo((): ((userId: string) => string) | undefined => {
    void conversationMemberProfileCacheTick
    if (!chatConversationIsMultiParty(currentConversation)) return undefined
    return (userId: string) => {
      const cid = activeId
      if (!cid) return imMessageShortId(userId)
      const profile = conversationMemberProfileCache.get(cid)?.get(userId)
      if (profile?.name) return profile.name
      return imMessageShortId(userId)
    }
  }, [activeId, currentConversation, conversationMemberProfileCache, conversationMemberProfileCacheTick])

  const chatMentionProfileResolver = useMemo(() => {
    void conversationMemberProfileCacheTick
    void knownUserProfileCacheTick
    if (!chatConversationIsMultiParty(currentConversation)) return undefined
    return (userId: string) => {
      const cid = activeId
      const id = userId.trim()
      const fromMember = cid ? conversationMemberProfileCache.get(cid)?.get(id) : undefined
      const fromKnown = knownUserProfileCache.get(id)
      return resolveChatMentionDisplayLabel({
        userId,
        memberProfile: fromMember,
        knownProfile: fromKnown,
        shortId: imMessageShortId,
      })
    }
  }, [
    activeId,
    currentConversation,
    conversationMemberProfileCache,
    conversationMemberProfileCacheTick,
    knownUserProfileCache,
    knownUserProfileCacheTick,
  ])

  return {
    messageInputMentionItems,
    chatMentionLabelResolver,
    chatMentionProfileResolver,
  }
}