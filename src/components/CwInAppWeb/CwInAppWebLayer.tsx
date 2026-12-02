import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import {
  buildInAppWebUrl,
  isInAppCloseRequest,
  postInAppWebAuth,
  postInAppWebBack,
  postInAppWebTheme,
  readInAppNavState,
} from '@zengchaowu/shared/functions/iframeAuth/inAppWebAuth'
import { APP_OVERLAY_SAFE_TOP_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CW_NAV_BAR_ICON_BUTTON_CLASS } from '@zengchaowu/ui-shared/components/CwNavBar/styles'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CwNavBar } from '../CwNavBar'
import { registerCwBackHandler } from '../../constants/cwBackHandlerStack'
import { useAppThemeTick } from '../../utils/appThemeDom'
import { useCommonLayoutText } from '../../i18n/domains/commonLayout'
import {
  closeInAppWeb,
  cwInAppWebState,
  getInAppWebAuth,
  getInAppWebConfig,
  getInAppWebTheme,
  patchCwInAppWebState,
  useInAppWebVersion,
} from './useInAppWeb'

/**
 * 应用内网页容器：有原生适配器时不渲染 iframe；否则常驻 iframe，
 * 关闭只做滑出动画（再次进入跳过资源加载）。
 */
export function CwInAppWebLayer() {
  const t = useCommonLayoutText()
  const version = useInAppWebVersion()
  const config = getInAppWebConfig()
  const nativeAdapter = config.native
  const hasNative = !!nativeAdapter

  const { visible, url } = cwInAppWebState
  const frameOrigin = useMemo(() => {
    try {
      return new URL(url).origin
    } catch {
      return ''
    }
  }, [url])

  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [frameSrc, setFrameSrc] = useState('')
  const [frameTitle, setFrameTitle] = useState('')
  const [frameReady, setFrameReady] = useState(false)
  /** 被嵌入页上报的可退能力；null = 尚未上报（未知） */
  const [frameCanGoBack, setFrameCanGoBack] = useState<boolean | null>(null)
  const [frameAlive, setFrameAlive] = useState(false)

  const backFallbackTimerRef = useRef<number | null>(null)
  const frameReleaseTimerRef = useRef<number | null>(null)
  const lastAuthTokenRef = useRef<string | null>(null)
  const themeTickRef = useRef(0)

  const clearBackFallback = useCallback(() => {
    if (backFallbackTimerRef.current === null) return
    window.clearTimeout(backFallbackTimerRef.current)
    backFallbackTimerRef.current = null
  }, [])

  /** 首次加载把登录态与生效主题放进 fragment，被嵌入方可在路由守卫前落盘 */
  useEffect(() => {
    if (!url) return
    setFrameTitle(cwInAppWebState.title)
    setFrameReady(false)
    setFrameSrc(buildInAppWebUrl(url, getInAppWebAuth(), getInAppWebTheme()))
  }, [url])

  useEffect(() => {
    if (cwInAppWebState.title) setFrameTitle(cwInAppWebState.title)
  }, [cwInAppWebState.title, version])

  const goBackInFrame = useCallback(() => {
    if (frameCanGoBack === false) {
      closeInAppWeb()
      return
    }
    postInAppWebBack(iframeRef.current?.contentWindow, frameOrigin)
    clearBackFallback()
    if (frameCanGoBack === true) return
    backFallbackTimerRef.current = window.setTimeout(() => {
      backFallbackTimerRef.current = null
      closeInAppWeb()
    }, 300)
  }, [clearBackFallback, frameCanGoBack, frameOrigin])

  const onFrameMessage = useCallback(
    (event: MessageEvent) => {
      if (event.origin !== frameOrigin) return
      if (isInAppCloseRequest(event.data)) {
        clearBackFallback()
        closeInAppWeb()
        return
      }
      const state = readInAppNavState(event.data)
      if (!state) return
      setFrameCanGoBack(state.canGoBack)
      clearBackFallback()
      if (state.title) setFrameTitle(state.title)
    },
    [clearBackFallback, frameOrigin],
  )

  useEffect(() => {
    window.addEventListener('message', onFrameMessage)
    return () => window.removeEventListener('message', onFrameMessage)
  }, [onFrameMessage])

  /** iframe 内整页跳转后补投登录态与主题，并重置可退能力 */
  const onFrameLoaded = useCallback(() => {
    clearBackFallback()
    setFrameCanGoBack(null)
    setFrameReady(true)
    postInAppWebAuth(iframeRef.current?.contentWindow, frameOrigin, getInAppWebAuth())
    postInAppWebTheme(iframeRef.current?.contentWindow, frameOrigin, getInAppWebTheme())
  }, [clearBackFallback, frameOrigin])

  /** 会话内 token 轮换实时同步（轮询对比，避免触发整页重载） */
  useEffect(() => {
    if (!visible) return
    const syncAuth = () => {
      const token = getInAppWebAuth()?.token ?? ''
      if (lastAuthTokenRef.current === token) return
      lastAuthTokenRef.current = token
      if (hasNative) {
        nativeAdapter?.setAuth?.(getInAppWebAuth())
        return
      }
      if (!frameReady) return
      postInAppWebAuth(iframeRef.current?.contentWindow, frameOrigin, getInAppWebAuth())
    }
    syncAuth()
    const timer = window.setInterval(syncAuth, 1000)
    return () => window.clearInterval(timer)
  }, [frameOrigin, frameReady, hasNative, nativeAdapter, visible])

  /** 宿主切换浅色 / 深色时同步被嵌入页 */
  const themeTick = useAppThemeTick()
  useEffect(() => {
    if (themeTickRef.current === themeTick) return
    themeTickRef.current = themeTick
    const theme = getInAppWebTheme()
    if (hasNative) {
      nativeAdapter?.setTheme?.(theme)
      return
    }
    if (!frameReady) return
    postInAppWebTheme(iframeRef.current?.contentWindow, frameOrigin, theme)
  }, [frameOrigin, frameReady, hasNative, nativeAdapter, themeTick])

  /** 原生容器的关闭/标题事件回灌到统一状态机 */
  useEffect(() => {
    if (!nativeAdapter) return
    const offs: Array<() => void> = []
    if (nativeAdapter.onClosed) {
      offs.push(
        nativeAdapter.onClosed(() => {
          patchCwInAppWebState({ visible: false })
        }),
      )
    }
    if (nativeAdapter.onTitleChanged) {
      offs.push(
        nativeAdapter.onTitleChanged((title) => {
          if (title) patchCwInAppWebState({ title })
        }),
      )
    }
    return () => {
      offs.forEach((off) => off())
    }
  }, [nativeAdapter])

  /** 关闭滑出后卸载 iframe，释放页面、定时器与音频 */
  useEffect(() => {
    if (frameReleaseTimerRef.current !== null) {
      window.clearTimeout(frameReleaseTimerRef.current)
      frameReleaseTimerRef.current = null
    }
    if (visible) {
      // 重新挂载时用最新登录态与主题重建 URL，避免复用旧 token / 旧主题
      if (!frameAlive && cwInAppWebState.url) {
        if (cwInAppWebState.title) setFrameTitle(cwInAppWebState.title)
        setFrameSrc(
          buildInAppWebUrl(cwInAppWebState.url, getInAppWebAuth(), getInAppWebTheme()),
        )
      }
      setFrameAlive(true)
      return
    }
    frameReleaseTimerRef.current = window.setTimeout(() => {
      frameReleaseTimerRef.current = null
      setFrameAlive(false)
      setFrameReady(false)
      setFrameCanGoBack(null)
    }, 320)
    return () => {
      if (frameReleaseTimerRef.current !== null) {
        window.clearTimeout(frameReleaseTimerRef.current)
        frameReleaseTimerRef.current = null
      }
    }
    // frameAlive 仅作为读取值，不作为触发源
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  /** 返回键只在 iframe 容器可见时接管；原生容器由原生 OnBackPressedCallback 消费 */
  useEffect(() => {
    if (visible && !hasNative) {
      const unregister = registerCwBackHandler(() => {
        goBackInFrame()
        return true
      })
      return () => unregister()
    }
    clearBackFallback()
    return undefined
  }, [clearBackFallback, goBackInFrame, hasNative, visible])

  useEffect(() => {
    return () => {
      if (backFallbackTimerRef.current !== null) {
        window.clearTimeout(backFallbackTimerRef.current)
      }
      if (frameReleaseTimerRef.current !== null) {
        window.clearTimeout(frameReleaseTimerRef.current)
      }
    }
  }, [])

  if (hasNative || !url) return null

  const layerStyle: CSSProperties = {
    position: 'fixed',
    top: 0,
    bottom: 0,
    width: '100%',
    left: visible ? '0' : '100%',
    transition: 'left 300ms cubic-bezier(0.32, 0.72, 0, 1)',
    pointerEvents: visible ? 'auto' : 'none',
  }

  return createPortal(
    // 挂到 body：避免祖先有 transform/overflow 导致 fixed 定位失效
    <div
      className="z-[var(--z-index-modal)] box-border flex h-full min-h-0 w-full flex-col bg-[var(--bg-color-page)]"
      style={layerStyle}
      aria-hidden={!visible}
    >
      <div
        className={`shrink-0 bg-[var(--bg-color-container)] ${APP_OVERLAY_SAFE_TOP_CLASS}`}
      >
        <CwNavBar
          appearance="full-width"
          bordered={false}
          title={frameTitle}
          titleAlign="absolute"
          className="shrink-0"
          innerClass="px-1.5"
          texts={{ ariaLabel: frameTitle }}
          leftSlot={
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('commonLayout.inAppWebLayer.back')}
                onClick={goBackInFrame}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('commonLayout.shared.close')}
                onClick={closeInAppWeb}
              >
                <CwIcon name="common--status--close-line" prefix="icon" size={1.1} />
              </button>
            </div>
          }
        />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        {frameAlive ? (
          <iframe
            ref={iframeRef}
            src={frameSrc}
            title={frameTitle}
            className="min-h-0 w-full flex-1 border-0 bg-[var(--bg-color-container)]"
            allow="clipboard-read; clipboard-write; fullscreen; autoplay"
            onLoad={onFrameLoaded}
          />
        ) : null}
        {visible && frameAlive && !frameReady ? (
          <div
            className="pointer-events-none absolute inset-0 z-[var(--z-index-above)] flex items-center justify-center bg-[var(--bg-color-container)]"
            aria-hidden="true"
          >
            <CwLoading />
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}