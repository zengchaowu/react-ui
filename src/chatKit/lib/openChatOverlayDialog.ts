import type { ReactNode } from 'react'
import type { ShowDynamicDialogReturn } from '../../components/CwDynamicDialog/showDynamicDialog'
import type { CwDynamicDialogConfig } from '../../components/CwDynamicDialog/types'
import { openResponsiveOverlayDialog } from '../../lib/openResponsiveOverlayDialog'
import {
  buildChatOverlayDialogContentClass,
  type ChatOverlayDialogChrome,
  type ChatOverlayDialogSizePreset,
} from '@zengchaowu/ui-shared/constants/chat/chatOverlayDialog'

export type OpenChatOverlayDialogOptions = {
  isBelowMd: boolean
  size: ChatOverlayDialogSizePreset
  chrome?: ChatOverlayDialogChrome
  /** 默认 true：用 host 容器包住内容，保证 Stack flex 高度 */
  wrapHost?: boolean
  render: () => ReactNode
  config?: {
    fullscreen?: Partial<CwDynamicDialogConfig>
    modal?: Partial<CwDynamicDialogConfig>
  }
}

/** 窄屏全屏 / 宽屏居中 overlay Dialog（fade、无框架关闭钮） */
export function openChatOverlayDialog(
  options: OpenChatOverlayDialogOptions,
): ShowDynamicDialogReturn {
  const contentClass = buildChatOverlayDialogContentClass(
    options.size,
    options.chrome ?? 'none',
  )

  return openResponsiveOverlayDialog({
    isBelowMd: options.isBelowMd,
    contentClass,
    wrapHost: options.wrapHost,
    render: options.render,
    config: options.config,
    modalDefaults: { showCloseButton: false },
  })
}