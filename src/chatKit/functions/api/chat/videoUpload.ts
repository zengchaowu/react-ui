import { buildTimestampedOssObjectPath } from '@zengchaowu/shared/functions/oss/buildTimestampedOssObjectPath'
import { resolveFileMimeType } from '@zengchaowu/shared/functions/file/resolveFileMimeType'
import {
  putRawSignedUploadWithProgress,
  putSupabaseSignedUploadWithProgress,
  requestOssSignedUploadUrl,
} from '../../chat/lib/ossSignedUpload'

/** 短视频上传：先取签名 URL，再按 putHints 选择表单 / 原始 PUT 直传 */
export async function uploadVideoToOss(
  file: File,
  onUploadProgress?: (loaded: number, total: number) => void,
): Promise<{ publicUrl: string; path: string }> {
  const path = buildTimestampedOssObjectPath('chat/short-video', file.name, 'mp4')
  const signed = await requestOssSignedUploadUrl({ bucket: 'public', path, upsert: true })
  const hints = signed.putHints
  if (hints?.doNotUseFormData) {
    await putRawSignedUploadWithProgress(
      signed.signedUrl,
      file,
      resolveFileMimeType(file),
      onUploadProgress,
    )
  } else {
    await putSupabaseSignedUploadWithProgress(signed.signedUrl, file, {
      upsert: true,
      onUploadProgress,
    })
  }
  return { publicUrl: signed.publicUrl, path: signed.path }
}