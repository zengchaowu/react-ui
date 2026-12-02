import type { CodeWorkspaceEditorPrefs } from '@zengchaowu/shared/functions/codeWorkspace/editorPrefs'

/** BsCodeWorkspaceSettingsEditor 对外契约：工作区设置表单。 */
export interface BsCodeWorkspaceSettingsEditorProps {
  /** 当前编辑器 / 工作区偏好 */
  prefs: CodeWorkspaceEditorPrefs
  /** 等价 Vue `@patch-prefs` */
  onPatchPrefs?: (patch: Partial<CodeWorkspaceEditorPrefs>) => void
  /** 等价 Vue `@open-conversation-settings` */
  onOpenConversationSettings?: () => void
}