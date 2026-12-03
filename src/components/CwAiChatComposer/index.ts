export { default as CwAiChatComposer } from './CwAiChatComposer'
export * from './types'
export { useDefaultTexts } from './texts'
// 兼容旧入口：静态默认文案（中文），仅供不接 i18n 的宿主显式引用。
export { defaultCwAiChatComposerTexts } from '@zengchaowu/ui-shared/components/CwAiChatComposer/texts'