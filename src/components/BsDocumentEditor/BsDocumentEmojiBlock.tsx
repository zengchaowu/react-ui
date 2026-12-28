/**
 * 表情节点视图：行内 atom，点开小选择器换一个表情。
 *
 * 模型里只有 unicode 字符，候选清单复用组件库内置的评论表情表；
 * 刚插入的空表情自动展开选择器，取消且仍为空时把节点整个删掉。
 */
import { useState } from 'react'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { docEmojiValue } from '@zengchaowu/shared/functions/editor/doc/docEmoji'
import { DOC_COMMENT_EMOJIS } from '@zengchaowu/ui-shared/components/BsDocumentEditor/comment/docCommentEmojis'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useBsDocumentEditorContext } from './context'

export interface BsDocumentEmojiBlockProps {
  node: DocNode
  path: number[]
  inline?: boolean
  atomStart?: number
  selected?: boolean
}

export function BsDocumentEmojiBlock({ node, path, atomStart, selected }: BsDocumentEmojiBlockProps) {
  const t = useCommonDocEditorText()
  const ctx = useBsDocumentEditorContext()

  const value = docEmojiValue(node)
  const pathKey = docPathKey(path)
  /** 刚插入的空表情直接展开选择器，省一次点击 */
  const [open, setOpen] = useState(() => !value && !ctx.readonly)

  function toggle() {
    if (ctx.readonly) return
    setOpen((prev) => !prev)
  }

  function pick(emoji: string) {
    setOpen(false)
    ctx.controller.execute({ type: 'setNodeAttrs', path, attrs: { emoji } })
  }

  /** 删除表情：行内 atom 按块内偏移 atomStart..+1 删掉 */
  function remove() {
    setOpen(false)
    const start = atomStart ?? 0
    const blockPath = path.slice(0, -1)
    ctx.controller.execute({
      type: 'deleteRange',
      selection: {
        anchor: { path: blockPath, offset: start },
        head: { path: blockPath, offset: start + 1 },
      },
    })
  }

  /** 取消：已有表情就只收起面板，空表情直接删掉，避免留下空 atom */
  function cancel() {
    if (value) {
      setOpen(false)
      return
    }
    remove()
  }

  return (
    <span
      data-doc-path={pathKey}
      className={`bs-doc-emoji relative inline-flex items-center${
        selected ? ' rounded bg-[var(--button-brand-tint-active-bg)]' : ''
      }`}
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault()
        event.stopPropagation()
        toggle()
      }}
    >
      <span className="text-[length:var(--font-size-body)]">{value || '🙂'}</span>

      {/* 选择器：脱离正文排版，点任意表情替换，取消 / 删除收尾 */}
      {open ? (
        <span
          className="absolute left-0 top-full z-[var(--z-index-float)] mt-1 flex w-[248px] flex-col gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-component)] p-1.5 shadow-lg"
          contentEditable={false}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          <span className="flex flex-wrap gap-0.5">
            {DOC_COMMENT_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="flex h-7 w-7 items-center justify-center rounded text-base hover:bg-[var(--bg-color-component-hover)]"
                onClick={() => pick(emoji)}
              >
                {emoji}
              </button>
            ))}
          </span>
          <span className="flex items-center justify-end gap-2">
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
              onClick={cancel}
            >
              {t('commonDocEditor.emojiCancel')}
            </button>
            <button
              type="button"
              className="rounded px-2 py-1 text-[length:var(--font-size-caption)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--danger-color-6)]"
              onClick={remove}
            >
              {t('commonDocEditor.emojiDelete')}
            </button>
          </span>
        </span>
      ) : null}
    </span>
  )
}

export default BsDocumentEmojiBlock
