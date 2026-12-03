export { default as CwMessageInputMentionSheet } from './CwMessageInputMentionSheet'
export * from './types'
export { useDefaultTexts as useDefaultCwMessageInputMentionSheetTexts } from './texts'
// 兼容旧入口：静态默认文案（中文），仅供不接 i18n 的宿主显式引用。
export { defaultCwMessageInputMentionSheetTexts } from '@zengchaowu/ui-shared/components/CwMessageInputMentionSheet/texts'