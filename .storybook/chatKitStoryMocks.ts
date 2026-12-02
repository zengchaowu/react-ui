import { configureChatKitApiFetch } from '@zengchaowu/shared/functions/chat/api/chatApiFetchRuntimeConfig'
import {
  configureChatComposerVoiceInput,
  createDefaultChatComposerVoiceInput,
} from '../src/chatKit/hooks/chatView/chatComposerVoiceInputRuntime'

/**
 * Storybook 里没有 app 入口，而 chatKit 的 apis/* 与语音输入都要求启动时注入实现：
 * - `apis/*` 通过 `configureChatKitApiFetch({ doFetch })`（未注入会在渲染期抛错）
 * - 输入区语音通过 `configureChatComposerVoiceInput(...)`
 *
 * 这里统一注入 mock：任何 story 在模块顶部调用一次 `ensureChatKitStoryMocks()` 即可。
 * `doFetch` 按路径返回结构化的空数据，避免组件对 `undefined` 做 `.map` 之类操作时炸掉。
 */
let applied = false

function mockDoFetch<T>(path: string): Promise<T> {
  const emptyPayload = (): unknown => {
    if (/wallet|pay-?password|balance|transfer|red-?envelope/i.test(path)) {
      return { enabled: false, hasPassword: false, balance: '0.00', records: [], items: [], total: 0 }
    }
    if (/history|records|list|messages|members|contacts|agents/i.test(path)) {
      return { items: [], list: [], records: [], rows: [], total: 0 }
    }
    return {}
  }
  return Promise.resolve(emptyPayload() as T)
}

export function ensureChatKitStoryMocks(): void {
  if (applied) return
  applied = true
  configureChatKitApiFetch({
    doFetch: mockDoFetch,
    doFetchFormData: <T>() => Promise.resolve({} as T),
    buildApiUrl: (path) => path,
  })
  configureChatComposerVoiceInput(createDefaultChatComposerVoiceInput())
}