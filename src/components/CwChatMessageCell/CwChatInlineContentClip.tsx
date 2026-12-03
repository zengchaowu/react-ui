import type { KeyboardEvent, MouseEvent } from 'react'
import {
  IM_RICH_FILE_ATTR,
  IM_RICH_FILE_PATH_ATTR,
  IM_RICH_LABEL_ATTR,
} from '@zengchaowu/shared/functions/im/imRichContentHtml'
import CwFileIcon from '../CwFileIcon/CwFileIcon'
import CwIcon from '../CwIcon/CwIcon'
import CwImageFit from '../CwImageFit/CwImageFit'
import CwTooltip from '../CwTooltip/CwTooltip'
import CwTruncateText from '../CwTruncateText/CwTruncateText'
import {
  READONLY_BUBBLE_FILE_CHIP_INNER_CLASS,
  READONLY_BUBBLE_INLINE_IMAGE_CHIP_CLASS,
  IMAGE_CLIP_BOUNDS_MAX_HEIGHT,
  IMAGE_CLIP_BOUNDS_MIN_HEIGHT,
  IMAGE_CLIP_BOUNDS_MAX_WIDTH,
  INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS,
  INLINE_CHIP_LEADING_WRAP_CLASS,
} from './chipStyles'
import {
  basenameFromFilePath,
  FILE_CHIP_CW_FILE_ICON_SIZE,
  FILE_CHIP_PATH_TOOLTIP_SHOW_DELAY,
} from './chatInlineContentClip'
import { useCommonChatCellText } from '../../i18n/domains/commonChatCell'

const FILE_CHIP_LABEL_MAX_WIDTH = '11.25rem'

export interface CwChatInlineContentClipProps {
  kind: 'file' | 'image'
  /** 文件路径或图片 URL */
  value: string
  /** 文件夹引用：前导图标用文件夹图 */
  isDirectory?: boolean
  /** 前导字体图标 class（如项目图标），优先于文件 / 文件夹图标 */
  icon?: string
  /** 原图像素宽（wire HTML `width`） */
  intrinsicWidth?: number
  /** 原图像素高（wire HTML `height`） */
  intrinsicHeight?: number
  /** 等价 Vue `@preview` */
  onPreview?: (url: string) => void
}

export function CwChatInlineContentClip({
  kind,
  value,
  isDirectory = false,
  icon,
  intrinsicWidth,
  intrinsicHeight,
  onPreview,
}: CwChatInlineContentClipProps) {
  const t = useCommonChatCellText()
  const fileFullPath = value.trim()
  const fileName = basenameFromFilePath(fileFullPath)

  /** wire attrs 与 `.cw-file-ref` 同节点，便于划选 `rangeCoversNodeContents` 判定完整 chip */
  const readonlyFileChipWireAttrs: Record<string, string> = {
    [IM_RICH_FILE_ATTR]: '',
    [IM_RICH_FILE_PATH_ATTR]: fileFullPath,
    [IM_RICH_LABEL_ATTR]: fileName,
    ...(isDirectory ? { 'data-file-dir': '' } : {}),
    ...(icon ? { 'data-cw-ref-icon': icon } : {}),
  }

  const imageAttachKey = (() => {
    const url = fileFullPath
    if (!url) return ''
    let h = 0
    for (let i = 0; i < url.length; i++) {
      h = (Math.imul(31, h) + url.charCodeAt(i)) | 0
    }
    return `msg_img_${Math.abs(h).toString(36)}`
  })()

  function onImagePreviewClick(e: MouseEvent | KeyboardEvent) {
    e.preventDefault()
    e.stopPropagation()
    const url = fileFullPath
    if (url) onPreview?.(url)
  }

  if (kind === 'image' && fileFullPath) {
    return (
      <span
        className={READONLY_BUBBLE_INLINE_IMAGE_CHIP_CLASS}
        data-cw-inline-image-wrap=""
        data-preview-src={fileFullPath}
        data-image-name={fileName}
        data-natural-width={
          intrinsicWidth && intrinsicWidth > 0 ? intrinsicWidth : undefined
        }
        data-natural-height={
          intrinsicHeight && intrinsicHeight > 0 ? intrinsicHeight : undefined
        }
        data-attach-key={imageAttachKey}
        tabIndex={0}
        role="img"
        aria-label={t('commonChatCell.inlineClip.previewImage', { name: fileName })}
        onClick={onImagePreviewClick}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onImagePreviewClick(event)
        }}
      >
        <CwImageFit
          src={value}
          alt={fileName}
          readonly
          intrinsicWidth={intrinsicWidth}
          intrinsicHeight={intrinsicHeight}
          boundsMaxWidth={IMAGE_CLIP_BOUNDS_MAX_WIDTH}
          boundsMaxHeight={IMAGE_CLIP_BOUNDS_MAX_HEIGHT}
          boundsMinHeight={IMAGE_CLIP_BOUNDS_MIN_HEIGHT}
          appearance="inline-chip"
        />
      </span>
    )
  }

  if (!fileFullPath) return null

  return (
    <CwTooltip
      content={fileFullPath}
      placement="top"
      showDelay={FILE_CHIP_PATH_TOOLTIP_SHOW_DELAY}
      appearance="inline"
      className={INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS}
      triggerSlot={
        <span
          className={[READONLY_BUBBLE_FILE_CHIP_INNER_CLASS, 'mx-0.5 align-middle']
            .filter(Boolean)
            .join(' ')}
          {...readonlyFileChipWireAttrs}
        >
          <span className={INLINE_CHIP_LEADING_WRAP_CLASS}>
            {icon ? (
              <CwIcon
                name={icon}
                prefix="icon"
                size={0.875}
                className="shrink-0 text-[var(--text-color-secondary)]"
              />
            ) : (
              <CwFileIcon
                path={value}
                isDirectory={isDirectory}
                size={FILE_CHIP_CW_FILE_ICON_SIZE}
              />
            )}
          </span>
          <CwTruncateText
            text={fileName}
            placement="middle"
            tag="span"
            appearance="chip"
            maxWidth={FILE_CHIP_LABEL_MAX_WIDTH}
            title={fileName.trim() || undefined}
            /** 外层已有完整路径 tooltip，避免文件名截断 tooltip 叠成两层 */
            showTooltip={false}
          />
        </span>
      }
    />
  )
}

export default CwChatInlineContentClip
