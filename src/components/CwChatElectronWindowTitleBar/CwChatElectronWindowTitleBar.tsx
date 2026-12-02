import { useEffect, useMemo, useState } from 'react'
import CwWindowTitleBar from '../CwWindowTitleBar/CwWindowTitleBar'
import { getZcwChatElectronApi } from '@zengchaowu/shared/functions/chat/lib/zcwChatElectronBridge'
import type { CwChatElectronWindowTitleBarProps } from './types'

/**
 * Electron 桌面壳自绘标题栏（React 等价实现，取代 shared 的 Vue hook）：
 * 读取 preload 桥的窗口控制能力，并同步最大化状态。
 */
export default function CwChatElectronWindowTitleBar({
  title,
  background = 'container',
  titleSize = 'md',
  startSlot,
  endSlot,
}: CwChatElectronWindowTitleBarProps) {
  const api = useMemo(() => getZcwChatElectronApi(), [])

  const mode = api?.platform === 'darwin' ? 'mac' : 'windows'
  const resolvedTitle = typeof title === 'function' ? title() : title

  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (api?.windowIsMaximized) {
      void api.windowIsMaximized().then((value) => {
        if (!cancelled) setMaximized(value)
      })
    }
    const removeListener = api?.onWindowMaximizedChange?.((value) => {
      setMaximized(value)
    })
    return () => {
      cancelled = true
      removeListener?.()
    }
  }, [api])

  function onClose() {
    void api?.windowClose?.()
  }

  function onMinimize() {
    void api?.windowMinimize?.()
  }

  function onMaximize() {
    void api?.windowMaximize?.()
  }

  function onDoubleClick() {
    onMaximize()
  }

  return (
    <CwWindowTitleBar
      className="shrink-0"
      mode={mode}
      title={resolvedTitle}
      showTitle
      background={background}
      titleSize={titleSize}
      maximized={maximized}
      startSlot={startSlot}
      endSlot={endSlot}
      onClose={onClose}
      onMinimize={onMinimize}
      onMaximize={onMaximize}
      onDoubleClick={onDoubleClick}
    />
  )
}