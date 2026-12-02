import { defaultCwChatMessageForwardBundleTexts } from '@zengchaowu/ui-shared/components/CwChatMessageForwardBundle/texts'

/** chat 合并转发卡片文案（默认取组件库；各应用可在本地常量中覆盖） */
export const CHAT_FORWARD_BUNDLE_TEXTS = {
  ...defaultCwChatMessageForwardBundleTexts,
} as const