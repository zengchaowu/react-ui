/** 运营商一键登录探测结果：maskedPhone 为空表示仅展示入口、点按后再拉授权页 */
export type ChatCarrierOneTapPre = {
  maskedPhone: string
  carrier: string
}

export type CreateChatCarrierOneTapRuntimeOptions = {
  /** 实际探测：返回 null 表示本次不展示一键入口 */
  probe: () => Promise<ChatCarrierOneTapPre | null>
  /** 取号凭证（登录时调用） */
  getAccessToken: () => Promise<string>
  /** SDK 明确不可用（缺密钥 / 缺 AAR）后短路，不再探测 */
  isHardUnavailable?: () => boolean
}

/**
 * 运营商一键登录探测缓存：
 * 仅缓存成功预取号的结果；桥接未就绪 / 超时不缓存，下次打开登录页可再探测。
 */
export function createChatCarrierOneTapRuntime(
  options: CreateChatCarrierOneTapRuntimeOptions,
) {
  let cache: ChatCarrierOneTapPre | undefined
  let inflight: Promise<ChatCarrierOneTapPre | null> | null = null

  async function tryCarrierOneTap(): Promise<ChatCarrierOneTapPre | null> {
    if (options.isHardUnavailable?.()) return null
    if (cache) return cache
    if (inflight) return inflight
    inflight = options
      .probe()
      .then((pre) => {
        // 只有拿到本机号（真·成功预取号）才缓存；兜底入口下次打开可再探测
        if (pre?.maskedPhone) cache = pre
        return pre
      })
      .catch(() => null)
      .finally(() => {
        inflight = null
      })
    return inflight
  }

  /** 壳启动时预热，避免点「未登录」才开始桥接 / 预取号 */
  function prewarmCarrierOneTap(): void {
    void tryCarrierOneTap()
  }

  return {
    tryCarrierOneTap,
    prewarmCarrierOneTap,
    carrierGetAccessToken: options.getAccessToken,
  }
}