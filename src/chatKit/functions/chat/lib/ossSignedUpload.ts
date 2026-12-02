import {
  createOssSignedUploadApi,
  type OssSignedUploadApi,
} from '@zengchaowu/shared/functions/oss/createOssSignedUploadApi'
import {
  putRawSignedUploadWithProgress as putRawSignedUploadCore,
  putSupabaseSignedUploadWithProgress as putSupabaseSignedUploadCore,
  type PutSupabaseSignedUploadOptions,
} from '@zengchaowu/shared/functions/api/putSignedUploadWithProgress'
import { asSharedBlob, browserFetch } from '@zengchaowu/shared/functions/browser/browserSharedBridges'
import type {
  OssCosStsCredentialPayload,
  OssCosStsCredentialRequest,
  OssSignedUploadUrlPayload,
  OssSignedUploadUrlRequest,
} from '@zengchaowu/shared/types/oss-signed-upload'
import { readOssSignedUploadRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/ossSignedUploadRuntimeConfig'

/** OSS 签名直传（对应 vue `chatKit/functions/chat/lib/ossSignedUpload`） */
export type {
  OssCosStsCredentialPayload,
  OssCosStsCredentialRequest,
  OssSignedUploadUrlPayload,
  OssSignedUploadUrlRequest,
} from '@zengchaowu/shared/types/oss-signed-upload'

export type { PutSupabaseSignedUploadOptions }

let ossSignedUploadApi: OssSignedUploadApi | null = null

function requireOssSignedUploadApi(): OssSignedUploadApi {
  if (ossSignedUploadApi) return ossSignedUploadApi
  const config = readOssSignedUploadRuntimeConfig()
  const {
    buildApiUrl,
    waitForPendingTokenRefresh,
    createAuthRequestInit,
    fetchWithAuthRecovery,
    parseErrorAndThrow,
    doFetch,
  } = config
  if (
    !buildApiUrl ||
    !waitForPendingTokenRefresh ||
    !createAuthRequestInit ||
    !fetchWithAuthRecovery ||
    !parseErrorAndThrow ||
    !doFetch
  ) {
    throw new Error(
      'ossSignedUpload 未配置：请在 app 入口调用 configureOssSignedUploadRuntime',
    )
  }
  ossSignedUploadApi = createOssSignedUploadApi({
    buildApiUrl,
    fetch: browserFetch,
    waitForPendingTokenRefresh,
    createAuthRequestInit,
    fetchWithAuthRecovery,
    parseErrorAndThrow,
    doFetch,
    reportApiFailure: config.reportApiFailure,
  })
  return ossSignedUploadApi
}

export function tryRequestCosStsCredential(
  body: OssCosStsCredentialRequest,
): Promise<OssCosStsCredentialPayload | null> {
  return requireOssSignedUploadApi().tryRequestCosStsCredential(body)
}

export function requestOssSignedUploadUrl(
  body: OssSignedUploadUrlRequest,
): Promise<OssSignedUploadUrlPayload> {
  return requireOssSignedUploadApi().requestOssSignedUploadUrl(body)
}

export function putSupabaseSignedUploadWithProgress(
  signedUrl: string,
  file: File,
  options: PutSupabaseSignedUploadOptions = {},
): Promise<void> {
  return putSupabaseSignedUploadCore(signedUrl, asSharedBlob(file), options, {
    XMLHttpRequest: XMLHttpRequest as unknown as import('@zengchaowu/shared/references/xhr').XMLHttpRequestConstructor,
    FormData,
    TextEncoder,
  })
}

export function putRawSignedUploadWithProgress(
  signedUrl: string,
  file: File,
  contentType: string,
  onUploadProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  return putRawSignedUploadCore(
    signedUrl,
    asSharedBlob(file),
    contentType,
    onUploadProgress,
    {
      XMLHttpRequest: XMLHttpRequest as unknown as import('@zengchaowu/shared/references/xhr').XMLHttpRequestConstructor,
    },
  )
}