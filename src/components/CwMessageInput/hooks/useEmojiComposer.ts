import type { ImComposer } from '@zengchaowu/shared/functions/im/createImComposer'

/**
 * 表情与纯文本插入。
 *
 * 表情图片化在 shared 的输入框内核里完成（`buildImComposerTextNodes`），
 * 这里只负责把宿主的「插入文本」与「粘贴文本」两个入口接到同一处。
 */
export function useEmojiComposer(options: {
  disabled: boolean
  composer: ImComposer
  /** 组件级插入：负责聚焦 + 落光标 */
  insertText: (text: string) => void
}) {
  const { disabled, composer, insertText } = options

  /** 粘贴纯文本（表情自动图片化） */
  function handleTextPasteWithEmoji(text: string): void {
    if (!text || disabled) return
    insertText(text)
  }

  /** 把刚输入 / 粘贴进来的表情字符换成图片 atom */
  function convertEmojiCharsToNodes(): void {
    if (disabled) return
    composer.convertEmoji()
  }

  return { insertText, handleTextPasteWithEmoji, convertEmojiCharsToNodes }
}
