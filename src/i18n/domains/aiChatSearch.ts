/** aiChat 会话 / 消息搜索文案：请求失败提示（Vue 端位于 `common.aiChatSearch`）。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  failed: '搜索失败',
}

export const en: I18nTranslation = {
  failed: 'Search failed',
}

export const useAiChatSearchText = createCwDomainI18n('aiChatSearch', zhCN, en)