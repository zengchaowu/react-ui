/**
 * 拖拽跟随图：直接复用 composer 里的文件 chip，拖拽时显示与投放后一致的半透明 chip。
 * 浏览器默认拿整行 / 整卡截图，视觉过重还会挡住投放区域。
 */
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  fileIconNameForPath,
  fileIconUrl,
  type FileIconMaps,
} from '@zengchaowu/shared/functions/file/fileIcon'
import CwFileIcon from '../../CwFileIcon/CwFileIcon'
import CwIcon from '../../CwIcon/CwIcon'
import { CwMessageInputInlineChip } from './CwMessageInputInlineChip'
import { FILE_CHIP_INNER_CLASS } from './chipStyles'
import { FILE_CHIP_CW_FILE_ICON_SIZE } from '../../CwChatMessageCell/chatInlineContentClip'
import { resolveDefaultPublicAssetBaseUrl } from '../../../utils/publicAssetBaseUrl'
import iconMaps from '../../../assets/fileIconMaps.json'

/** 已预热的图标节点：保持引用，避免解码缓存被回收 */
const warmedFileIcons = new Map<string, HTMLImageElement>()

export interface CwFileChipDragImageOptions {
  /** chip 文案（对象名称） */
  text: string
  /** 决定前导文件图标的路径 / 名称，缺省用 `text` */
  path?: string
  /** 目录（文件夹）用文件夹图标 */
  isDirectory?: boolean
  /** 字体图标 class，优先于文件图标 */
  icon?: string
  /** 多选拖拽时额外数量：chip 文本显示为 `名称 +N` */
  extraCount?: number
  /** 跟随图相对光标的偏移 */
  offsetX?: number
  offsetY?: number
}

/**
 * 预热跟随图的前导图标：首次拖拽时 `<img>` 才开始下载，浏览器会把 chip 快照成空白图标；
 * 拖拽源（卡片 / 树行）挂载时先把图标解码好，`dragstart` 里就能直接参与快照。
 */
export function prewarmCwFileChipDragImage(
  options: CwFileChipDragImageOptions,
): void {
  if (typeof document === 'undefined' || options.icon) return
  const path = options.path ?? options.text
  if (!path) return
  const iconName = fileIconNameForPath(
    iconMaps as FileIconMaps,
    path,
    options.isDirectory ?? false,
  )
  const url = fileIconUrl(iconName, resolveDefaultPublicAssetBaseUrl())
  if (warmedFileIcons.has(url)) return
  const img = new Image()
  img.src = url
  warmedFileIcons.set(url, img)
  if (typeof img.decode === 'function') {
    void img.decode().catch(() => undefined)
  }
}

/**
 * 把跟随图换成半透明文件 chip；必须在 `dragstart` 期间同步调用。
 * 节点挂到 `body` 后浏览器才能取快照，两帧后卸载。
 */
export function setCwFileChipDragImage(
  dt: DataTransfer | null | undefined,
  options: CwFileChipDragImageOptions,
): void {
  if (!dt || typeof document === 'undefined') return
  const text = String(options.text ?? '').trim()
  if (!text) return
  const extraCount = options.extraCount ?? 0
  const label = extraCount > 0 ? `${text} +${extraCount}` : text
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText =
    'position:fixed;top:-1000px;left:-1000px;pointer-events:none;opacity:0.85'
  document.body.appendChild(host)
  const root = createRoot(host)
  flushSync(() => {
    root.render(
      createElement(CwMessageInputInlineChip, {
        innerClass: FILE_CHIP_INNER_CLASS,
        text: label,
        showLeadingIcon: true,
        labelFilenameTruncate: true,
        /** 跟随图不需要 tooltip */
        labelTooltip: false,
        leadingSlot: options.icon
          ? createElement(CwIcon, {
              name: options.icon,
              prefix: 'icon',
              size: 0.875,
              className: 'shrink-0 text-[var(--text-color-secondary)]',
            })
          : createElement(CwFileIcon, {
              path: options.path ?? text,
              isDirectory: options.isDirectory ?? false,
              size: FILE_CHIP_CW_FILE_ICON_SIZE,
            }),
      }),
    )
  })
  const chip = host.firstElementChild
  if (chip instanceof HTMLElement) {
    dt.setDragImage(chip, options.offsetX ?? 12, options.offsetY ?? 16)
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.unmount()
      host.remove()
    })
  })
}