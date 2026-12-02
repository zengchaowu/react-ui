import { useEffect, useRef, useState } from 'react'
import {
  MODULE_EVENT_MESSAGE,
  MODULE_INVOKE_MESSAGE,
  MODULE_RESULT_MESSAGE,
  postInAppWebAuth,
  postInAppWebBack,
  readInAppNavState,
} from '@zengchaowu/shared/functions/iframeAuth/inAppWebAuth'
import type { WindowTitleBarMode } from '@zengchaowu/ui-shared/components/CwWindowTitleBar/types'
import { APP_OVERLAY_SAFE_TOP_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CW_NAV_BAR_ICON_BUTTON_CLASS } from '@zengchaowu/ui-shared/components/CwNavBar/styles'
import { CwIcon } from '../CwIcon'
import { CwWindowTitleBar } from '../CwWindowTitleBar'
import { getInAppWebAuth } from '../CwInAppWeb'
import { useCommonText } from '../../i18n/domains/common'
import type { InAppWebShellBridge } from './types'

export interface PageInAppWebShellViewProps {
  /** query 里的 target（完整 URL，带 token fragment） */
  targetUrl: string
  /** Electron preload 注入的 window.zcwShell（非 Electron 环境可不传） */
  shell?: InAppWebShellBridge | null
}

/**
 * Electron 壳内网页视图：无导航栏、可拖拽标题栏，iframe 承载被嵌入站点，
 * 并把宿主模块事件 / 返回 / 关闭请求在两侧转发。
 */
export function PageInAppWebShellView({ targetUrl, shell }: PageInAppWebShellViewProps) {
  const t = useCommonText()

  const isElectronShell = !!shell?.isElectron
  const barMode: WindowTitleBarMode = shell?.platform === 'darwin' ? 'mac' : 'windows'

  const [maximized, setMaximized] = useState(false)
  const [frameTitle, setFrameTitle] = useState('')
  const [frameCanGoBack, setFrameCanGoBack] = useState<boolean | null>(null)
  const [frameSrc, setFrameSrc] = useState('')

  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const frameOrigin = (() => {
    try {
      return new URL(targetUrl).origin
    } catch {
      return '*'
    }
  })()

  useEffect(() => {
    if (!targetUrl) return
    setFrameSrc(targetUrl)
  }, [targetUrl])

  function closeShell() {
    void shell?.windowClose?.()
  }

  function goBackInFrame() {
    if (iframeRef.current?.contentWindow) {
      postInAppWebBack(iframeRef.current.contentWindow, '*')
    }
  }

  /** iframe 准备好后投递 token，让被嵌入方自动登录 */
  function postAuth() {
    const wc = iframeRef.current?.contentWindow
    if (!wc) return
    postInAppWebAuth(wc, frameOrigin, getInAppWebAuth())
  }

  /** 把结果回传给 iframe 内的站点 */
  function postModuleResult(id: string, ok: boolean, data?: unknown, error?: string) {
    const wc = iframeRef.current?.contentWindow
    if (!wc) return
    wc.postMessage({ type: MODULE_RESULT_MESSAGE, id, ok, data, error }, frameOrigin)
  }

  /** 站点请求执行宿主模块动作 */
  async function handleModuleInvoke(evt: MessageEvent) {
    const payload = evt.data as { id?: unknown; action?: unknown; payload?: unknown }
    const id = typeof payload.id === 'string' ? payload.id : ''
    const action = typeof payload.action === 'string' ? payload.action : ''
    if (!id || !action) return

    const modules = shell?.modules
    if (!modules?.invoke) {
      postModuleResult(id, false, undefined, t('common.inAppWebShell.moduleUnsupported'))
      return
    }
    try {
      const data = await modules.invoke('fridaStore', action, payload.payload)
      postModuleResult(id, true, data)
    } catch (err) {
      postModuleResult(
        id,
        false,
        undefined,
        (err as Error)?.message || t('common.inAppWebShell.moduleFailed'),
      )
    }
  }

  useEffect(() => {
    function onWindowMessage(evt: MessageEvent) {
      const payload = evt.data as { type?: unknown } | null
      if (!payload || typeof payload !== 'object' || typeof payload.type !== 'string') return
      // 只接受来自 iframe 目标站点自身的消息
      if (frameOrigin !== '*' && evt.origin !== frameOrigin) return
      if (payload.type === 'zcw:nav-state') {
        const state = readInAppNavState(evt.data)
        if (state?.title) setFrameTitle(state.title)
        if (state && typeof state.canGoBack === 'boolean') setFrameCanGoBack(state.canGoBack)
      } else if (payload.type === 'zcw:in-app-close-request') {
        closeShell()
      } else if (payload.type === MODULE_INVOKE_MESSAGE) {
        void handleModuleInvoke(evt)
      }
    }

    window.addEventListener('message', onWindowMessage)
    return () => window.removeEventListener('message', onWindowMessage)
    // 依赖 targetUrl / shell 的变化由 frameOrigin 与 shell 引用体现
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameOrigin, shell])

  useEffect(() => {
    let removeMaxListener: (() => void) | undefined

    if (isElectronShell) {
      void shell?.windowIsMaximized?.().then((value) => setMaximized(!!value))
      removeMaxListener = shell?.onWindowMaximizedChange?.((value) => setMaximized(value))
    }

    // 宿主模块事件转发给 iframe 内的站点
    const off = shell?.modules?.on?.((evt: unknown) => {
      const wc = iframeRef.current?.contentWindow
      if (!wc) return
      const payload = (evt as { payload?: unknown })?.payload ?? evt
      wc.postMessage({ type: MODULE_EVENT_MESSAGE, payload }, frameOrigin)
    })
    const removeModuleListener = typeof off === 'function' ? off : undefined

    return () => {
      removeMaxListener?.()
      removeModuleListener?.()
    }
    // 壳能力与目标站点只在挂载时绑定一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isElectronShell, shell])

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-color-container)]">
      <div
        className={`shrink-0 bg-[var(--bg-color-container)] ${APP_OVERLAY_SAFE_TOP_CLASS}`}
      >
        {isElectronShell ? (
          <CwWindowTitleBar
            className="relative z-[var(--z-index-above-high)]"
            mode={barMode}
            title={frameTitle}
            showTitle
            background="secondarycontainer"
            titleSize="sm"
            maximized={maximized}
            onClose={closeShell}
            onMinimize={() => void shell?.windowMinimize?.()}
            onMaximize={() => void shell?.windowMaximize?.()}
            onDoubleClick={() => void shell?.windowMaximize?.()}
            startSlot={
              frameCanGoBack !== false ? (
                <button
                  type="button"
                  className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                  aria-label={t('common.inAppWebShell.back')}
                  onClick={goBackInFrame}
                >
                  <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
                </button>
              ) : null
            }
          />
        ) : null}
      </div>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {frameSrc ? (
          <iframe
            ref={iframeRef}
            src={frameSrc}
            title={frameTitle}
            className="absolute inset-0 h-full w-full border-0 bg-[var(--bg-color-container)]"
            allow="fullscreen; clipboard-read; clipboard-write; autoplay; camera; microphone; screen-wake-lock"
            allowFullScreen
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
            onLoad={postAuth}
          />
        ) : null}
      </div>
    </div>
  )
}