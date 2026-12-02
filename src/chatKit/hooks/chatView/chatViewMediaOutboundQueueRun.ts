import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import type { MediaPipelineQueueItem } from '@zengchaowu/shared/functions/im/imMediaPipelineQueueItem'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbApplyIncomingMessage,
  imDbDeletePendingByClientMessageId,
  imDbGetByClientMessageId,
  imDbGetMediaBlob,
  imDbPatchMessageByClientMessageId,
  imDbUpsertMessages,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { imToChatMessage } from '@zengchaowu/shared/functions/im/imMessageToChatMessage'
import { buildMediaPipelineDimensionExtra } from '@zengchaowu/shared/functions/im/imMediaPipelineDimensionExtra'
import { buildMediaPipelineQueueItemPlanFromMessage } from '@zengchaowu/shared/functions/im/imPendingMediaFlushPlan'
import { buildMediaRegisterOutboundApiExtras } from '@zengchaowu/shared/functions/im/imMediaPipelineQueueItem'
import {
  buildMediaPipelineQueueItemFromPlan,
  mergeMediaPipelinePixelMeta,
} from '@zengchaowu/shared/functions/im/imMediaPipelinePixelMeta'
import { buildMediaOutboundRegisterMergedMessage } from '@zengchaowu/shared/functions/im/buildMediaOutboundRegisterMergedMessage'
import {
  buildStandaloneMediaRetryDexiePatch,
  classifyStandaloneMediaRetryEligibility,
  shouldSkipMediaRegisterForExistingRow,
} from '@zengchaowu/shared/functions/im/imStandaloneMediaOutbound'
import {
  findImMessageIndexByClientMessageId,
  isSameTrimmedConversationId,
} from '@zengchaowu/shared/functions/im/imMessageLookup'
import { getImMessageExtraRecord } from '@zengchaowu/shared/functions/im/imMessageExtraRecord'
import {
  blobRecordToUploadFile,
  bootstrapLocalMediaDraft,
} from '@zengchaowu/shared/functions/chat/lib/chatViewMediaOutboundLocalDraft'
import {
  prepareMediaFileForUpload,
  readMediaLocalMetaForUpload,
  resolveUploadFileMimeType,
} from '@zengchaowu/shared/functions/chat/lib/chatViewMediaOutboundLocalMeta'
import type { ChatViewMediaUploadReg } from './chatViewMediaOutboundOssUpload'

/**
 * 媒体出站「队列调度与重试」阶段：并发队列（inflight 去重）、注册 + 上传串联、
 * 本地 pending 续传、失败重试。对应 Vue `chatViewMediaOutboundQueueRun`。
 */
export interface CreateChatViewMediaQueueRunOptions {
  imApi: Pick<ReturnType<typeof useImApi>, 'registerMediaOutbound'>
  getActiveConversationId: () => string | null
  /** 更新消息列表（对应 Vue `messages.value[i] = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  setActiveStandaloneMediaClientMessageId?: (clientMessageId: string | null) => void
  mediaPipelineInflight: Set<string>
  mediaUploadOssCompleteLoop: (
    reg: ChatViewMediaUploadReg,
    file: File,
    cid: string,
    uid: string,
    clientMessageId: string,
  ) => Promise<'ok' | 'upload_failed'>
}

export function createChatViewMediaQueueRun(options: CreateChatViewMediaQueueRunOptions) {
  const {
    imApi,
    getActiveConversationId,
    setMessages,
    patchActiveConversationMessageByClientId,
    setActiveStandaloneMediaClientMessageId,
    mediaPipelineInflight,
    mediaUploadOssCompleteLoop,
  } = options

  async function withActiveStandaloneMedia<T>(
    clientMessageId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    setActiveStandaloneMediaClientMessageId?.(clientMessageId)
    try {
      return await fn()
    } finally {
      setActiveStandaloneMediaClientMessageId?.(null)
    }
  }

  async function runMediaPipelineRegisterAndUpload(
    cid: string,
    uid: string,
    item: MediaPipelineQueueItem,
  ): Promise<'ok' | 'upload_failed' | 'skipped'> {
    const { clientMessageId, messageType, clientSentAt, mediaPixelSize, videoPosterDataUrl, voiceDurationMs } =
      item
    const uploadFile = item.file as File
    const dimensionExtra = buildMediaPipelineDimensionExtra({
      messageType,
      mediaPixelSize,
      videoPosterDataUrl,
      voiceDurationMs,
    })

    const dbProbe = await getAdminImDb(uid)
    if (dbProbe) {
      const existingRow = await imDbGetByClientMessageId(dbProbe, cid, clientMessageId)
      if (shouldSkipMediaRegisterForExistingRow(existingRow as unknown as ImApiMessage)) {
        return 'skipped'
      }
    }

    const reg = await imApi.registerMediaOutbound({
      conversationId: cid,
      messageType,
      fileName: uploadFile.name || 'upload',
      mimeType: resolveUploadFileMimeType(uploadFile),
      sizeBytes: uploadFile.size,
      clientMessageId,
      clientSentAt,
      ...buildMediaRegisterOutboundApiExtras({ messageType, mediaPixelSize, voiceDurationMs }),
    })

    const merged = buildMediaOutboundRegisterMergedMessage({
      registered: reg.message as unknown as ImApiMessage,
      dimensionExtra,
      attachmentId: reg.attachmentId,
      bucket: reg.upload.bucket,
      path: reg.upload.path,
      originalFileName: uploadFile.name || 'upload',
    }) as ImMessage

    const db = await getAdminImDb(uid)
    if (db) {
      await imDbDeletePendingByClientMessageId(db, cid, clientMessageId)
      await imDbUpsertMessages(db, [merged])
      await imDbApplyIncomingMessage(db, merged, {
        activeConversationId: getActiveConversationId(),
        myUserId: uid,
      })
      if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
        await patchActiveConversationMessageByClientId(cid, clientMessageId)
      }
    } else if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
      const mapped = imToChatMessage(merged as unknown as ImApiMessage, uid)
      setMessages((prev) => {
        const idx = findImMessageIndexByClientMessageId(prev, clientMessageId)
        if (idx < 0) return prev
        const next = prev.slice()
        next[idx] = mapped
        return next
      })
    }

    return mediaUploadOssCompleteLoop(reg, uploadFile, cid, uid, clientMessageId)
  }

  async function runMediaPipelineFromPendingRegister(
    cid: string,
    uid: string,
    item: MediaPipelineQueueItem,
  ): Promise<'ok' | 'upload_failed' | 'skipped'> {
    if (mediaPipelineInflight.has(item.clientMessageId)) return 'skipped'
    mediaPipelineInflight.add(item.clientMessageId)
    try {
      const draft = await bootstrapLocalMediaDraft(cid, uid, item)
      const dbIns = await getAdminImDb(uid)
      if (draft && dbIns) {
        await imDbApplyIncomingMessage(dbIns, draft, {
          activeConversationId: getActiveConversationId(),
          myUserId: uid,
        })
        if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
          await patchActiveConversationMessageByClientId(cid, item.clientMessageId)
        }
      }
      return await runMediaPipelineRegisterAndUpload(cid, uid, item)
    } finally {
      mediaPipelineInflight.delete(item.clientMessageId)
    }
  }

  async function retryFailedStandaloneMedia(
    conversationId: string,
    clientMessageId: string,
  ): Promise<'ok' | 'upload_failed' | 'no_blob' | 'blob_not_persisted' | 'not_retryable' | 'skipped'> {
    const cid = conversationId.trim()
    const cmid = clientMessageId.trim()
    if (!cid || !cmid) return 'not_retryable'
    const uid = getAuthSub()
    if (!uid) return 'not_retryable'
    const db = await getAdminImDb(uid)
    if (!db) return 'not_retryable'

    const row = await imDbGetByClientMessageId(db, cid, cmid)
    if (!row) return 'not_retryable'
    const eligibility = classifyStandaloneMediaRetryEligibility(row as unknown as ImApiMessage)
    if (!eligibility.ok) return eligibility.reason

    const ex = getImMessageExtraRecord(row)
    const blobRec = await imDbGetMediaBlob(db, cmid)
    const uploadFile = blobRecordToUploadFile(blobRec, {
      isFile: (value) => value instanceof File,
      createFile: (blob, name, mimeType) =>
        new File([blob as unknown as BlobPart], name, { type: mimeType }),
    })
    if (!uploadFile) return 'no_blob'

    const itemPlan = buildMediaPipelineQueueItemPlanFromMessage(
      row as unknown as ImApiMessage,
      new Date().toISOString(),
    )
    if (!itemPlan) return 'not_retryable'

    const { readImagePixels, readVideoMeta } = await readMediaLocalMetaForUpload(
      uploadFile,
      itemPlan.messageType,
      itemPlan,
    )
    const meta = mergeMediaPipelinePixelMeta({
      plan: itemPlan,
      readImagePixels,
      readVideoMeta,
    })

    const clientSentAt = itemPlan.clientSentAt

    await imDbPatchMessageByClientMessageId(
      db,
      cid,
      cmid,
      buildStandaloneMediaRetryDexiePatch(ex, clientSentAt),
    )
    if (isSameTrimmedConversationId(cid, getActiveConversationId(), (a, b) => a === b)) {
      await patchActiveConversationMessageByClientId(cid, cmid)
    }

    if (mediaPipelineInflight.has(cmid)) return 'skipped'

    const fileForUpload = await prepareMediaFileForUpload(uploadFile, itemPlan.messageType)

    return withActiveStandaloneMedia(cmid, () =>
      runMediaPipelineFromPendingRegister(
        cid,
        uid,
        buildMediaPipelineQueueItemFromPlan(itemPlan, meta, fileForUpload),
      ),
    )
  }

  return {
    withActiveStandaloneMedia,
    runMediaPipelineRegisterAndUpload,
    runMediaPipelineFromPendingRegister,
    retryFailedStandaloneMedia,
  }
}