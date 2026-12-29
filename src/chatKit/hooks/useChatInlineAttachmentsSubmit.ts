import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import {
  contentHasPendingInlineImages,
  sanitizeImRichContentHtml,
} from '@zengchaowu/shared/functions/im/imRichContentHtml'
import { uploadPendingImagesInImRichHtml } from '../functions/chat/lib/uploadPendingImagesInImRichHtml'
import type { ImMessage } from '@zengchaowu/shared/types/im-api'
import { getUseMock } from '@zengchaowu/shared/functions/browser/getUseMock'
import { asSharedBlob } from '@zengchaowu/shared/functions/browser/browserSharedBridges'
import { showMessage } from '../../utils/appMessage'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'
import { resolveFileMimeType } from '@zengchaowu/shared/functions/file/resolveFileMimeType'
import { newImClientMessageId } from '@zengchaowu/shared/functions/im/imClientMessageId'
import { mergeValidatedReplyToExtra } from '@zengchaowu/shared/functions/im/imReplyExtra'
import {
  buildInlineAttachmentOssObjectPath,
  buildInlineAttachmentUploadExtraData,
  buildLocalPreviewUrlForUploadingFile,
  buildPendingRichHtmlInlineUploadExtraData,
  buildPlaceholderInlineAttachmentMeta,
  type ChatInlineAttachmentMeta,
} from '@zengchaowu/shared/functions/im/imInlineAttachmentOutbound'
import type { Blob as SharedBlob } from '@zengchaowu/shared/references/blob'
import type { OssBrowserUploadResult } from '@zengchaowu/shared/types/oss-signed-upload'
import {
  prepareChatImageFileForUpload,
  prepareChatImageFilesForUpload,
} from '@zengchaowu/shared/functions/chat/utils/prepareChatImageFileForUpload'

export type { ChatInlineAttachmentMeta }

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error ?? new Error('读取文件失败'))
    r.readAsDataURL(file)
  })
}

export interface UseChatInlineAttachmentsSubmitOptions {
  getActiveId: () => string | null
  /** OSS 浏览器直传（`chatKit/lib/ossClientUpload`，依赖签名接口与壳分叉） */
  uploadOssFile: (
    file: SharedBlob,
    opts: { bucket: string; path: string; contentType: string },
  ) => Promise<OssBrowserUploadResult>
  onSendMessage: (
    partial: Partial<ChatMessage> & { extra_data?: Record<string, unknown> },
    imType?: ImMessage['type'],
    options?: { deferDispatch?: boolean; clientMessageId?: string },
  ) => Promise<string | null>
  onPatchInlineUploadingMessage?: (
    clientMessageId: string,
    payload: {
      content: string
      attachments: ChatInlineAttachmentMeta[]
      uploading: boolean
      uploadedCount: number
      totalCount: number
    },
  ) => Promise<void>
  onPatchMessageContent?: (
    clientMessageId: string,
    payload: { content: string },
  ) => Promise<void>
  onDispatchPendingMessage?: (
    clientMessageId: string,
    payload: {
      content: string
      attachments: ChatInlineAttachmentMeta[]
    },
  ) => Promise<void>
  onDispatchMessageContent?: (
    clientMessageId: string,
    payload: { content: string },
  ) => Promise<void>
}

export interface UseChatInlineAttachmentsSubmitResult {
  handleMessageInputSubmit: (payload: {
    html: string
    files: File[]
    /** 引用回复目标消息 id（选择卡片点选时用），写入 extra_data.reply_to */
    replyToMessageId?: string
  }) => Promise<void>
}

/**
 * 处理聊天发送（对应 vue `useChatInlineAttachmentsSubmit`）：
 * - `files`：Composer「添加附件」→ extra_data.attachments
 * - `html`：IM 富文本 HTML；发送前上传 `data:` 内联图并替换为 https
 */
export function useChatInlineAttachmentsSubmit(
  options: UseChatInlineAttachmentsSubmitOptions,
): UseChatInlineAttachmentsSubmitResult {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  async function uploadChatInlineAttachment(
    file: File,
    conversationId: string,
  ): Promise<ChatInlineAttachmentMeta> {
    const bucket = 'im-uploads'
    const path = buildInlineAttachmentOssObjectPath(conversationId, file.name || 'file')

    const up = await optionsRef.current.uploadOssFile(asSharedBlob(file), {
      bucket,
      path,
      contentType: resolveFileMimeType(file),
    })
    const url = up.publicUrl
    if (!url) throw new Error('上传成功但未返回资源地址')
    return buildPlaceholderInlineAttachmentMeta(file, url)
  }

  async function resolveHtmlForSend(rawHtml: string): Promise<string> {
    const cid = optionsRef.current.getActiveId()
    if (!cid) throw new Error('no conversation')
    let html = sanitizeImRichContentHtml(rawHtml)
    if (!contentHasPendingInlineImages(html)) return html
    html = await uploadPendingImagesInImRichHtml(html, async (file) => {
      let prepared = file
      prepared = (await prepareChatImageFileForUpload(
        prepared as unknown as import('@zengchaowu/shared/references/browser').File,
      )) as unknown as File
      if (getUseMock()) {
        return fileToDataUrl(prepared)
      }
      const meta = await uploadChatInlineAttachment(prepared, cid)
      return meta.url
    })
    return sanitizeImRichContentHtml(html)
  }

  async function handleRichHtmlSubmit(rawHtml: string, replyToMessageId?: string) {
    const cid = optionsRef.current.getActiveId()
    if (!cid) {
      showMessage(t('commonChatKit.chatView.selectConversationFirst'), 'warning')
      return
    }
    const trimmed = rawHtml.trim()
    if (!trimmed) return

    const hasPending = contentHasPendingInlineImages(trimmed)
    try {
      if (hasPending) {
        const clientMessageId = newImClientMessageId()
        await optionsRef.current.onSendMessage(
          {
            type: 'text',
            content: sanitizeImRichContentHtml(trimmed),
            extra_data: buildPendingRichHtmlInlineUploadExtraData(),
          },
          'text',
          { deferDispatch: true, clientMessageId },
        )
        const finalHtml = await resolveHtmlForSend(trimmed)
        await optionsRef.current.onPatchMessageContent?.(clientMessageId, { content: finalHtml })
        await optionsRef.current.onDispatchMessageContent?.(clientMessageId, {
          content: finalHtml,
        })
        return
      }
      const html = await resolveHtmlForSend(trimmed)
      await optionsRef.current.onSendMessage(
        {
          type: 'text',
          content: html,
          extra_data: mergeValidatedReplyToExtra(undefined, replyToMessageId ?? null),
        },
        'text',
      )
    } catch (e) {
      console.warn('[ChatView] rich html send failed', e)
    }
  }

  const handleMessageInputSubmit = useCallback(
    async (payload: { html: string; files: File[]; replyToMessageId?: string }) => {
      const html = payload.html.trim()
      const rawFiles = payload.files
      const cid = optionsRef.current.getActiveId()

      if (rawFiles.length > 0) {
        if (!cid) {
          showMessage(t('commonChatKit.chatView.selectConversationFirst'), 'warning')
          return
        }
        if (!html) {
          showMessage(t('commonChatKit.chatView.attachmentCaptionRequired'), 'warning')
          return
        }
        try {
          const files = (await prepareChatImageFilesForUpload(
            rawFiles as unknown as import('@zengchaowu/shared/references/browser').File[],
          )) as unknown as File[]
          const clientMessageId = newImClientMessageId()
          const placeholderAttachments: ChatInlineAttachmentMeta[] = files.map((f) =>
            buildPlaceholderInlineAttachmentMeta(
              f,
              buildLocalPreviewUrlForUploadingFile(
                f.name || 'file',
                typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
                  ? () => URL.createObjectURL(f)
                  : undefined,
              ),
            ),
          )
          await optionsRef.current.onSendMessage(
            {
              type: 'text',
              content: sanitizeImRichContentHtml(html),
              extra_data: buildInlineAttachmentUploadExtraData({
                attachments: placeholderAttachments,
                uploading: true,
                uploadedCount: 0,
                totalCount: files.length,
              }),
            },
            'text',
            { deferDispatch: true, clientMessageId },
          )
          const attachments: ChatInlineAttachmentMeta[] = [...placeholderAttachments]
          let uploadedCount = 0
          const useMock = getUseMock()
          for (let i = 0; i < files.length; i++) {
            const f = files[i]!
            attachments[i] = useMock
              ? buildPlaceholderInlineAttachmentMeta(f, await fileToDataUrl(f))
              : await uploadChatInlineAttachment(f, cid)
            uploadedCount += 1
            await optionsRef.current.onPatchInlineUploadingMessage?.(clientMessageId, {
              content: html,
              attachments,
              uploading: true,
              uploadedCount,
              totalCount: files.length,
            })
          }
          await optionsRef.current.onPatchInlineUploadingMessage?.(clientMessageId, {
            content: html,
            attachments,
            uploading: false,
            uploadedCount: files.length,
            totalCount: files.length,
          })
          await optionsRef.current.onDispatchPendingMessage?.(clientMessageId, {
            content: html,
            attachments,
          })
        } catch (e) {
          console.warn('[ChatView] inline attachment upload failed', e)
        }
        return
      }

      if (html) {
        await handleRichHtmlSubmit(html, payload.replyToMessageId)
      }
    },
    [],
  )

  return { handleMessageInputSubmit }
}