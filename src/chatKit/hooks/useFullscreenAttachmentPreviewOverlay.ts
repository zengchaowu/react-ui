import { useRef } from 'react'
import type {
  CwAttachmentGalleryImagePreviewConfig,
  CwAttachmentGalleryItem,
} from '../../components/CwAttachmentGallery'
import {
  createFullscreenAttachmentPreviewDialogConfig,
  useFullscreenAttachmentPreviewOverlay as useFullscreenAttachmentPreviewOverlayBase,
} from '../../components/CwAttachmentPreview/hooks/useFullscreenAttachmentPreviewOverlay'
import type { AttachmentPreviewContextMenuEvent } from '../../components/CwAttachmentPreview/types'

export type { AttachmentPreviewContextMenuEvent }
export { createFullscreenAttachmentPreviewDialogConfig }

export interface FullscreenAttachmentPreviewOverlayProps {
  visible?: boolean
  items?: readonly unknown[]
  initialIndex?: number
  galleryKey?: string | number
  showIndex?: boolean
  closeable?: boolean
  closeOnClickOverlay?: boolean
  imagePreviewConfig?: CwAttachmentGalleryImagePreviewConfig
  onContextMenu?: (payload: AttachmentPreviewContextMenuEvent) => void
}

/** 等价 Vue `emit`（`close` / `update:visible` / `change`） */
export interface FullscreenAttachmentPreviewOverlayHandlers {
  onClose?: () => void
  onVisibleChange?: (value: boolean) => void
  onChange?: (index: number) => void
}

export interface UseFullscreenAttachmentPreviewOverlayOptions {
  activeSlideScale?: { current: number }
}

/**
 * 全屏附件预览 overlay 状态：实现已由 `CwAttachmentPreview` 提供，
 * 此处只把 Vue 的 `(props, emit, options?)` 调用形态适配到 React 侧签名。
 */
export function useFullscreenAttachmentPreviewOverlay(
  props: FullscreenAttachmentPreviewOverlayProps,
  handlers: FullscreenAttachmentPreviewOverlayHandlers,
  options?: UseFullscreenAttachmentPreviewOverlayOptions,
) {
  const fallbackScaleRef = useRef<{ current: number }>({ current: 1 })
  const activeSlideScale = options?.activeSlideScale ?? fallbackScaleRef.current

  return useFullscreenAttachmentPreviewOverlayBase(
    {
      ...props,
      items: props.items as unknown as CwAttachmentGalleryItem[] | undefined,
    },
    handlers,
    { activeSlideScale },
  )
}