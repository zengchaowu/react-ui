import {
  contentHasPendingInlineImages,
  replacePendingInlineImageSrcInHtml,
  sanitizeImRichContentHtml,
} from '@zengchaowu/shared/functions/im/imRichContentHtml'

async function dataUrlToFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  const ext = blob.type.split('/')[1] || 'png'
  const base = name.trim() || 'image'
  const fileName = base.includes('.') ? base : `${base}.${ext}`
  return new File([blob], fileName, { type: blob.type || 'image/png' })
}

/** 发送前：将 HTML 内 `data:` 图片上传 OSS 并替换 src（对应 vue 同名模块） */
export async function uploadPendingImagesInImRichHtml(
  html: string,
  upload: (file: File) => Promise<string>,
): Promise<string> {
  const raw = html?.trim() ?? ''
  if (!raw || !contentHasPendingInlineImages(raw)) {
    return sanitizeImRichContentHtml(raw)
  }
  return replacePendingInlineImageSrcInHtml(raw, async (dataUrl, alt) => {
    const file = await dataUrlToFile(dataUrl, alt)
    return upload(file)
  })
}