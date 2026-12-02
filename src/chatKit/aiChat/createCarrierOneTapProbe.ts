import { translateCwText } from '../../i18n'
// 引入域文件以注册 commonChatKit 文案，translateCwText 才能取到
import '../../i18n/domains/commonChatKit'

export interface CarrierOneTapAuth {
  isAvailable(): Promise<{ available?: boolean } | null | undefined>
  preLogin(): Promise<CarrierOneTapPreResult>
  getLoginToken(): Promise<{ accessToken?: string }>
}

export interface CarrierOneTapPreResult {
  maskedPhone: string
  carrier: string
}

export type CarrierAvailabilityErrorDecision = 'soft' | 'hard' | 'fallback'

export interface CreateCarrierOneTapProbeOptions {
  getCarrierAuth: () => Promise<CarrierOneTapAuth | null | undefined>
  getShellKind: () => string
  /** <=0 或未传表示不设超时 */
  availableTimeoutMs?: number
  preloginTimeoutMs?: number
  /** isAvailable 抛错/超时时的处理；默认 'soft'（返回 null 且不置 hard） */
  onAvailabilityError?: (info: {
    shellKind: string
    error?: unknown
    timeout?: boolean
  }) => CarrierAvailabilityErrorDecision
  /** getLoginToken 抛错时的文案；默认解析原生 JSON message/code */
  formatAccessTokenError?: (err: unknown) => string
}

type ProbeSettled<T> =
  | { ok: true; value: T }
  | { ok: false; error?: unknown; timeout?: boolean }

/** 预取号失败 / 超时：保留一键入口，点按后再由原生拉授权页 */
const CARRIER_PRE_FALLBACK: CarrierOneTapPreResult = { maskedPhone: '', carrier: '' }

function settle<T>(task: Promise<T>, ms: number): Promise<ProbeSettled<T>> {
  if (!(ms > 0)) {
    return task.then<ProbeSettled<T>, ProbeSettled<T>>(
      (value) => ({ ok: true, value }),
      (error) => ({ ok: false, error }),
    )
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<ProbeSettled<T>>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, timeout: true }), ms)
  })
  const settled = task.then<ProbeSettled<T>, ProbeSettled<T>>(
    (value) => ({ ok: true, value }),
    (error) => ({ ok: false, error }),
  )
  return Promise.race([settled, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

/** 原生 SDK 回调常把 TokenRet 的 JSON 当 message 抛出，这里取出可读的 msg（带 code） */
function carrierNativeErrorText(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '')
  const text = raw.trim()
  if (!text.startsWith('{')) return text
  try {
    const json = JSON.parse(text) as { code?: string; msg?: string }
    const msg = String(json.msg ?? '').trim()
    const code = String(json.code ?? '').trim()
    if (msg) return code ? `${msg}（${code}）` : msg
  } catch {
    // 非 JSON 原样返回
  }
  return text
}

export function createCarrierOneTapProbe(
  options: CreateCarrierOneTapProbeOptions,
): {
  probeCarrierOneTap: () => Promise<CarrierOneTapPreResult | null>
  carrierGetAccessToken: () => Promise<string>
  isHardUnavailable: () => boolean
} {
  /** SDK 明确不可用（缺密钥 / AAR）时才短路 */
  let hardUnavailable = false

  async function probeCarrierOneTap(): Promise<CarrierOneTapPreResult | null> {
    const auth = await options.getCarrierAuth()
    if (!auth) {
      // H5 等无号码认证能力的壳
      hardUnavailable = true
      return null
    }
    const availability = await settle(
      auth.isAvailable(),
      options.availableTimeoutMs ?? 0,
    )
    const shellKind = options.getShellKind()
    if (!availability.ok) {
      // 桥接超时 / 报错：由宿主决定是否记 hard miss 或直接出入口
      const decision =
        options.onAvailabilityError?.({
          shellKind,
          error: availability.error,
          timeout: availability.timeout,
        }) ?? 'soft'
      if (decision === 'hard') {
        hardUnavailable = true
        return null
      }
      return decision === 'fallback' ? CARRIER_PRE_FALLBACK : null
    }
    if (availability.value?.available !== true) {
      // SDK 明确不可用（缺密钥 / 缺 AAR）：回落短信且不再重试
      hardUnavailable = true
      return null
    }
    const pre = await settle(auth.preLogin(), options.preloginTimeoutMs ?? 0)
    return pre.ok ? pre.value : CARRIER_PRE_FALLBACK
  }

  async function carrierGetAccessToken(): Promise<string> {
    const auth = await options.getCarrierAuth()
    if (!auth) throw new Error(translateCwText('commonChatKit.carrierOneTap.unsupported'))
    // 不要在这里再调 preLogin：探测阶段已经在跑预取号，点按时重复预取号会让
    // SDK 既不弹授权页也不回调（回归根因）。直接取号，由 SDK 内部完成预取号。
    try {
      const token = (await auth.getLoginToken())?.accessToken?.trim()
      if (!token) throw new Error(translateCwText('commonChatKit.carrierOneTap.missingToken'))
      return token
    } catch (err) {
      const formatError = options.formatAccessTokenError ?? carrierNativeErrorText
      throw new Error(
        formatError(err) || translateCwText('commonChatKit.carrierOneTap.loginFailed'),
      )
    }
  }

  return {
    probeCarrierOneTap,
    carrierGetAccessToken,
    isHardUnavailable: () => hardUnavailable,
  }
}