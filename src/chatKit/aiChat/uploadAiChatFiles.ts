import { resolveFileMimeType } from '@zengchaowu/shared/functions/file/resolveFileMimeType'
import { sanitizeOssObjectName } from '@zengchaowu/shared/functions/oss/sanitizeOssObjectName'
import {
  inferAiChatAttachmentKind,
  type AiChatAttachment,
} from '@zengchaowu/shared/functions/ai/normalizeAiChatAttachments'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import { asSharedBlob } from '@zengchaowu/shared/functions/browser/browserSharedBridges'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { uploadOssFileFromBrowser } from '../lib/ossClientUpload'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 commonChatKit 文案，translateCwText 才能取到
import '../../i18n/domains/commonChatKit'

/** 与后端 TTS 等同桶；对象路径不依赖 sessionId，首条消息也可上传 */
export const AI_CHAT_UPLOAD_BUCKET = 'ai-chat'

export function buildAiChatAttachmentOssObjectPath(
  userId: string,
  fileName: string,
): string {
  const uid = userId.trim() || 'anonymous'
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
  return `uploads/${uid}/${id}/${sanitizeOssObjectName(fileName || 'file')}`
}

export async function uploadAiChatAttachmentFile(
  file: File,
): Promise<AiChatAttachment> {
  const mime = resolveFileMimeType(file)
  const kind = inferAiChatAttachmentKind(mime)
  if (!kind) {
    throw new Error(translateCwText('commonChatKit.upload.unsupportedAttachment'))
  }
  const userId = getAuthSub() || 'anonymous'
  const fallbackName = kind === 'video' ? 'video' : 'image'
  const path = buildAiChatAttachmentOssObjectPath(
    userId,
    file.name || fallbackName,
  )
  const up = await uploadOssFileFromBrowser(asSharedBlob(file), {
    bucket: AI_CHAT_UPLOAD_BUCKET,
    path,
    contentType: mime,
  })
  const url = up.publicUrl
  if (!url) throw new Error(translateCwText('commonChatKit.upload.missingResourceUrl'))
  return {
    url,
    name: file.name || fallbackName,
    mimeType: mime,
    size: file.size,
    kind,
  }
}

export async function uploadAiChatAttachmentFiles(
  files: File[],
): Promise<AiChatAttachment[]> {
  const media = files.filter((f) =>
    Boolean(inferAiChatAttachmentKind(resolveFileMimeType(f))),
  )
  if (media.length === 0) return []
  const out: AiChatAttachment[] = []
  for (const file of media) {
    out.push(await uploadAiChatAttachmentFile(file))
  }
  return out
}

export function buildAiChatVoiceOssObjectPath(
  userId: string,
  fileName: string,
): string {
  const uid = userId.trim() || 'anonymous'
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
  return `uploads/${uid}/voice/${id}/${sanitizeOssObjectName(fileName || 'speech.wav')}`
}

/** 按实际编码格式给文件后缀；安卓 MediaPlayer 依赖后缀/嗅探选解码器，扩展名错会导致无法播放 */
function voiceFileNameForMime(mimeType: string): string {
  if (mimeType === 'audio/aac') return 'speech.aac'
  if (mimeType === 'audio/mp4') return 'speech.m4a'
  if (mimeType === 'audio/mpeg') return 'speech.mp3'
  if (mimeType === 'audio/webm') return 'speech.webm'
  if (mimeType === 'audio/ogg') return 'speech.ogg'
  return 'speech.wav'
}

/** 上传用户语音到 ai-chat 桶；与图/视频附件校验分离。 */
export async function uploadAiChatVoiceFile(
  blob: Blob,
  opts?: { durationMs: number; fileName?: string },
): Promise<AiChatVoice> {
  const durationMs = opts?.durationMs
  if (
    typeof durationMs !== 'number' ||
    !Number.isFinite(durationMs) ||
    durationMs < 1
  ) {
    throw new Error(translateCwText('commonChatKit.upload.invalidVoiceDuration'))
  }
  const mimeType =
    (blob.type && blob.type.startsWith('audio/') ? blob.type : 'audio/wav') ||
    'audio/wav'
  const userId = getAuthSub() || 'anonymous'
  const fileName = opts?.fileName || voiceFileNameForMime(mimeType)
  const path = buildAiChatVoiceOssObjectPath(userId, fileName)
  const up = await uploadOssFileFromBrowser(asSharedBlob(blob), {
    bucket: AI_CHAT_UPLOAD_BUCKET,
    path,
    contentType: mimeType,
  })
  const url = up.publicUrl
  if (!url) throw new Error(translateCwText('commonChatKit.upload.missingResourceUrl'))
  return {
    url,
    durationMs: Math.floor(durationMs),
    mimeType,
    size: blob.size,
  }
}