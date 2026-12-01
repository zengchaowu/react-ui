export { default as TpCodeEditor } from './TpCodeEditor'
export * from './types'
export type * from '@zengchaowu/ui-shared/components/TpCodeEditor/types'
export {
  createFoldMarkerDOM,
  createTpCodeEditorBaseExtensions,
  highlightHoveredLineGutter,
  tpCodeEditorGutterTheme,
} from '@zengchaowu/ui-shared-editor/TpCodeEditor/createTpCodeEditorBaseExtensions'
export { createTpCodeEditorHighlightTheme } from '@zengchaowu/ui-shared-editor/TpCodeEditor/tpCodeEditorHighlightTheme'
export { loadCodeMirrorLanguage } from '@zengchaowu/ui-shared-editor/TpCodeEditor/loadCodeMirrorLanguage'
export type { CodeMirrorLanguageFactory } from '@zengchaowu/ui-shared-editor/TpCodeEditor/loadCodeMirrorLanguage'
export { defaultTexts } from '@zengchaowu/ui-shared/components/TpCodeEditor/texts'
