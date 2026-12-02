import type { ReactNode } from 'react'
import type { ShowDynamicDialogReturn } from '../../components/CwDynamicDialog/showDynamicDialog'
import {
  openChatOverlayDialog,
  type OpenChatOverlayDialogOptions,
} from './openChatOverlayDialog'

export type OpenChatOverlayStackDialogOptions = Omit<OpenChatOverlayDialogOptions, 'render'> & {
  /**
   * 弹窗内 Stack 页面（根节点通常为 ChatOverlayStackShell 或包含它的 View）。
   * close 用于 Dialog 栈顶关闭整窗；子层返回由页面内 stack 自行处理。
   */
  render: (api: { close: () => void }) => ReactNode
}

/**
 * 宽屏居中 Dialog / 窄屏全屏 + 内层 CwStackShell 的标准入口。
 * 搭配 `ChatOverlayStackShell` 与 `chatOverlayFlowDialogLeadingNav` 使用。
 */
export function openChatOverlayStackDialog(
  options: OpenChatOverlayStackDialogOptions,
): ShowDynamicDialogReturn {
  let handle: ShowDynamicDialogReturn | null = null
  const close = () => handle?.close()

  handle = openChatOverlayDialog({
    isBelowMd: options.isBelowMd,
    size: options.size,
    chrome: options.chrome,
    wrapHost: options.wrapHost,
    config: options.config,
    render: () => options.render({ close }),
  })

  return handle
}