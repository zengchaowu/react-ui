import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type {
  CwChatStickerPickPayload,
  CwChatToolbarActionPayload,
} from '../../../components/CwChatToolbar'
import type { ImMessage } from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbApplyIncomingMessage,
  imDbGetByClientMessageId,
  imDbPatchMessageByClientMessageId,
  imDbUpsertMessages,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import { upsertImMessageInList } from '@zengchaowu/shared/functions/im/imMessageList'
import { imConversationIdsEqual } from '@zengchaowu/shared/functions/im/imConversationId'
import { useChatInlineAttachmentsSubmit } from '../useChatInlineAttachmentsSubmit'
import { uploadOssFileFromBrowser } from '../../lib/ossClientUpload'
import { buildQueuedOutboundDraftImMessage } from '@zengchaowu/shared/functions/im/buildQueuedOutboundDraftImMessage'
import { resolveOutboundDispatchTimeFallback } from '@zengchaowu/shared/functions/im/resolveOutboundDispatchTimeFallback'
import { newImClientMessageIdFromBrowser } from '@zengchaowu/shared/functions/im/newImClientMessageIdFromBrowser'
import {
  asImMessageExtraRecord,
  buildStickerOutboundExtra,
  mergeImOutboundExtra,
  mergeInlineAttachmentPatchExtra,
  stripInlineUploadProgressExtra,
} from '@zengchaowu/shared/functions/im/imComposerOutboundExtra'
import { validateComposerOutboundSendInput } from '@zengchaowu/shared/functions/im/validateComposerOutboundSend'

export type PendingOutboundQueueItem = {
  conversationId: string
  clientMessageId: string
  content: string
  clientSentAt: string
  myUserId: string
  sendRetryCount: number
  messageType: ImMessage['type']
  extraData?: Record<string, unknown>
}

export interface UseChatViewMessageComposerSubmitOptions {
  getActiveId: () => string | null
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  pinChatMessagesToBottom?: () => void
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  enqueueOrDispatchOutbound: (item: PendingOutboundQueueItem) => Promise<void>
  /** 发送时合并进 extra_data（如 reply_to） */
  getOutboundExtraData?: () => Record<string, unknown> | undefined
  /** 文本消息成功入队发送后 */
  onTextOutboundQueued?: () => void
  /** 工具栏「聊天记录」：打开会话内历史浏览 */
  onOpenConversationHistory?: () => void
  sendToolbarPickedAsStandaloneMedia: (toolKey: string, files: File[]) => Promise<void>
  /** 未登录时触发登录引导；缺省为轻提示 */
  requireLogin?: () => void
}

export interface UseChatViewMessageComposerSubmitResult {
  handleMessageInputSubmit: (payload: { html: string; files: File[] }) => Promise<void>
  handleMessageInputToolbarAction: (payload: CwChatToolbarActionPayload) => void
  onComposerToolbarFilesPicked: (toolKey: string, files: File[]) => void
  handleStickerPick: (payload: CwChatStickerPickPayload) => Promise<void>
}

/** Composer 发送编排（对应 vue `useChatViewMessageComposerSubmit`）。 */
export function useChatViewMessageComposerSubmit(
  options: UseChatViewMessageComposerSubmitOptions,
): UseChatViewMessageComposerSubmitResult {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 发送后立即写入列表，避免等 Dexie 全量 refresh 才出现消息（真机键盘收起时易先上挤再贴底） */
  async function upsertOptimisticOutboundMessage(draft: ImMessage, uid: string) {
    const cid = draft.conversation_id
    if (!imConversationIdsEqual(optionsRef.current.getActiveId(), cid)) return
    const mapped = (await optionsRef.current.imRowsToChatMessagesWithProfiles([draft], uid))[0]
    if (!mapped) return
    optionsRef.current.setMessages((prev) => upsertImMessageInList(prev, mapped))
  }

  async function onSendMessage(
    partial: Partial<ChatMessage> & { extra_data?: Record<string, unknown> },
    imType: ImMessage['type'] = 'text',
    optionsArg?: { deferDispatch?: boolean; clientMessageId?: string },
  ): Promise<string | null> {
    const current = optionsRef.current
    const raw = partial.content ?? ''
    const cid = current.getActiveId()
    const mergedExtra = mergeImOutboundExtra(
      partial.extra_data as Record<string, unknown> | undefined,
      current.getOutboundExtraData?.(),
    )
    const validation = validateComposerOutboundSendInput({
      conversationId: cid,
      rawContent: raw,
      messageType: imType as ImApiMessage['type'],
      extraData: mergedExtra,
    })
    if (!validation.ok) {
      if (validation.reason === 'inline_requires_text') {
        showMessage(t('commonChatKit.chatView.attachmentCaptionRequired'), 'warning')
      }
      return null
    }
    const uid = getAuthSub()
    if (!uid) {
      void (current.requireLogin ??
        (() => showMessage(t('commonChatKit.chatView.loginRequired'), 'error')))()
      return null
    }
    const clientQueuedAt = new Date().toISOString()
    const clientMessageId =
      optionsArg?.clientMessageId?.trim() || newImClientMessageIdFromBrowser()

    const draft = buildQueuedOutboundDraftImMessage({
      conversationId: cid!,
      senderId: uid,
      clientMessageId,
      content: validation.contentForSend,
      type: imType as ImApiMessage['type'],
      clientQueuedAt,
      extraData: mergedExtra,
    }) as ImMessage

    const db = await getAdminImDb(uid)
    if (db) {
      await imDbUpsertMessages(db, [draft])
      await imDbApplyIncomingMessage(db, draft, {
        activeConversationId: current.getActiveId(),
        myUserId: uid,
      })
      await upsertOptimisticOutboundMessage(draft, uid)
      current.pinChatMessagesToBottom?.()
      current.scheduleScrollMessagesToBottom(true)
      void current.refreshConversationsFromDexie?.()
    } else {
      await upsertOptimisticOutboundMessage(draft, uid)
      current.pinChatMessagesToBottom?.()
      current.scheduleScrollMessagesToBottom(true)
    }

    if (!optionsArg?.deferDispatch) {
      void current.enqueueOrDispatchOutbound({
        conversationId: cid!,
        clientMessageId,
        content: validation.contentForSend,
        clientSentAt: clientQueuedAt,
        myUserId: uid,
        sendRetryCount: 0,
        messageType: imType,
        extraData: mergedExtra,
      })
    }
    if (imType === 'text' && !optionsArg?.deferDispatch) {
      current.onTextOutboundQueued?.()
    }
    return clientMessageId
  }

  const { handleMessageInputSubmit } = useChatInlineAttachmentsSubmit({
    getActiveId: () => optionsRef.current.getActiveId(),
    uploadOssFile: uploadOssFileFromBrowser,
    onSendMessage,
    async onPatchInlineUploadingMessage(clientMessageId, payload) {
      const current = optionsRef.current
      const c = current.getActiveId()?.trim()
      if (!c) return
      const uid = getAuthSub()
      if (!uid) return
      const db = await getAdminImDb(uid)
      const nextContent = payload.content.trim()
      const prevEx = db
        ? asImMessageExtraRecord((await imDbGetByClientMessageId(db, c, clientMessageId))?.extra_data)
        : {}
      const nextExtra = mergeInlineAttachmentPatchExtra(prevEx, payload)
      if (db) {
        await imDbPatchMessageByClientMessageId(db, c, clientMessageId, {
          content: nextContent,
          extra_data: nextExtra,
        })
        if (c === current.getActiveId()) {
          await current.patchActiveConversationMessageByClientId(c, clientMessageId)
        }
      } else {
        current.setMessages((prev) => {
          const idx = prev.findIndex((m) => m.clientMessageId === clientMessageId)
          if (idx < 0) return prev
          const row = prev[idx]!
          const next = [...prev]
          next[idx] = {
            ...row,
            content: nextContent,
            inlineAttachments: payload.attachments.map((a) => ({
              url: a.url,
              name: a.name,
              mimeType: a.mimeType,
            })),
            inlineAttachmentCount: payload.attachments.length,
            inlineUploading: payload.uploading,
            inlineUploadUploadedCount: payload.uploadedCount,
            inlineUploadTotalCount: payload.totalCount,
          }
          return next
        })
      }
      current.pinChatMessagesToBottom?.()
      current.scheduleScrollMessagesToBottom(true)
    },
    async onDispatchPendingMessage(clientMessageId, payload) {
      const current = optionsRef.current
      const c = current.getActiveId()?.trim()
      if (!c) return
      const uid = getAuthSub()
      if (!uid) return
      const db = await getAdminImDb(uid)
      let clientSentAt = new Date().toISOString()
      let dispatchExtra = mergeImOutboundExtra(
        {
          attachments: payload.attachments,
        },
        current.getOutboundExtraData?.(),
      )
      if (db) {
        const row = await imDbGetByClientMessageId(db, c, clientMessageId)
        clientSentAt = resolveOutboundDispatchTimeFallback(row)
        const rowExtra = stripInlineUploadProgressExtra(asImMessageExtraRecord(row?.extra_data))
        dispatchExtra = mergeImOutboundExtra(
          {
            ...rowExtra,
            attachments: payload.attachments,
          },
          current.getOutboundExtraData?.(),
        )
      }
      await current.enqueueOrDispatchOutbound({
        conversationId: c,
        clientMessageId,
        content: payload.content.trim(),
        clientSentAt,
        myUserId: uid,
        sendRetryCount: 0,
        messageType: 'text',
        extraData: dispatchExtra,
      })
      current.onTextOutboundQueued?.()
    },
    async onPatchMessageContent(clientMessageId, payload) {
      const current = optionsRef.current
      const c = current.getActiveId()?.trim()
      if (!c) return
      const uid = getAuthSub()
      if (!uid) return
      const db = await getAdminImDb(uid)
      const nextContent = payload.content
      if (db) {
        const row = await imDbGetByClientMessageId(db, c, clientMessageId)
        const prevEx = asImMessageExtraRecord(row?.extra_data)
        await imDbPatchMessageByClientMessageId(db, c, clientMessageId, {
          content: nextContent,
          extra_data: { ...prevEx, inline_uploading: true },
        })
        if (c === current.getActiveId()) {
          await current.patchActiveConversationMessageByClientId(c, clientMessageId)
        }
      } else {
        current.setMessages((prev) => {
          const idx = prev.findIndex((m) => m.clientMessageId === clientMessageId)
          if (idx < 0) return prev
          const row = prev[idx]!
          const next = [...prev]
          next[idx] = { ...row, content: nextContent, inlineUploading: true }
          return next
        })
      }
      current.pinChatMessagesToBottom?.()
      current.scheduleScrollMessagesToBottom(true)
    },
    async onDispatchMessageContent(clientMessageId, payload) {
      const current = optionsRef.current
      const c = current.getActiveId()?.trim()
      if (!c) return
      const uid = getAuthSub()
      if (!uid) return
      const db = await getAdminImDb(uid)
      let clientSentAt = new Date().toISOString()
      if (db) {
        const row = await imDbGetByClientMessageId(db, c, clientMessageId)
        clientSentAt = resolveOutboundDispatchTimeFallback(row)
        const prevEx = asImMessageExtraRecord(row?.extra_data)
        await imDbPatchMessageByClientMessageId(db, c, clientMessageId, {
          content: payload.content,
          extra_data: stripInlineUploadProgressExtra(prevEx),
        })
        if (c === current.getActiveId()) {
          await current.patchActiveConversationMessageByClientId(c, clientMessageId)
        }
      }
      let dispatchExtra = mergeImOutboundExtra(undefined, current.getOutboundExtraData?.())
      if (db) {
        const row = await imDbGetByClientMessageId(db, c, clientMessageId)
        dispatchExtra = mergeImOutboundExtra(
          stripInlineUploadProgressExtra(asImMessageExtraRecord(row?.extra_data)),
          current.getOutboundExtraData?.(),
        )
      }
      await current.enqueueOrDispatchOutbound({
        conversationId: c,
        clientMessageId,
        content: payload.content,
        clientSentAt,
        myUserId: uid,
        sendRetryCount: 0,
        messageType: 'text',
        extraData: dispatchExtra,
      })
      current.onTextOutboundQueued?.()
    },
  })

  const handleMessageInputToolbarAction = useCallback(
    (payload: CwChatToolbarActionPayload) => {
      if (payload.kind === 'file') return
      if (payload.key === 'records') {
        optionsRef.current.onOpenConversationHistory?.()
        return
      }
      const hint: Record<string, string> = {
        capture: t('commonChatKit.chatView.captureNotReady'),
      }
      const text = hint[payload.key]
      if (text) showMessage(text, 'info')
    },
    [],
  )

  const onComposerToolbarFilesPicked = useCallback((toolKey: string, files: File[]) => {
    void optionsRef.current.sendToolbarPickedAsStandaloneMedia(toolKey, files)
  }, [])

  const handleStickerPick = useCallback(async (payload: CwChatStickerPickPayload) => {
    const url = payload.url?.trim()
    if (!url) return
    const merged = mergeImOutboundExtra(
      buildStickerOutboundExtra({
        packId: String(payload.packId),
        stickerId: String(payload.stickerId),
        url,
        name: payload.name,
        width: payload.width,
        height: payload.height,
      }),
      optionsRef.current.getOutboundExtraData?.(),
    )
    await onSendMessage(
      {
        content: url,
        extra_data: merged,
      },
      'sticker',
    )
    optionsRef.current.onTextOutboundQueued?.()
  }, [])

  return {
    handleMessageInputSubmit,
    handleMessageInputToolbarAction,
    onComposerToolbarFilesPicked,
    handleStickerPick,
  }
}