/**
 * 评论通知人选择（React 端）：发布评论时勾选要通知的文档成员。
 *
 * 只做勾选交互，选中的 id 存在控制器草稿里，提交时由服务端发通知；
 * 没有 id 的成员（例如仅用于 @ 的展示名）不参与勾选。
 */
import { useState } from 'react'
import type { BsDocumentCommentMember } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentCommentNotifyPickerProps {
  /** 文档成员（带 id 的才可勾选） */
  members?: BsDocumentCommentMember[]
  /** 已勾选的通知人 id */
  selected: string[]
  onToggle: (userId: string) => void
}

export function BsDocumentCommentNotifyPicker({
  members,
  selected,
  onToggle,
}: BsDocumentCommentNotifyPickerProps) {
  const t = useCommonDocEditorText()
  const [open, setOpen] = useState(false)

  /** 可勾选成员：必须有 id 才能作为通知对象 */
  const options = (members ?? []).filter(
    (member): member is BsDocumentCommentMember & { id: string } => Boolean(member.id),
  )
  if (!options.length) return null

  /** 已勾选成员的显示名：直接展示名字，不额外维护「已选 n 人」文案 */
  const selectedNames = options
    .filter((member) => selected.includes(member.id))
    .map((member) => member.name)

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-expanded={open}
        data-role="comment-notify-picker"
        className="inline-flex h-6 max-w-full items-center gap-1 rounded px-1.5 text-[0.6875rem] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="shrink-0">{t('commonDocEditor.commentNotifyLabel')}</span>
        {selectedNames.length ? (
          <span className="truncate text-[var(--text-color-primary)]">
            {selectedNames.join(', ')}
          </span>
        ) : null}
        <span aria-hidden="true">▾</span>
      </button>

      {open ? (
        <div className="absolute bottom-full left-0 mb-1 max-h-48 w-52 overflow-auto rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1 shadow-md">
          {options.map((member) => (
            <label
              key={member.id}
              className="flex w-full cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
            >
              <input
                type="checkbox"
                className="accent-[var(--brand-color-6)]"
                checked={selected.includes(member.id)}
                onChange={() => onToggle(member.id)}
              />
              {member.avatar ? (
                <img src={member.avatar} alt="" className="h-4 w-4 rounded-full object-cover" />
              ) : null}
              <span className="truncate">{member.name}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default BsDocumentCommentNotifyPicker
