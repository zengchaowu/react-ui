import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type {
  ImMessage,
  RegisterMediaOutboundResult,
} from '@zengchaowu/shared/functions/chat/api/im'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { uploadOssFileFromBrowser } from '../../lib/ossClientUpload'
import { tryUploadVideoThumbnailToOss } from '@zengchaowu/shared/functions/chat/utils/uploadVideoThumbnailForImMedia'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { IM_MESSAGE_VIEW_PAGE_DEFAULT } from '@zengchaowu/shared/functions/im/imMessageViewPagination'
import {
  getAdminImDb,
  imDbDeleteMediaBlob,
  imDbGetByClientMessageId,
  imDbPatchOutboundAndSyncConversationLast,
  imDbUpsertMessages,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { imToChatMessage } from '@zengchaowu/shared/functions/im/imMessageToChatMessage'
import { inferMediaType } from '@zengchaowu/shared/functions/file/inferMediaType'
import {
  computeMediaOssUploadProgressPercent,
  IM_MEDIA_UPLOAD_MAX_ATTEMPTS,
  resolveMediaOssUploadRetryDelayMs,
  shouldAttachVideoThumbnailOnMediaUpload,
} from '@zengchaowu/shared/functions/im/imMediaOssUpload'
import { getImMessageExtraRecord } from '@zengchaowu/shared/functions/im/imMessageExtraRecord'
import { mediaUploadDelay } from '@zengchaowu/shared/functions/im/imOutboundMediaHelpers'
import { buildMediaUploadFailurePatch } from '@zengchaowu/shared/functions/im/buildMediaUploadFailurePatch'
import { mergeFinalizedMediaMessageWithLocalExtras } from '@zengchaowu/shared/functions/im/mergeFinalizedMediaMessageWithLocalExtras'
import {
  findImMessageIndexByClientMessageId,
  isSameTrimmedConversationId,
} from '@zengchaowu/shared/functions/im/imMessageLookup'
import { resolveUploadFileMimeType } from '@zengchaowu/shared/functions/chat/lib/chatViewMediaOutboundLocalMeta'

/**
 * 媒体出站「上传与进度事件」阶段：OSS 上传（含视频封面）、进度回传、失败重试与落库。
 * 对应 Vue `chatViewMediaOutboundOssUpload`。
 */
export type ChatViewMediaUploadReg = Pick<
  RegisterMediaOutboundResult,
  'attachmentId' | 'upload'
>

export interface CreateChatViewMediaOssUploadRunnerOptions {
  imApi: Pick<
    ReturnType<typeof useImApi>,
    'completeMediaUpload' | 'failMediaUpload' | 'getMessages'
  >
  /** 更新消息列表（对应 Vue `messages.value = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getActiveConversationId: () => string | null
  setMediaUploadProgress: (clientMessageId: string, value: number | null) => void
  setMediaAwaitingServerOss: (clientMessageId: string, value: boolean) => void
  revokeLocalMediaPreview: (clientMessageId: string) => void
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string,
  ) => Promise<ChatMessage[]>
}

export function createChatViewMediaOssUploadRunner(
  options: CreateChatViewMediaOssUploadRunnerOptions,
) {
  const {
    imApi,
    setMessages,
    getActiveConversationId,
    setMediaUploadProgress,
    setMediaAwaitingServerOss,
    revokeLocalMediaPreview,
    patchActiveConversationMessageByClientId,
    refreshConversationsFromDexie,
    imRowsToChatMessagesWithProfiles,
  } = options

  async function mediaUploadOssCompleteLoop(
    reg: ChatViewMediaUploadReg,
    file: File,
    cid: string,
    uid: string,
    clientMessageId: string,
  ): Promise<'ok' | 'upload_failed'> {
    const attachmentId = reg.attachmentId
    let lastErr: Error | null = null
    for (let attempt = 0; attempt < IM_MEDIA_UPLOAD_MAX_ATTEMPTS; attempt++) {
      try {
        setMediaUploadProgress(clientMessageId, 0)
        setMediaAwaitingServerOss(clientMessageId, false)
        let thumbnailPublicUrl: string | undefined
        if (shouldAttachVideoThumbnailOnMediaUpload(inferMediaType(file))) {
          thumbnailPublicUrl = await tryUploadVideoThumbnailToOss(
            file as unknown as import('@zengchaowu/shared/references/browser').File,
            uploadOssFileFromBrowser as unknown as Parameters<
              typeof tryUploadVideoThumbnailToOss
            >[1],
            reg.upload.bucket,
            reg.upload.path,
          )
        }
        const { publicUrl: uploadPublicUrl } = await uploadOssFileFromBrowser(
          file as unknown as import('@zengchaowu/shared/references/blob').Blob,
          {
            bucket: reg.upload.bucket,
            path: reg.upload.path,
            contentType: resolveUploadFileMimeType(file),
            onProgress: (loaded, total) => {
              setMediaUploadProgress(
                clientMessageId,
                computeMediaOssUploadProgressPercent(loaded, total),
              )
            },
          },
        )

        setMediaUploadProgress(clientMessageId, 100)
        const finalized = await imApi.completeMediaUpload({
          attachmentId: reg.attachmentId,
          publicUrl: uploadPublicUrl,
          ...(thumbnailPublicUrl ? { thumbnailUrl: thumbnailPublicUrl } : {}),
        })
        setMediaUploadProgress(clientMessageId, null)
        const dbOk = await getAdminImDb(uid)
        if (dbOk) {
          await imDbDeleteMediaBlob(dbOk, clientMessageId)
          revokeLocalMediaPreview(clientMessageId)
          const prevRow = await imDbGetByClientMessageId(dbOk, cid, clientMessageId)
          const prevEx = prevRow?.extra_data as Record<string, unknown> | undefined
          const stored = mergeFinalizedMediaMessageWithLocalExtras({
            finalized: finalized as unknown as ImApiMessage,
            previousExtra: prevEx,
          }) as ImMessage
          await imDbUpsertMessages(dbOk, [stored])
          await patchActiveConversationMessageByClientId(cid, clientMessageId)
        } else if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
          const mapped = imToChatMessage(finalized as unknown as ImApiMessage, uid)
          setMessages((prev) => {
            const j = findImMessageIndexByClientMessageId(prev, clientMessageId)
            if (j < 0) return prev
            const next = prev.slice()
            next[j] = mapped
            return next
          })
        }
        return 'ok'
      } catch (e) {
        setMediaAwaitingServerOss(clientMessageId, false)
        lastErr = e instanceof Error ? e : new Error(String(e))
        await mediaUploadDelay(resolveMediaOssUploadRetryDelayMs(attempt))
      }
    }

    setMediaAwaitingServerOss(clientMessageId, false)
    setMediaUploadProgress(clientMessageId, null)
    try {
      await imApi.failMediaUpload({
        attachmentId,
        error: apiErrorMessageFrom(lastErr),
      })
    } catch {
      /* ignore */
    }
    const dbFail = await getAdminImDb(uid)
    if (dbFail) {
      const row = await imDbGetByClientMessageId(dbFail, cid, clientMessageId)
      const base = getImMessageExtraRecord(row)
      await imDbPatchOutboundAndSyncConversationLast(
        dbFail,
        cid,
        clientMessageId,
        buildMediaUploadFailurePatch({
          baseExtra: base,
          originalFileName: file.name || 'upload',
          errorMessage: apiErrorMessageFrom(lastErr),
        }),
      )
      if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
        await patchActiveConversationMessageByClientId(cid, clientMessageId)
      }
      await refreshConversationsFromDexie?.()
    } else if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
      const page = await imApi.getMessages(cid, {
        limit: IM_MESSAGE_VIEW_PAGE_DEFAULT,
        order: 'desc',
      })
      const next = await imRowsToChatMessagesWithProfiles(page.items, uid)
      setMessages(() => next)
    }
    return 'upload_failed'
  }

  return { mediaUploadOssCompleteLoop }
}