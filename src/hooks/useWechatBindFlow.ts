import { useEffect, useRef, useState } from 'react'
import {
  createBoundWechatWxLoginDocumentDeps,
  mountWechatOpenPlatformWxLogin,
} from '@zengchaowu/shared/functions/wechat/openPlatform/mountWechatOpenPlatformWxLogin'
import { WECHAT_OPEN_PLATFORM_WX_LOGIN_MINIMAL_CSS } from '@zengchaowu/shared/functions/wechat/openPlatform/encodeWechatOpenPlatformWxLoginHrefCss'

/** 微信绑定提示回调（成功 / 失败） */
export type WechatBindNotify = (text: string, type: 'success' | 'error') => void

/** 微信绑定二维码下发结果 */
export type WechatBindQrcodeResult =
  | {
      mode: 'open_platform'
      state: string
      appId: string
      redirectUri: string
      scope: string
    }
  | {
      mode: 'oa_follow'
      state: string
      ticket: string
      qrcodeUrl: string
      expireSeconds: number
      hint: string
    }

/** 微信绑定轮询状态 */
export type WechatBindStatus = {
  status: 'pending' | 'success' | 'expired' | 'failed'
  message?: string
  userInfo?: { id?: string; nickname?: string; avatar?: string }
}

/** 站点注入的账号绑定能力（接口接线 + 环境判定） */
export interface WechatBindDeps {
  createWechatBindQrcode: () => Promise<WechatBindQrcodeResult>
  pollWechatBindStatus: (state: string) => Promise<WechatBindStatus>
  startWechatH5Bind: (returnUrl: string) => Promise<{ state: string; authUrl: string }>
  currentBindReturnUrl: () => string
  isWechatInAppBrowser: () => boolean
  isZcwNativeApp: () => boolean
  bindWechatInNativeApp: () => Promise<void>
  /** 绑定成功后拉取当前用户；返回值透传给 onBound */
  refreshCurrentUser: () => Promise<unknown>
}

/** 微信绑定流程文案（调用方注入，组件库内不写死可见文案） */
export interface WechatBindTexts {
  scanHint: string
  waitingScan: string
  waitingAuth: string
  h5Redirecting: string
  nativeAuthorizing: string
  success: string
  failed: string
  expired: string
  /** 关闭后重试的过期文案（H5 授权） */
  expiredRetry: string
  /** 二维码过期文案（扫码） */
  expiredQrRetry: string
  /** 二维码图片 alt */
  qrcodeAlt: string
  initFailure: string
}

/** `useWechatBindFlow` 的配置 */
export interface UseWechatBindFlowOptions {
  deps: WechatBindDeps
  onBound?: (user: unknown) => void
  notify: WechatBindNotify
  texts: WechatBindTexts
  /** 过期时是否额外弹错误提示（部分站点只在面板内展示文案） */
  notifyOnExpired?: boolean
}

/**
 * 微信绑定通用流程：原生 App 直接授权 / 微信内 H5 跳转 / 其余扫码。
 * 与 vue 端 `useBrowserWechatBindFlow` 行为一致，DOM 与定时器直接使用浏览器能力。
 */
export function useWechatBindFlow(options: UseWechatBindFlowOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const containerIdRef = useRef(
    `cw-bind-wechat-qr-${Math.random().toString(36).slice(2, 9)}`,
  )
  const [hint, setHint] = useState(options.texts.scanHint)
  const [statusText, setStatusText] = useState('')
  const [h5Mode, setH5Mode] = useState(false)
  const h5ModeRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const { texts } = optionsRef.current

    function mountOaImage(url: string) {
      const host = document.getElementById(containerIdRef.current)
      if (!host) return
      host.innerHTML = ''
      const img = document.createElement('img')
      img.src = url
      img.alt = texts.qrcodeAlt
      img.style.cssText =
        'display:block;width:100%;height:100%;object-fit:contain;border:0'
      host.appendChild(img)
    }

    function sleep(ms: number, signal: AbortSignal): Promise<void> {
      return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => resolve(), ms)
        signal.addEventListener('abort', () => {
          window.clearTimeout(timer)
          reject(new DOMException('aborted', 'AbortError'))
        })
      })
    }

    function expiredText(): string {
      return h5ModeRef.current ? texts.expiredRetry : texts.expiredQrRetry
    }

    async function pollUntilDone(state: string, signal: AbortSignal) {
      const deadline = Date.now() + 5 * 60 * 1000
      while (Date.now() < deadline) {
        if (signal.aborted) return
        const st = await optionsRef.current.deps.pollWechatBindStatus(state)
        if (st.status === 'success') {
          const user = await optionsRef.current.deps.refreshCurrentUser()
          optionsRef.current.notify(texts.success, 'success')
          optionsRef.current.onBound?.(user)
          return
        }
        if (st.status === 'failed') {
          optionsRef.current.notify(st.message || texts.failed, 'error')
          setStatusText(st.message || '')
          return
        }
        if (st.status === 'expired') {
          if (optionsRef.current.notifyOnExpired !== false) {
            optionsRef.current.notify(texts.expired, 'error')
          }
          setStatusText(expiredText())
          return
        }
        setStatusText(h5ModeRef.current ? texts.waitingAuth : texts.waitingScan)
        await sleep(2000, signal)
      }
      setStatusText(expiredText())
    }

    function startPolling(state: string) {
      const abort = new AbortController()
      abortRef.current = abort
      void pollUntilDone(state, abort.signal).catch((e: unknown) => {
        if ((e as Error)?.name === 'AbortError') return
        optionsRef.current.notify(
          (e as Error)?.message || texts.failed,
          'error',
        )
      })
    }

    async function startQr(qr: WechatBindQrcodeResult) {
      if (qr.mode === 'oa_follow') {
        if (qr.hint?.trim()) setHint(qr.hint.trim())
        mountOaImage(qr.qrcodeUrl)
      } else {
        await mountWechatOpenPlatformWxLogin(
          {
            containerId: containerIdRef.current,
            appId: qr.appId,
            redirectUri: qr.redirectUri,
            state: qr.state,
            scope: qr.scope,
            selfRedirect: true,
            style: 'black',
            customCss: WECHAT_OPEN_PLATFORM_WX_LOGIN_MINIMAL_CSS,
          },
          {
            document: createBoundWechatWxLoginDocumentDeps(document),
          },
        )
      }
      startPolling(qr.state)
    }

    async function startH5() {
      h5ModeRef.current = true
      setH5Mode(true)
      setHint(texts.h5Redirecting)
      const started = await optionsRef.current.deps.startWechatH5Bind(
        optionsRef.current.deps.currentBindReturnUrl(),
      )
      startPolling(started.state)
      window.location.href = started.authUrl
    }

    async function run() {
      try {
        const { deps } = optionsRef.current
        if (deps.isZcwNativeApp()) {
          setHint(texts.nativeAuthorizing)
          await deps.bindWechatInNativeApp()
          const user = await deps.refreshCurrentUser()
          optionsRef.current.notify(texts.success, 'success')
          optionsRef.current.onBound?.(user)
          return
        }
        if (deps.isWechatInAppBrowser()) {
          await startH5()
          return
        }
        const qr = await deps.createWechatBindQrcode()
        await startQr(qr)
      } catch (e) {
        optionsRef.current.notify(
          (e as Error)?.message || texts.initFailure,
          'error',
        )
      }
    }

    void run()

    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [])

  return {
    containerId: containerIdRef.current,
    hint,
    statusText,
    h5Mode,
  }
}