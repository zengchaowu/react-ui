import { uploadUserAvatarBlob } from '@zengchaowu/shared/functions/user/uploadUserAvatarBlob'
import { getImStorageBucket } from '@zengchaowu/shared/functions/im/imStorageBucketRuntime'
import { asSharedBlob } from '@zengchaowu/shared/functions/browser/browserSharedBridges'
import { uploadOssFileFromBrowser } from '../lib/ossClientUpload'

/** 裁剪后的头像 Blob → OSS `users/avatars/`，返回公网 URL */
export async function uploadChatUserAvatar(
  userId: string,
  blob: Blob,
): Promise<string> {
  return uploadUserAvatarBlob(
    {
      userId,
      blob: asSharedBlob(blob),
      bucket: getImStorageBucket(),
      cacheControl: '3600',
    },
    {
      upload: (file, options) =>
        uploadOssFileFromBrowser(asSharedBlob(file as unknown as Blob), options),
    },
  )
}