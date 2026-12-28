/**
 * 输入框内的内联图片 clip（待上传预览 / 已上传图片）。
 *
 * 点击打开大图预览，右上角关闭删除该 atom；删除只改文档模型，
 * blob 地址由宿主在 `onImageRemove` 里释放。
 */
import type { KeyboardEvent, MouseEvent } from 'react'
import type { DocNodeViewProps } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import CwCornerClosableWrap from '../../CwCornerClosableWrap/CwCornerClosableWrap'
import CwImageFit from '../../CwImageFit/CwImageFit'
import {
  IMAGE_CHIP_INNER_CLASS,
  IMAGE_CHIP_WRAP_CLASS,
  IMAGE_CLIP_BOUNDS_MAX_HEIGHT,
  IMAGE_CLIP_BOUNDS_MAX_WIDTH,
  IMAGE_CLIP_BOUNDS_MIN_HEIGHT,
} from '../chips/chipStyles'
import { useSharedChatText } from '../../../i18n/domains/sharedChat'
import { useCwImComposerAtomContext } from './context'

export function CwImImageClipAtom({ node, path, atomStart }: DocNodeViewProps) {
  const t = useSharedChatText()
  const ctx = useCwImComposerAtomContext()

  const previewSrc = String(node.attrs?.previewSrc ?? '').trim()
  const name = String(node.attrs?.name ?? '')
  const naturalWidth = Number(node.attrs?.naturalWidth) || 0
  const naturalHeight = Number(node.attrs?.naturalHeight) || 0

  function removeAtom() {
    if (ctx) {
      const start = atomStart ?? 0
      ctx.controller.execute({
        type: 'deleteRange',
        selection: {
          anchor: { path: [...path], offset: start },
          head: { path: [...path], offset: start + 1 },
        },
      })
      if (previewSrc) ctx.onImageRemove(previewSrc)
      return
    }
    if (!previewSrc) return
    try {
      URL.revokeObjectURL(previewSrc)
    } catch {
      /* ignore */
    }
  }

  function onPreviewClick(event: MouseEvent | KeyboardEvent) {
    event.preventDefault()
    event.stopPropagation()
    if (previewSrc) ctx?.onImagePreview(previewSrc)
  }

  return (
    <span
      className={IMAGE_CHIP_WRAP_CLASS}
      data-cw-inline-image-wrap=""
      data-preview-src={previewSrc || undefined}
      data-natural-width={naturalWidth || undefined}
      data-natural-height={naturalHeight || undefined}
      data-image-name={name || undefined}
    >
      <CwCornerClosableWrap
        texts={{ closeLabel: ctx?.removeAriaLabel || t('sharedChat.messageInput.imageClipDeleteTitle') }}
        onClose={removeAtom}
      >
        <span
          className={IMAGE_CHIP_INNER_CLASS}
          contentEditable={false}
          role="img"
          tabIndex={0}
          aria-label={t('sharedChat.messageInput.imagePreviewAria', {
            name: name || t('sharedChat.messageInput.imageFallbackName'),
          })}
          onClick={onPreviewClick}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            onPreviewClick(event)
          }}
        >
          {previewSrc ? (
            <CwImageFit
              src={previewSrc}
              alt={name || t('sharedChat.messageInput.imageFallbackName')}
              readonly
              intrinsicWidth={naturalWidth}
              intrinsicHeight={naturalHeight}
              boundsMaxWidth={IMAGE_CLIP_BOUNDS_MAX_WIDTH}
              boundsMaxHeight={IMAGE_CLIP_BOUNDS_MAX_HEIGHT}
              boundsMinHeight={IMAGE_CLIP_BOUNDS_MIN_HEIGHT}
              appearance="inline-chip"
            />
          ) : null}
        </span>
      </CwCornerClosableWrap>
    </span>
  )
}

export default CwImImageClipAtom
