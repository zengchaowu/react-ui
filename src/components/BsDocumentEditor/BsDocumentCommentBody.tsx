/**
 * 评论正文渲染（React 端）：按 Markdown 图片语法把正文拆成「文字 / 图片」片段。
 *
 * 正文本身是纯文本（后端没有图片字段），插入的图片写成 `![名称](url)`，
 * 这里只做切分渲染，解析逻辑在 `@zengchaowu/shared` 的 `parseDocCommentBody`。
 */
import { useMemo } from 'react'
import { parseDocCommentBody } from '@zengchaowu/shared/functions/editor/doc/docComments'

export interface BsDocumentCommentBodyProps {
  /** 评论正文（可能含 `![名称](url)` 图片片段） */
  body: string
  className?: string
}

export function BsDocumentCommentBody({ body, className }: BsDocumentCommentBodyProps) {
  const segments = useMemo(() => parseDocCommentBody(body), [body])

  return (
    <div
      className={`whitespace-pre-wrap text-[0.8125rem] leading-5 text-[var(--text-color-primary)]${
        className ? ` ${className}` : ''
      }`}
    >
      {segments.map((segment, index) =>
        segment.type === 'image' ? (
          <img
            key={index}
            src={segment.url}
            alt={segment.alt}
            loading="lazy"
            className="my-1 max-h-40 max-w-full rounded border border-[var(--border-color)] object-contain"
          />
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </div>
  )
}

export default BsDocumentCommentBody
