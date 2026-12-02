import type { CosConstructor } from '@zengchaowu/shared/references/cos-js-sdk-v5'
import { createOssBrowserUploadClient } from '@zengchaowu/shared/functions/oss/createOssBrowserUploadClient'
import { readOssSignedUploadRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/ossSignedUploadRuntimeConfig'

export type {
  OssBrowserUploadProgress,
  OssBrowserUploadOptions,
  OssBrowserUploadResult,
} from '@zengchaowu/shared/types/oss-signed-upload'

import {
  putRawSignedUploadWithProgress,
  putSupabaseSignedUploadWithProgress,
  requestOssSignedUploadUrl,
  tryRequestCosStsCredential,
} from '../functions/chat/lib/ossSignedUpload'

type UploadOssFileFromBrowser = ReturnType<typeof createOssBrowserUploadClient>

let client: UploadOssFileFromBrowser | null = null

/** 惰性装配：首次调用时读取 configureOssSignedUploadRuntime 注入的依赖 */
export const uploadOssFileFromBrowser: UploadOssFileFromBrowser = (file, options) => {
  if (!client) {
    const { cosConstructor } = readOssSignedUploadRuntimeConfig()
    if (!cosConstructor) {
      throw new Error(
        'ossClientUpload 未配置 cosConstructor：请在 app 入口调用 configureOssSignedUploadRuntime 注入 COS 构造器',
      )
    }
    client = createOssBrowserUploadClient({
      tryRequestCosStsCredential,
      requestOssSignedUploadUrl,
      putRawSignedUploadWithProgress: (signedUrl, f, contentType, onUploadProgress) =>
        putRawSignedUploadWithProgress(
          signedUrl,
          f as unknown as File,
          contentType,
          onUploadProgress,
        ),
      putSupabaseSignedUploadWithProgress: (signedUrl, f, o) =>
        putSupabaseSignedUploadWithProgress(signedUrl, f as unknown as File, o),
      COS: cosConstructor as unknown as CosConstructor,
    })
  }
  return client(file, options)
}