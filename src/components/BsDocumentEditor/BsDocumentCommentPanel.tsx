/**
 * 右侧评论（批注）面板（React 端）。
 *
 * 全部状态与动作都在 ui-shared 的 `DocCommentController` 里，
 * 这里只做渲染；点击线程通过 `onLocate` 交给编辑器滚动定位，与 Vue 端同构。
 */
import { useState } from 'react'
import type {
  BsDocumentCommentMember,
  DocCommentController,
  DocCommentSnapshot,
  DocCommentThread,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'

export interface BsDocumentCommentPanelProps {
  controller: DocCommentController
  snapshot: DocCommentSnapshot
  /** @成员候选（文档成员） */
  members?: BsDocumentCommentMember[]
  readonly?: boolean
  /** 当前用户 id：用于「可删除 / 可解决」判定 */
  currentUserId?: string | null
  onClose: () => void
  onLocate: (threadId: string) => void
}

/** 一条评论的时间：按浏览器本地格式展示，避免再引入一套时间文案 */
function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

export function BsDocumentCommentPanel({
  controller,
  snapshot,
  members,
  readonly,
  onClose,
  onLocate,
}: BsDocumentCommentPanelProps) {
  const t = useCommonDocEditorText()
  const [mentionOpen, setMentionOpen] = useState(false)

  const rootDraft = snapshot.draft && !snapshot.draft.parentId ? snapshot.draft : null
  const replyThreadId = snapshot.draft?.parentId ?? null

  const canModify = (authorId: string) => controller.canModify({ authorId })

  const onDraftInput = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    controller.setDraftBody(event.target.value)
  }

  /** Enter 提交、Shift+Enter 换行 */
  const onDraftKeydown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    event.preventDefault()
    void controller.submitDraft()
  }

  const onSelectThread = (thread: DocCommentThread) => {
    controller.select(thread.id)
    onLocate(thread.id)
  }

  const insertMention = (name: string) => {
    setMentionOpen(false)
    controller.insertMention(name)
  }

  const textareaClass =
    'w-full resize-none rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1.5 text-xs text-[var(--text-color-primary)] outline-none'
  const submitClass =
    'rounded bg-[var(--brand-color-6)] px-2 py-1 text-xs text-[var(--text-color-anti)] disabled:opacity-50'
  const ghostClass =
    'rounded px-2 py-1 text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]'
  const linkButtonClass = 'hover:text-[var(--text-color-primary)]'

  return (
    <aside
      className="bs-doc-comment-panel absolute bottom-0 right-0 top-0 z-[var(--z-index-sticky)] flex w-[20rem] max-w-[85%] flex-col border-l border-[var(--border-color)] bg-[var(--bg-color-container)]"
      aria-label={t('commonDocEditor.commentTitle')}
    >
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-color)] px-3">
        <span className="text-sm font-semibold text-[var(--text-color-primary)]">
          {t('commonDocEditor.commentTitle')}
          {snapshot.unresolved ? (
            <span className="ml-1 text-xs font-normal text-[var(--text-color-secondary)]">
              {snapshot.unresolved}
            </span>
          ) : null}
        </span>
        <button
          type="button"
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
          aria-label={t('commonDocEditor.commentClose')}
          title={t('commonDocEditor.commentClose')}
          onClick={onClose}
        >
          ×
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-3 py-2">
        {snapshot.loading ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.commentLoading')}
          </p>
        ) : !snapshot.threads.length ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.commentEmpty')}
          </p>
        ) : null}

        {snapshot.threads.map((thread) => (
          <div
            key={thread.id}
            className={`mb-3 rounded-md border border-[var(--border-color)] p-2 transition-colors${
              snapshot.activeId === thread.id ? ' bg-[var(--bg-color-secondarycontainer)]' : ''
            }`}
          >
            <button
              type="button"
              className={`mb-1 block w-full truncate border-l-2 border-[var(--brand-color-6)] pl-2 text-left text-xs text-[var(--text-color-secondary)] ${
                thread.anchor ? linkButtonClass : 'opacity-60'
              }`}
              title={thread.anchor ? thread.quote : t('commonDocEditor.commentAnchorLost')}
              onClick={() => onSelectThread(thread)}
            >
              {thread.anchor ? thread.quote : t('commonDocEditor.commentAnchorLost')}
            </button>

            <div className="text-[0.8125rem] leading-5 text-[var(--text-color-primary)]">
              <span className="mr-1 font-medium">{thread.authorName}</span>
              <span className="whitespace-pre-wrap">{thread.body}</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[0.6875rem] text-[var(--text-color-secondary)]">
              <span>{formatTime(thread.createdAt)}</span>
              {thread.resolved ? <span>{t('commonDocEditor.commentResolved')}</span> : null}
              {!readonly ? (
                <button type="button" className={linkButtonClass} onClick={() => controller.startReply(thread.id)}>
                  {t('commonDocEditor.commentReply')}
                </button>
              ) : null}
              {!readonly && canModify(thread.authorId) ? (
                <button
                  type="button"
                  className={linkButtonClass}
                  onClick={() => controller.setResolved(thread.id, !thread.resolved)}
                >
                  {thread.resolved
                    ? t('commonDocEditor.commentReopen')
                    : t('commonDocEditor.commentResolve')}
                </button>
              ) : null}
              {!readonly && canModify(thread.authorId) ? (
                <button
                  type="button"
                  className={linkButtonClass}
                  onClick={() => controller.removeComment(thread.id)}
                >
                  {t('commonDocEditor.commentDelete')}
                </button>
              ) : null}
            </div>

            {thread.replies.map((reply) => (
              <div
                key={reply.id}
                className="mt-2 border-t border-[var(--border-color)] pt-1.5 text-[0.8125rem] leading-5"
              >
                <div className="text-[var(--text-color-primary)]">
                  <span className="mr-1 font-medium">{reply.authorName}</span>
                  <span className="whitespace-pre-wrap">{reply.body}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[0.6875rem] text-[var(--text-color-secondary)]">
                  <span>{formatTime(reply.createdAt)}</span>
                  {!readonly && canModify(reply.authorId) ? (
                    <button
                      type="button"
                      className={linkButtonClass}
                      onClick={() => controller.removeComment(reply.id)}
                    >
                      {t('commonDocEditor.commentDelete')}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}

            {replyThreadId === thread.id && snapshot.draft ? (
              <div className="mt-2">
                <textarea
                  className={`h-16 ${textareaClass}`}
                  value={snapshot.draft.body}
                  placeholder={t('commonDocEditor.commentReplyPlaceholder')}
                  onChange={onDraftInput}
                  onKeyDown={onDraftKeydown}
                />
                <div className="mt-1 flex justify-end gap-2">
                  <button type="button" className={ghostClass} onClick={() => controller.cancelDraft()}>
                    {t('commonDocEditor.commentCancel')}
                  </button>
                  <button
                    type="button"
                    className={submitClass}
                    disabled={snapshot.submitting || !snapshot.draft.body.trim()}
                    onClick={() => void controller.submitDraft()}
                  >
                    {t('commonDocEditor.commentSubmit')}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {rootDraft ? (
        <footer className="shrink-0 border-t border-[var(--border-color)] p-2">
          {rootDraft.anchor ? (
            <p className="mb-1 truncate border-l-2 border-[var(--brand-color-6)] pl-2 text-xs text-[var(--text-color-secondary)]">
              {rootDraft.anchor.quote}
            </p>
          ) : null}
          <textarea
            className={`h-20 ${textareaClass}`}
            value={rootDraft.body}
            placeholder={t('commonDocEditor.commentPlaceholder')}
            onChange={onDraftInput}
            onKeyDown={onDraftKeydown}
          />
          <div className="mt-1 flex items-center justify-between">
            <div className="relative">
              <button
                type="button"
                className={ghostClass}
                disabled={!members?.length}
                onClick={() => setMentionOpen((open) => !open)}
              >
                @
              </button>
              {mentionOpen && members?.length ? (
                <div className="absolute bottom-full left-0 mb-1 max-h-40 w-48 overflow-auto rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1 shadow-md">
                  {members.map((member) => (
                    <button
                      key={member.name}
                      type="button"
                      className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                      onClick={() => insertMention(member.name)}
                    >
                      {member.avatar ? (
                        <img src={member.avatar} alt="" className="h-4 w-4 rounded-full object-cover" />
                      ) : null}
                      <span className="truncate">{member.name}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button type="button" className={ghostClass} onClick={() => controller.cancelDraft()}>
                {t('commonDocEditor.commentCancel')}
              </button>
              <button
                type="button"
                className={submitClass}
                disabled={snapshot.submitting || !rootDraft.body.trim()}
                onClick={() => void controller.submitDraft()}
              >
                <DocToolbarIcon name="comment" className="mr-0.5 inline" />
                {t('commonDocEditor.commentSubmit')}
              </button>
            </div>
          </div>
        </footer>
      ) : null}

      {snapshot.error ? (
        <p className="shrink-0 border-t border-[var(--border-color)] px-3 py-1.5 text-xs text-[var(--text-color-error)]">
          {t('commonDocEditor.commentFailed')}
        </p>
      ) : null}
    </aside>
  )
}

export default BsDocumentCommentPanel
