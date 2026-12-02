import { createElement, useCallback, useRef } from 'react'
import { APP_OVERLAY_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import BsAiChatAttachSheetBody from '../components/BsAiChatAttachSheetBody/BsAiChatAttachSheetBody'
import {
  buildAiChatAttachSheetConfig,
  type AiChatAttachSheetAction,
  type AiChatAttachSheetConfig,
} from '../components/aiChat/attachSheetConfig'
import { showDynamicSheet } from '../components/CwDynamicSheet/showDynamicSheet'

/** 附件面板依赖（由宿主注入原生权限预检） */
export interface AiChatAttachSheetDeps {
  preflightPermission: (kind: 'camera') => void | Promise<void>
}

/** 附件选择面板编排（宿主只需提供权限预检） */
export function useAiChatAttachSheet(
  opts: {
    config?: AiChatAttachSheetConfig | (() => AiChatAttachSheetConfig)
    onSelect: (action: AiChatAttachSheetAction) => void
  },
  deps: AiChatAttachSheetDeps,
) {
  const optsRef = useRef(opts)
  optsRef.current = opts
  const depsRef = useRef(deps)
  depsRef.current = deps

  const activeCloseRef = useRef<(() => void) | null>(null)

  const closeAttachSheet = useCallback(() => {
    activeCloseRef.current?.()
    activeCloseRef.current = null
  }, [])

  const openAttachSheet = useCallback(() => {
    closeAttachSheet()

    const current = optsRef.current
    const sheetConfig =
      typeof current.config === 'function'
        ? current.config()
        : (current.config ?? buildAiChatAttachSheetConfig())

    // 面板里有「拍摄」时先静默申请相机权限：Capacitor 的 <input capture> 会检查
    // CAMERA，授权晚于点击会导致文件选择回调直接拿空值（表现为点了没反应）
    if (sheetConfig.grid.items.some((item) => item.action === 'camera')) {
      void depsRef.current.preflightPermission('camera')
    }

    const { close } = showDynamicSheet({
      component: createElement(BsAiChatAttachSheetBody, {
        config: sheetConfig,
        onSelect: (action: AiChatAttachSheetAction) => {
          closeAttachSheet()
          optsRef.current.onSelect(action)
        },
      }),
      config: {
        direction: 'bottom',
        closeOnClickOutside: true,
        bodyPadding: false,
        dragToClose: true,
        showDragHandle: true,
        safeAreaInset: { bottom: true },
        content: {
          class: `bg-[var(--bg-color-page)] max-h-[min(92vh,28rem)] ${APP_OVERLAY_SAFE_BOTTOM_CLASS}`,
        },
        body: {
          class: 'flex min-h-0 flex-1 flex-col overflow-y-auto',
        },
      },
    })

    activeCloseRef.current = close
  }, [closeAttachSheet])

  return { openAttachSheet, closeAttachSheet }
}