/**
 * 右侧评论（批注）面板（React 端）。
 *
 * 全部状态与动作都在 ui-shared 的 `DocCommentController` 里，
 * 这里只做渲染；点击线程通过 `onLocate` 交给编辑器滚动定位，与 Vue 端同构。
 *
 * 卡片纵向位置跟随正文锚点：测量与排序由 `useDocAnchoredCards` 负责，
 * 间距换算在 ui-shared 的 `layoutDocAnchoredCards`。
 */
import { useMemo, useRef, useState } from 'react'
import type {
  BsDocumentCommentMember,
  DocCommentController,
  DocCommentSnapshot,
  DocCommentThread,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { DOC_COMMENT_IMAGE_MAX_BYTES } from '@zengchaowu/ui-shared/components/BsDocumentEditor/comment/docCommentEmojis'
import {
  isDocImageCommentAnchor,
  parseDocCommentBody,
  removeDocCommentImage,
} from '@zengchaowu/shared/functions/editor/doc/docComments'
import type { DocCommentAnchor } from '@zengchaowu/shared/functions/editor/doc/docComments'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useDocAnchoredCards } from './useDocAnchoredCards'
import { BsDocumentCommentNotifyPicker } from './BsDocumentCommentNotifyPicker'
import { BsDocumentCommentEmojiPicker } from './BsDocumentCommentEmojiPicker'
import { BsDocumentCommentBody } from './BsDocumentCommentBody'
import { DocToolbarIcon } from './DocToolbarIcon'
import { DocGlyphIcon } from './DocGlyphIcon'

export interface BsDocumentCommentPanelProps {
  controller: DocCommentController
  snapshot: DocCommentSnapshot
  /** @成员候选（文档成员） */
  members?: BsDocumentCommentMember[]
  readonly?: boolean
  /** 当前用户 id：用于「可删除 / 可解决」判定 */
  currentUserId?: string | null
  /** 线程 id → 正文锚点的视口纵坐标：卡片按它对齐被评论的位置 */
  anchors?: Record<string, number>
  onLocate: (threadId: string) => void
}

/** 一条评论的时间：按浏览器本地格式展示，避免再引入一套时间文案 */
function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

/** 图片评论的结构化目标（缩略图 src / alt）；非图片评论或锚点缺失时返回 null */
function imageTargetOf(anchor: DocCommentAnchor | null | undefined) {
  return isDocImageCommentAnchor(anchor) ? anchor.target : null
}

/** 图片评论缩略图：地址失效 / 跨域加载失败时降级为图片字形，不展示裂图 */
function CommentImageThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded border border-[var(--border-color)] bg-[var(--bg-color-container)]">
      {failed || !src ? (
        <DocGlyphIcon name="image-comment" size={14} />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  )
}

export function BsDocumentCommentPanel({
  controller,
  snapshot,
  members,
  readonly,
  anchors,
  onLocate,
}: BsDocumentCommentPanelProps) {
  const t = useCommonDocEditorText()
  const [mentionOpen, setMentionOpen] = useState<string | null>(null)
  /** 隐藏的图片选择框：同一时刻只有一份草稿，两个输入框共用这一个 input */
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  /** 图片被拒的提示：只在本地展示，不写进草稿 */
  const [imageError, setImageError] = useState<'too-large' | null>(null)

  /** 卡片按正文锚点纵向对齐：正文里靠上的评论排在前面 */
  const {
    listRef,
    orderedItems: orderedThreads,
    cardSpacers,
    setCardRef,
  } = useDocAnchoredCards<DocCommentThread>({
    items: snapshot.threads,
    getId: (thread) => thread.id,
    anchors,
  })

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
    setMentionOpen(null)
    controller.insertMention(name)
  }

  /** 头像缺失时的首字占位 */
  const initialOf = (name: string) => name.trim().slice(0, 1) || '?'

  const pickImage = () => imageInputRef.current?.click()

  /** 草稿里已插入的图片：输入框上方展示缩略图，不必对着长 URL 编辑 */
  const draftImages = useMemo(
    () =>
      parseDocCommentBody(snapshot.draft?.body ?? '').flatMap((segment) =>
        segment.type === 'image'
          ? [{ url: segment.url, alt: segment.alt, raw: segment.raw }]
          : [],
      ),
    [snapshot.draft?.body],
  )

  const removeImage = (raw: string) => {
    controller.setDraftBody(removeDocCommentImage(snapshot.draft?.body ?? '', raw))
  }

  const onImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    // 取完就清空，否则同一个文件第二次选不会触发 change
    input.value = ''
    if (!file) return
    if (file.size > DOC_COMMENT_IMAGE_MAX_BYTES) {
      setImageError('too-large')
      return
    }
    setImageError(null)
    await controller.addImage(file)
  }

  const textareaClass =
    'w-full resize-none bg-transparent text-xs leading-5 text-[var(--text-color-primary)] outline-none'
  const submitClass =
    'rounded bg-[var(--brand-color-6)] px-2 py-1 text-xs text-[var(--text-color-anti)] disabled:opacity-50'
  const ghostClass =
    'rounded px-2 py-1 text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]'
  const linkButtonClass = 'hover:text-[var(--text-color-primary)]'
  const quoteClass =
    'mb-1.5 block w-full truncate rounded border-l-2 border-[var(--brand-color-6)] bg-[var(--bg-color-secondarycontainer)] px-2 py-1 text-left text-xs text-[var(--text-color-secondary)]'
  const mentionButtonClass =
    'inline-flex h-6 w-6 items-center justify-center rounded text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50'
  const sendHintClass = 'truncate text-[0.6875rem] text-[var(--text-color-secondary)]'

  return (
    <div className="bs-doc-comment-panel flex h-full min-h-0 flex-col">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onImageChange}
      />
      <div ref={listRef} className="min-h-0 flex-1 overflow-auto px-3 pb-2 pt-2">
        {snapshot.loading ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.commentLoading')}
          </p>
        ) : !snapshot.threads.length ? (
          <p className="py-6 text-center text-xs text-[var(--text-color-secondary)]">
            {t('commonDocEditor.commentEmpty')}
          </p>
        ) : null}

        {orderedThreads.map((thread) => (
          <article
            key={thread.id}
            ref={setCardRef(thread.id)}
            style={{ marginTop: `${cardSpacers[thread.id] ?? 0}px` }}
            className={`rounded-lg border bg-[var(--bg-color-container)] p-2.5 transition-colors ${
              snapshot.activeId === thread.id
                ? 'border-[var(--brand-color-6)]'
                : 'border-[var(--border-color)]'
            }`}
          >
            {/* 引用被评论的原文：点击定位到正文；图片评论显示缩略图 + alt/文件名 */}
            <button
              type="button"
              className={`${quoteClass} ${thread.anchor ? linkButtonClass : 'opacity-60'}`}
              title={thread.anchor ? thread.quote : t('commonDocEditor.commentAnchorLost')}
              onClick={() => onSelectThread(thread)}
            >
              {imageTargetOf(thread.anchor) ? (
                <span className="flex items-center gap-1.5">
                  <CommentImageThumb
                    src={imageTargetOf(thread.anchor)?.src ?? ''}
                    alt={thread.quote}
                  />
                  <span className="min-w-0 flex-1 truncate">{thread.quote}</span>
                </span>
              ) : thread.anchor ? (
                thread.quote
              ) : (
                t('commonDocEditor.commentAnchorLost')
              )}
            </button>

            <div className="flex gap-2">
              {thread.authorAvatar ? (
                <img
                  src={thread.authorAvatar}
                  alt=""
                  className="h-5 w-5 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color-secondarycontainer)] text-[0.625rem] text-[var(--text-color-secondary)]"
                >
                  {initialOf(thread.authorName)}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[0.6875rem] text-[var(--text-color-secondary)]">
                  <span className="truncate text-xs font-medium text-[var(--text-color-primary)]">
                    {thread.authorName}
                  </span>
                  <span className="shrink-0">{formatTime(thread.createdAt)}</span>
                  {thread.resolved ? (
                    <span className="shrink-0 rounded bg-[var(--bg-color-secondarycontainer)] px-1">
                      {t('commonDocEditor.commentResolved')}
                    </span>
                  ) : null}
                </div>

                <BsDocumentCommentBody body={thread.body} className="mt-0.5" />

                <div className="mt-1 flex items-center gap-3 text-[0.6875rem] text-[var(--text-color-secondary)]">
                  {!readonly ? (
                    <button
                      type="button"
                      className={linkButtonClass}
                      onClick={() => controller.startReply(thread.id)}
                    >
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
              </div>
            </div>

            {/* 回复串：按时间正序，缩进对齐到作者名 */}
            {thread.replies.length ? (
              <div className="mt-2 space-y-2 border-t border-[var(--border-color)] pl-7 pt-2">
                {thread.replies.map((reply) => (
                  <div key={reply.id}>
                    <div className="flex items-center gap-2 text-[0.6875rem] text-[var(--text-color-secondary)]">
                      <span className="truncate text-xs font-medium text-[var(--text-color-primary)]">
                        {reply.authorName}
                      </span>
                      <span className="shrink-0">{formatTime(reply.createdAt)}</span>
                    </div>
                    <BsDocumentCommentBody body={reply.body} className="mt-0.5" />
                    <div className="mt-0.5 flex items-center gap-3 text-[0.6875rem] text-[var(--text-color-secondary)]">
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
              </div>
            ) : null}

            {/* 卡内输入框：只在该线程被回复时出现，样式对齐参考（@ 候选 + 发送提示） */}
            {replyThreadId === thread.id && snapshot.draft ? (
              <div className="mt-2 rounded-md border border-[var(--border-color)] p-1.5">
                {draftImages.length ? (
                  <div className="mb-1 flex flex-wrap gap-1">
                    {draftImages.map((image) => (
                      <div key={image.raw} className="relative">
                        <img
                          src={image.url}
                          alt={image.alt}
                          className="h-14 w-14 rounded border border-[var(--border-color)] object-cover"
                        />
                        <button
                          type="button"
                          aria-label={t('commonDocEditor.commentImageRemove')}
                          title={t('commonDocEditor.commentImageRemove')}
                          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-color-container)] text-[0.625rem] leading-none text-[var(--text-color-secondary)] shadow"
                          onClick={() => removeImage(image.raw)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                <textarea
                  className={`h-14 ${textareaClass}`}
                  value={snapshot.draft.body}
                  placeholder={t('commonDocEditor.commentPlaceholder')}
                  onChange={onDraftInput}
                  onKeyDown={onDraftKeydown}
                />
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1">
                    <div className="relative">
                      <button
                        type="button"
                        className={mentionButtonClass}
                        disabled={!members?.length}
                        title={t('commonDocEditor.commentMembers')}
                        onClick={() =>
                          setMentionOpen((open) => (open === thread.id ? null : thread.id))
                        }
                      >
                        @
                      </button>
                      {mentionOpen === thread.id && members?.length ? (
                        <div className="absolute bottom-full left-0 mb-1 max-h-40 w-48 overflow-auto rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1 shadow-md">
                          {members.map((member) => (
                            <button
                              key={member.name}
                              type="button"
                              className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                              onClick={() => insertMention(member.name)}
                            >
                              {member.avatar ? (
                                <img
                                  src={member.avatar}
                                  alt=""
                                  className="h-4 w-4 rounded-full object-cover"
                                />
                              ) : null}
                              <span className="truncate">{member.name}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <span className={sendHintClass}>
                      {snapshot.imageUploading
                        ? t('commonDocEditor.commentImageUploading')
                        : t('commonDocEditor.commentSendHint')}
                    </span>
                    <BsDocumentCommentEmojiPicker onPick={controller.insertEmoji} />
                    <button
                      type="button"
                      className={mentionButtonClass}
                      disabled={snapshot.imageUploading}
                      aria-label={t('commonDocEditor.commentImage')}
                      title={t('commonDocEditor.commentImage')}
                      data-role="comment-image"
                      onClick={pickImage}
                    >
                      🖼
                    </button>
                    <BsDocumentCommentNotifyPicker
                      members={members}
                      selected={snapshot.draft.notifyUserIds}
                      onToggle={controller.toggleNotifyUser}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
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
              </div>
            ) : null}
          </article>
        ))}
      </div>

      {imageError ? (
        <p className="shrink-0 px-3 pb-1 text-[0.6875rem] text-[var(--error-color-6)]">
          {t('commonDocEditor.commentImageTooLarge')}
        </p>
      ) : null}

      {rootDraft ? (
        <footer className="shrink-0 border-t border-[var(--border-color)] p-2">
          {rootDraft.anchor ? (
            <p className={`${quoteClass} mb-1.5 py-1`}>
              {imageTargetOf(rootDraft.anchor) ? (
                <span className="flex items-center gap-1.5">
                  <CommentImageThumb
                    src={imageTargetOf(rootDraft.anchor)?.src ?? ''}
                    alt={rootDraft.anchor.quote}
                  />
                  <span className="min-w-0 flex-1 truncate">{rootDraft.anchor.quote}</span>
                </span>
              ) : (
                rootDraft.anchor.quote
              )}
            </p>
          ) : null}
          <div className="rounded-md border border-[var(--border-color)] p-1.5">
            {draftImages.length ? (
              <div className="mb-1 flex flex-wrap gap-1">
                {draftImages.map((image) => (
                  <div key={image.raw} className="relative">
                    <img
                      src={image.url}
                      alt={image.alt}
                      className="h-14 w-14 rounded border border-[var(--border-color)] object-cover"
                    />
                    <button
                      type="button"
                      aria-label={t('commonDocEditor.commentImageRemove')}
                      title={t('commonDocEditor.commentImageRemove')}
                      className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-color-container)] text-[0.625rem] leading-none text-[var(--text-color-secondary)] shadow"
                      onClick={() => removeImage(image.raw)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            <textarea
              className={`h-20 ${textareaClass}`}
              value={rootDraft.body}
              placeholder={t('commonDocEditor.commentPlaceholder')}
              onChange={onDraftInput}
              onKeyDown={onDraftKeydown}
            />
            <div className="mt-1 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1">
                <div className="relative">
                  <button
                    type="button"
                    className={mentionButtonClass}
                    disabled={!members?.length}
                    title={t('commonDocEditor.commentMembers')}
                    onClick={() => setMentionOpen((open) => (open === 'root' ? null : 'root'))}
                  >
                    @
                  </button>
                  {mentionOpen === 'root' && members?.length ? (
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
                <span className={sendHintClass}>
                  {snapshot.imageUploading
                    ? t('commonDocEditor.commentImageUploading')
                    : t('commonDocEditor.commentSendHint')}
                </span>
                <BsDocumentCommentEmojiPicker onPick={controller.insertEmoji} />
                <button
                  type="button"
                  className={mentionButtonClass}
                  disabled={snapshot.imageUploading}
                  aria-label={t('commonDocEditor.commentImage')}
                  title={t('commonDocEditor.commentImage')}
                  data-role="comment-image"
                  onClick={pickImage}
                >
                  🖼
                </button>
                <BsDocumentCommentNotifyPicker
                  members={members}
                  selected={rootDraft.notifyUserIds}
                  onToggle={controller.toggleNotifyUser}
                />
              </div>
              <div className="flex shrink-0 items-center gap-1">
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
          </div>
        </footer>
      ) : null}

      {snapshot.error ? (
        <p className="shrink-0 border-t border-[var(--border-color)] px-3 py-1.5 text-xs text-[var(--text-color-error)]">
          {snapshot.error === 'image-upload-failed'
            ? t('commonDocEditor.commentImageUploadFailed')
            : t('commonDocEditor.commentFailed')}
        </p>
      ) : null}
    </div>
  )
}

export default BsDocumentCommentPanel
