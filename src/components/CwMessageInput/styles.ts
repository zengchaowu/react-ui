import { APP_PAGE_CHROME_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { chatMessageBodyTextClass } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageTypography'
import { CW_WORKSPACE_CHAT_INSET_PAD_X } from '../CwChatMessageCell/chatWorkspaceSurface'

import type { CwMessageInputFieldLayout } from './types'

export type { CwMessageInputFieldLayout }

export interface CwMessageInputLayoutClasses {
  root: string
  fieldShell: string
  field: string
  fieldDisabled: string
}

const messageInputFieldDefault = [
  `flex min-h-0 min-w-0 w-full max-h-full flex-1 flex-col overflow-y-auto cursor-text border-0 bg-transparent px-3 py-3.5 ${chatMessageBodyTextClass} leading-relaxed text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-placeholder)] focus:ring-0`,
  '[&_.cw-im-composer]:min-h-full [&_.cw-im-composer]:[font-size:inherit] [&_.cw-im-composer]:text-[var(--text-color-primary)] [&_.cw-im-composer]:leading-relaxed [&_.cw-im-composer]:outline-none',
  '[&_.cw-im-composer_p.is-editor-empty:first-child::before]:text-[var(--text-color-placeholder)] [&_.cw-im-composer_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.cw-im-composer_p.is-editor-empty:first-child::before]:float-left [&_.cw-im-composer_p.is-editor-empty:first-child::before]:h-0 [&_.cw-im-composer_p.is-editor-empty:first-child::before]:pointer-events-none [&_.cw-im-composer_p.is-editor-empty:first-child::before]:cursor-text',
  '[&_.cw-emoji-wrap]:inline-flex [&_.cw-emoji-wrap]:items-center',
  '[&_.cw-im-composer_img.cw-emoji]:inline-block [&_.cw-im-composer_img.cw-emoji]:h-[1.25em] [&_.cw-im-composer_img.cw-emoji]:w-[1.25em] [&_.cw-im-composer_img.cw-emoji]:max-h-[1.25em] [&_.cw-im-composer_img.cw-emoji]:max-w-[1.25em] [&_.cw-im-composer_img.cw-emoji]:shrink-0 [&_.cw-im-composer_img.cw-emoji]:object-contain [&_.cw-im-composer_img.cw-emoji]:align-middle',
].join(' ')

/** 与 `CwChatMessageComposer` 移动端壳内 `.cw-chat-message-composer-mobile__field` 对齐 */
export const messageInputMobileCompactFieldClass = [
  'cw-chat-message-composer-mobile__field',
  'flex min-h-0 min-w-0 h-full w-full flex-1 flex-col justify-center overflow-y-auto overflow-x-hidden cursor-text border-0 bg-transparent px-2 py-0 shadow-none outline-none ring-0',
  chatMessageBodyTextClass,
  'leading-[var(--line-height-composer)] text-[var(--text-color-primary)]',
  '[&_.cw-im-composer]:min-h-0 [&_.cw-im-composer]:[font-size:inherit] [&_.cw-im-composer]:text-[var(--text-color-primary)] [&_.cw-im-composer]:leading-[var(--line-height-composer)] [&_.cw-im-composer]:outline-none',
  '[&_.cw-im-composer_p.is-editor-empty:first-child::before]:hidden',
  '[&_.cw-emoji-wrap]:inline-flex [&_.cw-emoji-wrap]:items-center',
  '[&_.cw-im-composer_img.cw-emoji]:inline-block [&_.cw-im-composer_img.cw-emoji]:h-[1.25em] [&_.cw-im-composer_img.cw-emoji]:w-[1.25em]',
].join(' ')

export const messageInputWorkspaceInlineFieldClass = [
  'flex min-h-0 min-w-0 w-full flex-col overflow-y-auto cursor-text border-0 bg-transparent px-0 py-0',
  chatMessageBodyTextClass,
  'leading-[var(--line-height-composer)] text-[var(--text-color-primary)] outline-none',
  '[&_.cw-im-composer]:min-h-[var(--line-height-composer)] [&_.cw-im-composer]:[font-size:inherit] [&_.cw-im-composer]:text-[var(--text-color-primary)] [&_.cw-im-composer]:leading-[var(--line-height-composer)] [&_.cw-im-composer]:outline-none',
  '[&_.cw-im-composer_p.is-editor-empty:first-child::before]:text-[var(--text-color-placeholder)] [&_.cw-im-composer_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.cw-im-composer_p.is-editor-empty:first-child::before]:float-left [&_.cw-im-composer_p.is-editor-empty:first-child::before]:h-0 [&_.cw-im-composer_p.is-editor-empty:first-child::before]:pointer-events-none [&_.cw-im-composer_p.is-editor-empty:first-child::before]:cursor-text',
  '[&_.cw-emoji-wrap]:inline-flex [&_.cw-emoji-wrap]:items-center',
  '[&_.cw-im-composer_img.cw-emoji]:inline-block [&_.cw-im-composer_img.cw-emoji]:h-[1.25em] [&_.cw-im-composer_img.cw-emoji]:w-[1.25em]',
].join(' ')

export const messageInputWorkspaceFieldClass = [
  `flex min-h-0 min-w-0 w-full flex-col overflow-y-auto cursor-text border-0 bg-transparent ${CW_WORKSPACE_CHAT_INSET_PAD_X} pt-2.5 pb-1`,
  chatMessageBodyTextClass,
  'leading-[var(--line-height-composer)] text-[var(--text-color-primary)] outline-none',
  '[&_.cw-im-composer]:min-h-[var(--line-height-composer)] [&_.cw-im-composer]:[font-size:inherit] [&_.cw-im-composer]:text-[var(--text-color-primary)] [&_.cw-im-composer]:leading-[var(--line-height-composer)] [&_.cw-im-composer]:outline-none',
  '[&_.cw-im-composer_p.is-editor-empty:first-child::before]:text-[var(--text-color-placeholder)] [&_.cw-im-composer_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.cw-im-composer_p.is-editor-empty:first-child::before]:float-left [&_.cw-im-composer_p.is-editor-empty:first-child::before]:h-0 [&_.cw-im-composer_p.is-editor-empty:first-child::before]:pointer-events-none [&_.cw-im-composer_p.is-editor-empty:first-child::before]:cursor-text',
  '[&_.cw-emoji-wrap]:inline-flex [&_.cw-emoji-wrap]:items-center',
  '[&_.cw-im-composer_img.cw-emoji]:inline-block [&_.cw-im-composer_img.cw-emoji]:h-[1.25em] [&_.cw-im-composer_img.cw-emoji]:w-[1.25em]',
].join(' ')

export const messageInputBase: CwMessageInputLayoutClasses = {
  root: `cw-message-input relative flex min-h-0 w-full min-w-0 flex-1 flex-col ${APP_PAGE_CHROME_SAFE_BOTTOM_CLASS}`,
  fieldShell: 'flex min-h-0 min-w-0 w-full max-h-full flex-1 flex-col',
  field: messageInputFieldDefault,
  fieldDisabled: 'opacity-50 pointer-events-none',
}

export function resolveMessageInputLayoutClasses(
  fieldLayout: CwMessageInputFieldLayout,
): CwMessageInputLayoutClasses {
  if (fieldLayout === 'workspace' || fieldLayout === 'workspaceInline') {
    return {
      ...messageInputBase,
      root: 'cw-message-input relative flex min-h-0 w-full min-w-0 flex-col',
      fieldShell: 'flex min-h-0 min-w-0 w-full flex-col',
      field:
        fieldLayout === 'workspaceInline'
          ? messageInputWorkspaceInlineFieldClass
          : messageInputWorkspaceFieldClass,
    }
  }
  if (fieldLayout === 'mobileCompact') {
    return {
      ...messageInputBase,
      root: 'cw-message-input relative flex h-full min-h-0 w-full min-w-0 flex-col',
      fieldShell: 'flex min-h-0 min-w-0 h-full w-full flex-1 flex-col',
      field: messageInputMobileCompactFieldClass,
    }
  }
  return messageInputBase
}
