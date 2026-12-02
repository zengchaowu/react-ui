import { useCallback } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import { normalizeConversationMemberIds } from '@zengchaowu/shared/functions/im/imConversationRowFields'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { getAdminImDb, imDbGetConversation } from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { translateCwText } from '../../../i18n'
import '../../../i18n/domains/commonChatKit'

/** 聊天内的用户资料（昵称 + 可选头像） */
export type ChatViewChatUserProfile = { name: string; avatar?: string }

/** 转账收款人候选（与站点 ChatTransferMemberPickerPanel 的 TransferMemberOption 结构一致） */
export interface ChatTransferMemberOption {
  userId: string
  name: string
  avatar?: string
}

export interface UseChatViewChatProfilesOptions {
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  /** 当前会话对象（对应 Vue `currentConversation.value`） */
  getCurrentConversation: () => ChatConversation | null
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  conversationMemberProfileCache: Map<string, Map<string, ChatViewChatUserProfile>>
  knownUserProfileCache: Map<string, ChatViewChatUserProfile>
  getChatMentionLabelResolver: () =>
    | ((userId: string) => string | undefined)
    | undefined
  getChatMentionProfileResolver: () =>
    | ((userId: string) => { label: string; avatar?: string } | undefined)
    | undefined
  ensureConversationMemberProfiles: (
    conversationId: string,
    force?: boolean,
  ) => Promise<void>
}

/**
 * 聊天页的用户资料解析：@ 提及、转发/回复昵称、转账收款人候选。
 * 对应 Vue `useChatViewChatProfiles`；React 侧所有响应式入参改为 getter（调用时取最新值），
 * 不再需要 Vue 的 `conversationMemberProfileCacheTick` 强制刷新令牌。
 */
export function useChatViewChatProfiles(options: UseChatViewChatProfilesOptions) {
  const { conversationMemberProfileCache, knownUserProfileCache } = options

  const resolveChatUserProfile = useCallback(
    (userId: string): ChatViewChatUserProfile => {
      const uid = userId.trim()
      const me = getAuthSub()?.trim()
      if (me && uid === me) return { name: translateCwText('commonChatKit.chatProfiles.me') }
      const fromResolver = options.getChatMentionProfileResolver()?.(uid)
      if (fromResolver?.label) {
        return {
          name: fromResolver.label,
          ...(fromResolver.avatar ? { avatar: fromResolver.avatar } : {}),
        }
      }
      const cid = options.getActiveId()?.trim()
      if (cid) {
        const fromMember = conversationMemberProfileCache.get(cid)?.get(uid)
        if (fromMember) return fromMember
      }
      const known = knownUserProfileCache.get(uid)
      if (known) return known
      return { name: imMessageShortId(uid) }
    },
    [conversationMemberProfileCache, knownUserProfileCache],
  )

  const resolveForwardMentionLabel = useCallback(
    (userId: string): string => {
      const fromResolver = options.getChatMentionLabelResolver()?.(userId)?.trim()
      if (fromResolver) return fromResolver
      const cid = options.getActiveId()?.trim()
      if (cid && chatConversationIsMultiParty(options.getCurrentConversation())) {
        const name = conversationMemberProfileCache.get(cid)?.get(userId)?.name?.trim()
        if (name) return name
      }
      return imMessageShortId(userId)
    },
    [conversationMemberProfileCache],
  )

  const prepareTransferMemberCandidates = useCallback(async (): Promise<
    ChatTransferMemberOption[]
  > => {
    const cid = options.getActiveId()?.trim()
    if (!cid) return []
    const me = String(getAuthSub() ?? '').trim()
    const conv = options.getCurrentConversation()
    const messages = options.getMessages()
    const isMulti = chatConversationIsMultiParty(conv)

    if (!isMulti) {
      let peerId: string | null = null
      const db = await getAdminImDb(getAuthSub())
      if (db) {
        const row = await imDbGetConversation(db, cid)
        if (row) {
          const members = normalizeConversationMemberIds(row.members)
          peerId = (me ? members.find((m) => m !== me) : members[0]) ?? null
        }
      }
      if (!peerId) {
        const seen = new Set<string>()
        for (let i = messages.length - 1; i >= 0; i--) {
          const sid = messages[i]?.sender?.id?.trim()
          if (!sid || (me && sid === me) || seen.has(sid)) continue
          seen.add(sid)
          peerId = sid
          break
        }
      }
      if (!peerId) return []
      const profile = resolveChatUserProfile(peerId)
      const convName = conv?.name?.trim()
      const fallbackName = translateCwText('commonChatKit.chatProfiles.conversationFallbackName')
      const name =
        convName && convName !== fallbackName && !convName.includes('…')
          ? convName
          : profile.name
      return [
        {
          userId: peerId,
          name,
          ...(profile.avatar ? { avatar: profile.avatar } : {}),
        },
      ]
    }

    await options.ensureConversationMemberProfiles(cid, true)
    const out: ChatTransferMemberOption[] = []
    const memberMap = conversationMemberProfileCache.get(cid)
    if (memberMap) {
      for (const [id, profile] of memberMap) {
        const sid = String(id ?? '').trim()
        if (!sid || (me && sid === me)) continue
        out.push({
          userId: sid,
          name: profile.name,
          ...(profile.avatar ? { avatar: profile.avatar } : {}),
        })
      }
    }
    if (out.length === 0) {
      const seen = new Set<string>()
      for (let i = messages.length - 1; i >= 0; i--) {
        const sid = messages[i]?.sender?.id?.trim()
        if (!sid || (me && sid === me) || seen.has(sid)) continue
        seen.add(sid)
        const profile = resolveChatUserProfile(sid)
        out.push({
          userId: sid,
          name: profile.name,
          ...(profile.avatar ? { avatar: profile.avatar } : {}),
        })
      }
    }
    out.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    return out
  }, [conversationMemberProfileCache, resolveChatUserProfile])

  return {
    resolveForwardMentionLabel,
    resolveChatUserProfile,
    prepareTransferMemberCandidates,
  }
}