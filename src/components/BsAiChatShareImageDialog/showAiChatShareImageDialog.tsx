import { useMemo, useSyncExternalStore } from 'react'
import { CW_FULLSCREEN_PREVIEW_LEAVE_MS } from '@zengchaowu/ui-shared/constants/cwOverlayZIndex'
import {
  showDynamicDialog,
  type ShowDynamicDialogReturn,
} from '../CwDynamicDialog/showDynamicDialog'
import BsAiChatShareImageDialog from './BsAiChatShareImageDialog'
import type { ShowAiChatShareImageDialogOptions } from './types'

/**
 * `getSharing` 是命令式宿主传入的取值函数（对应 Vue 端的响应式 getter）。
 * React 侧提交后无法感知其内部状态变化，这里用轻量轮询把 loading 同步到弹层内容。
 */
const SHARING_POLL_INTERVAL_MS = 200

interface ShareImageHostProps {
  options: ShowAiChatShareImageDialogOptions
  close: () => void
}

function ShareImageHost({ options, close }: ShareImageHostProps) {
  const { getSharing } = options

  const subscribe = useMemo(
    () => (onChange: () => void) => {
      if (!getSharing) return () => {}
      const timer = window.setInterval(onChange, SHARING_POLL_INTERVAL_MS)
      return () => window.clearInterval(timer)
    },
    [getSharing],
  )
  const getSnapshot = useMemo(
    () => () => getSharing?.() ?? false,
    [getSharing],
  )
  const sharing = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  return (
    <BsAiChatShareImageDialog
      imageUrl={options.imageUrl}
      sharing={sharing}
      onClose={close}
      onShare={() => options.onShare?.()}
    />
  )
}

/**
 * 分享图片全屏预览的函数式入口。
 * 预览层由 CwDynamicDialog fullscreen 壳承载，sharing 通过 getSharing 保持同步。
 */
export function showAiChatShareImageDialog(
  options: ShowAiChatShareImageDialogOptions,
): ShowDynamicDialogReturn {
  let close = () => {}

  const ShareImageDialog = () => (
    <ShareImageHost options={options} close={() => close()} />
  )

  const dialog = showDynamicDialog({
    component: <ShareImageDialog />,
    config: {
      variant: 'fullscreen',
      leaveDurationMs: CW_FULLSCREEN_PREVIEW_LEAVE_MS,
      closeOnClickOutside: true,
      showCloseButton: false,
      bodyPadding: false,
      bodyScroll: false,
      background: { class: 'bg-[var(--overlay-scrim-gallery)] cursor-default' },
    },
  })
  close = () => dialog.close()

  // 无论组件内关闭、点遮罩还是 Escape，都在离场后通知宿主清理预览态
  void dialog.promise.then(() => options.onClose?.())

  return dialog
}