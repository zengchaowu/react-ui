/**
 * Composer 的布局判定：由 props 推导出 workspace / 移动端底栏 / 桌面顶栏三套形态，
 * 以及 `CwMessageInput` 对应的行数与内边距参数。
 */

/** workspace 变体的编辑区行数：固定 1~8 行自动增高 */
export const WORKSPACE_TEXTAREA_MIN_ROWS = 1
export const WORKSPACE_TEXTAREA_MAX_ROWS = 8
export const WORKSPACE_TEXTAREA_FIELD_PAD_Y_REM = 1

export interface ResolveComposerLayoutOptions {
  layoutVariant?: 'default' | 'workspace'
  showToolbar?: boolean
  mobileCompactLayout?: boolean
  mobileCompactKeepToolbar?: boolean
  mobileMinRows?: number
  mobileMaxRows?: number
  fixedTextareaRows?: number
  textareaMinRows?: number
  textareaMaxRows?: number
  textareaFieldPadYRem?: number
  mobileShowVoice?: boolean
  mobileShowEmoji?: boolean
  mobileShowMore?: boolean
  placeholder?: string
}

export interface ComposerLayout {
  isWorkspaceLayout: boolean
  isMobileShell: boolean
  showDesktopToolbar: boolean
  mobileShellShowVoice: boolean
  mobileShellShowEmoji: boolean
  mobileShellShowMore: boolean
  messageInputFieldLayout: 'workspace' | 'mobileCompact' | 'default'
  messageInputFixedTextareaRows?: number
  messageInputTextareaMinRows?: number
  messageInputTextareaMaxRows?: number
  messageInputTextareaFieldPadYRem?: number
  /** 移动端底栏：微信式无 placeholder */
  messageInputPlaceholder?: string
  /** 移动端提及面板用 sheet，桌面用 popup */
  messageInputMentionPanelVariant: 'sheet' | 'popup'
}

export function resolveComposerLayout(options: ResolveComposerLayoutOptions): ComposerLayout {
  const {
    layoutVariant = 'default',
    showToolbar = true,
    mobileCompactLayout = false,
    mobileCompactKeepToolbar,
    mobileMinRows,
    mobileMaxRows,
    fixedTextareaRows,
    textareaMinRows,
    textareaMaxRows,
    textareaFieldPadYRem,
    mobileShowVoice,
    mobileShowEmoji,
    mobileShowMore,
    placeholder,
  } = options

  const isWorkspaceLayout = layoutVariant === 'workspace'

  /** 微信式底栏：显式 `mobileCompactLayout`，或业务传入 `mobileMinRows` + `mobileMaxRows` */
  const isMobileShell =
    !isWorkspaceLayout &&
    (Boolean(mobileCompactLayout) ||
      (mobileMinRows != null && mobileMaxRows != null))

  const showDesktopToolbar =
    !isWorkspaceLayout &&
    showToolbar &&
    (!isMobileShell || Boolean(mobileCompactKeepToolbar))

  /** 底栏按钮：compact 模式默认全开；仅显式 false，或「保留顶栏且不重复」时关闭 */
  const mobileShellShowVoice = isMobileShell && mobileShowVoice !== false

  const mobileShellShowEmoji = (() => {
    if (!isMobileShell) return false
    if (mobileShowEmoji === false) return false
    if (mobileCompactKeepToolbar && showDesktopToolbar) return false
    return true
  })()

  const mobileShellShowMore = (() => {
    if (!isMobileShell) return false
    if (mobileShowMore === false) return false
    if (mobileCompactKeepToolbar && showDesktopToolbar) return false
    return true
  })()

  return {
    isWorkspaceLayout,
    isMobileShell,
    showDesktopToolbar,
    mobileShellShowVoice,
    mobileShellShowEmoji,
    mobileShellShowMore,
    messageInputFieldLayout: isWorkspaceLayout
      ? 'workspace'
      : isMobileShell
        ? 'mobileCompact'
        : 'default',
    messageInputFixedTextareaRows: isWorkspaceLayout ? undefined : fixedTextareaRows,
    messageInputTextareaMinRows: isWorkspaceLayout
      ? (textareaMinRows ?? WORKSPACE_TEXTAREA_MIN_ROWS)
      : textareaMinRows,
    messageInputTextareaMaxRows: isWorkspaceLayout
      ? WORKSPACE_TEXTAREA_MAX_ROWS
      : textareaMaxRows,
    messageInputTextareaFieldPadYRem: isWorkspaceLayout
      ? WORKSPACE_TEXTAREA_FIELD_PAD_Y_REM
      : textareaFieldPadYRem,
    messageInputPlaceholder: isMobileShell ? '' : placeholder,
    messageInputMentionPanelVariant: isMobileShell ? 'sheet' : 'popup',
  }
}