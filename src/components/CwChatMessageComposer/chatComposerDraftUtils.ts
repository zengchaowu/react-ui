import type { CwChatMessageComposerHandle } from './types'
import { composerDraftPlainPreview } from '@zengchaowu/shared/functions/im/imComposerDraft'

export function readComposerDraftHtml(
  composer: CwChatMessageComposerHandle | null | undefined,
): string {
  if (!composer) return ''
  const html = composer.getMessageInputRef()?.getHTML?.()?.trim() ?? ''
  return html
}

export function writeComposerDraftHtml(
  composer: CwChatMessageComposerHandle | null | undefined,
  html: string,
): void {
  if (!composer) return
  const input = composer.getMessageInputRef()
  const editor = input?.getEditor?.()
  const normalized = html.trim()
  if (editor?.commands?.setContent) {
    editor.commands.setContent(normalized || '', false)
    return
  }
  if (!normalized) return
  const plain = composerDraftPlainPreview(normalized)
  if (plain) composer.insertText(plain)
}