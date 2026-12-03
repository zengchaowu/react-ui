import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { showApiError, showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import { showHud } from '../../../components/CwHud'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { getAdminImDb, imDbApplyIncomingMessage } from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import {
  buildForwardSnapshotFromChatMessage,
  buildMergedForwardBundleSnapshot,
  orderForwardableMessages,
  type BuildForwardSnapshotOptions,
  type ForwardOutboundSnapshot,
  type ImMentionLabelResolver,
} from '@zengchaowu/shared/functions/im/imForwardSnapshot'
import {
  prefetchMentionAllowedUserIdsByConversation,
  type ConversationMemberProfileCache,
} from '@zengchaowu/shared/functions/im/imMentionAllowedUserIds'
import { newImClientMessageIdFromBrowser } from '@zengchaowu/shared/functions/im/newImClientMessageIdFromBrowser'
import {
  buildForwardOutboundDispatchPlan,
  normalizeForwardTargetConversationIds,
} from '@zengchaowu/shared/functions/im/imForwardOutboundDispatch'

export type ForwardBatchMode = 'merge' | 'separate'

export interface UseChatMessageForwardOptions {
  getConversations: () => ChatConversation[]
  getCurrentConversationId: () => string | null
  /** 源会话 @ 昵称解析（引用预览等展示化） */
  resolveMentionLabel?: ImMentionLabelResolver
  memberProfileCache: ConversationMemberProfileCache
  getConversationMemberIds: (conversationId: string) => Promise<string[]>
  dispatchOutboundSend: (
    conversationId: string,
    clientMessageId: string,
    content: string,
    clientSentAt: string,
    myUserId: string,
    sendRetryCount: number,
    messageType?: string,
    extraDataFallback?: Record<string, unknown>,
  ) => Promise<void>
  refreshConversationMessages: (conversationId: string | null) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
}

export interface UseChatMessageForwardResult {
  openForwardMessageDialog: (m: ChatMessage) => void
  openForwardMessagesDialog: (
    messages: readonly ChatMessage[],
    mode: ForwardBatchMode,
    orderedIds?: readonly string[],
  ) => void
}

/** 站点注入：未登录引导（原 promptPhoneLogin）；选人弹层复用 `openChatForwardPickerDialog` */
export interface CreateUseChatMessageForwardDeps {
  openForwardPicker: (options: {
    conversations: ChatConversation[]
    excludeConversationId?: string | null
    onConfirm: (conversationIds: string[]) => void
  }) => void
  onRequireLogin?: () => void | Promise<unknown>
}

function newClientMessageId(): string {
  return newImClientMessageIdFromBrowser()
}

type AdminImDexie = NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>

async function persistForwardDraft(
  db: AdminImDexie,
  draft: ImMessage,
  options: UseChatMessageForwardOptions,
): Promise<void> {
  await imDbApplyIncomingMessage(db, draft, {
    activeConversationId: options.getCurrentConversationId(),
    myUserId: draft.sender_id,
  })
  await options.refreshConversationMessages(draft.conversation_id)
}

async function sendForwardSnapshotToConversation(
  conversationId: string,
  snapshot: ForwardOutboundSnapshot,
  uid: string,
  options: UseChatMessageForwardOptions,
  db: AdminImDexie | null,
  allowedUserIds: ReadonlySet<string>,
): Promise<void> {
  const plan = buildForwardOutboundDispatchPlan({
    conversationId,
    senderId: uid,
    snapshot,
    allowedUserIds,
    memberProfileCache: options.memberProfileCache,
    resolveMentionLabel: options.resolveMentionLabel,
    newClientMessageId: newClientMessageId,
  })

  if (db) {
    await persistForwardDraft(db, plan.draft as ImMessage, options)
  }

  await options.dispatchOutboundSend(
    conversationId,
    plan.clientMessageId,
    plan.content,
    plan.clientQueuedAt,
    uid,
    0,
    plan.type,
    plan.extraData,
  )
}

/** 消息转发（单条 / 批量合并 / 批量逐条），对应 vue `createUseChatMessageForward`。 */
export function createUseChatMessageForward(deps: CreateUseChatMessageForwardDeps) {
  function openForwardPickerDialog(
    options: UseChatMessageForwardOptions,
    onConfirm: (conversationIds: string[]) => void,
  ) {
    deps.openForwardPicker({
      conversations: options.getConversations(),
      excludeConversationId: options.getCurrentConversationId(),
      onConfirm,
    })
  }

  return function useChatMessageForward(
    options: UseChatMessageForwardOptions,
  ): UseChatMessageForwardResult {
    const t = useCommonChatKitText()
    const optionsRef = useRef(options)
    optionsRef.current = options

    const forwardSnapshotOptions = (): BuildForwardSnapshotOptions | undefined =>
      optionsRef.current.resolveMentionLabel
        ? { resolveMentionLabel: optionsRef.current.resolveMentionLabel }
        : undefined

    const forwardSnapshotToConversations = useCallback(
      async (
        conversationIds: string[],
        snapshot: ForwardOutboundSnapshot,
      ): Promise<boolean> => {
        const current = optionsRef.current
        const uid = getAuthSub()
        if (!uid) {
          void deps.onRequireLogin?.()
          return false
        }
        const targets = normalizeForwardTargetConversationIds(conversationIds)
        if (targets.length === 0) return false

        const hud = showHud()
        const db = await getAdminImDb(uid)
        const allowedByConversation = await prefetchMentionAllowedUserIdsByConversation(targets, {
          conversations: current.getConversations(),
          memberProfileCache: current.memberProfileCache,
          getConversationMemberIds: current.getConversationMemberIds,
          myUserId: uid,
        })
        let ok = 0
        try {
          for (const cid of targets) {
            try {
              await sendForwardSnapshotToConversation(
                cid,
                snapshot,
                uid,
                current,
                db,
                allowedByConversation.get(cid) ?? new Set(),
              )
              ok += 1
            } catch (e) {
              showApiError(e)
            }
          }
          if (ok > 0) {
            await current.refreshConversationsFromDexie?.()
            return true
          }
        } finally {
          hud.close()
        }
        return false
      },
      [],
    )

    const forwardSeparateToConversations = useCallback(
      async (conversationIds: string[], messages: readonly ChatMessage[]): Promise<boolean> => {
        const current = optionsRef.current
        const uid = getAuthSub()
        if (!uid) {
          void deps.onRequireLogin?.()
          return false
        }
        const targets = normalizeForwardTargetConversationIds(conversationIds)
        const ordered = orderForwardableMessages(messages)
        if (targets.length === 0 || ordered.length === 0) return false

        const hud = showHud()
        const db = await getAdminImDb(uid)
        const allowedByConversation = await prefetchMentionAllowedUserIdsByConversation(targets, {
          conversations: current.getConversations(),
          memberProfileCache: current.memberProfileCache,
          getConversationMemberIds: current.getConversationMemberIds,
          myUserId: uid,
        })
        let okConv = 0
        try {
          for (const cid of targets) {
            let sentAny = false
            try {
              for (const m of ordered) {
                const snap = buildForwardSnapshotFromChatMessage(m, forwardSnapshotOptions())
                if (!snap) continue
                await sendForwardSnapshotToConversation(
                  cid,
                  snap,
                  uid,
                  current,
                  db,
                  allowedByConversation.get(cid) ?? new Set(),
                )
                sentAny = true
              }
              if (sentAny) okConv += 1
            } catch (e) {
              showApiError(e)
            }
          }
          if (okConv > 0) {
            await current.refreshConversationsFromDexie?.()
            return true
          }
        } finally {
          hud.close()
        }
        return false
      },
      [],
    )

    const openForwardMessageDialog = useCallback((m: ChatMessage) => {
      const snapshot = buildForwardSnapshotFromChatMessage(m, forwardSnapshotOptions())
      if (!snapshot) {
        showMessage(t('commonChatKit.forward.unavailable'), 'warning')
        return
      }
      openForwardPickerDialog(optionsRef.current, (ids) => {
        void (async () => {
          const ok = await forwardSnapshotToConversations(ids, snapshot)
          if (ok) showMessage(t('commonChatKit.forward.sent'), 'success')
        })()
      })
    }, [forwardSnapshotToConversations])

    const openForwardMessagesDialog = useCallback(
      (messages: readonly ChatMessage[], mode: ForwardBatchMode, orderedIds?: readonly string[]) => {
        const ordered = orderForwardableMessages(messages, orderedIds)
        if (ordered.length === 0) {
          showMessage(t('commonChatKit.forward.noneForwardable'), 'warning')
          return
        }
        if (ordered.length < messages.length) {
          showMessage(
            t('commonChatKit.forward.skipped', {
              count: messages.length - ordered.length,
            }),
            'info',
          )
        }

        openForwardPickerDialog(optionsRef.current, (ids) => {
          void (async () => {
            if (mode === 'merge') {
              const snapshot = buildMergedForwardBundleSnapshot(
                messages,
                orderedIds,
                forwardSnapshotOptions(),
              )
              if (!snapshot) {
                showMessage(t('commonChatKit.forward.mergeUnavailable'), 'warning')
                return
              }
              const ok = await forwardSnapshotToConversations(ids, snapshot)
              if (ok) {
                showMessage(
                  ordered.length === 1
                    ? t('commonChatKit.forward.merged')
                    : t('commonChatKit.forward.mergedCount', { count: ordered.length }),
                  'success',
                )
              }
              return
            }
            const ok = await forwardSeparateToConversations(ids, ordered)
            if (ok) {
              showMessage(
                ordered.length === 1
                  ? t('commonChatKit.forward.forwarded')
                  : t('commonChatKit.forward.forwardedCount', { count: ordered.length }),
                'success',
              )
            }
          })()
        })
      },
      [forwardSeparateToConversations, forwardSnapshotToConversations],
    )

    return { openForwardMessageDialog, openForwardMessagesDialog }
  }
}