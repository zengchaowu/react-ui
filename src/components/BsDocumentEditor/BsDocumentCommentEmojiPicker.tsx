/**
 * 评论表情选择（React 端）：插入 unicode 表情到草稿正文。
 *
 * 表情只作为普通字符写进正文，不需要图片资源，中英文用户名混排也不会破坏结构。
 */
import { useState } from 'react'
import { DOC_COMMENT_EMOJIS } from '@zengchaowu/ui-shared/components/BsDocumentEditor/comment/docCommentEmojis'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentCommentEmojiPickerProps {
  onPick: (emoji: string) => void
}

export function BsDocumentCommentEmojiPicker({ onPick }: BsDocumentCommentEmojiPickerProps) {
  const t = useCommonDocEditorText()
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('commonDocEditor.commentEmoji')}
        title={t('commonDocEditor.commentEmoji')}
        data-role="comment-emoji"
        className="inline-flex h-6 w-6 items-center justify-center rounded text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
        onClick={() => setOpen((value) => !value)}
      >
        🙂
      </button>

      {open ? (
        <div className="absolute bottom-full left-0 mb-1 flex w-56 flex-wrap gap-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1.5 shadow-md">
          {DOC_COMMENT_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="flex h-7 w-7 items-center justify-center rounded text-base hover:bg-[var(--bg-color-component-hover)]"
              onClick={() => {
                setOpen(false)
                onPick(emoji)
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default BsDocumentCommentEmojiPicker
