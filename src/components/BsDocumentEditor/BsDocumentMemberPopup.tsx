import { useEffect, useRef } from 'react'
import { CwAvatar } from '../CwAvatar/CwAvatar'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import type { BsDocumentMemberFeed } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'

/**
 * 成员弹层内容：标题 + 成员列表。
 * 列表滚到底时调用宿主的 `feed.loadMore`，实现无限滚动分页；
 * 组件库自己不缓存数据，也不关心接口形状。
 */
export function BsDocumentMemberPopup({
  feed,
  title,
  subtitle,
}: {
  feed: BsDocumentMemberFeed
  title: string
  subtitle?: string
}) {
  const t = useCommonDocEditorText()
  const listRef = useRef<HTMLDivElement | null>(null)

  /** 滚到底前 32px 触发下一页，避免用户必须精确滑到最底 */
  function onScroll() {
    const el = listRef.current
    if (!el || feed.loading) return
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 32) return
    void feed.loadMore?.()
  }

  /**
   * 一页没撑满列表时没有滚动条，用户无法靠滚动触发下一页：
   * 渲染后若内容高度不足容器就继续拉，直到出现滚动条或没有更多。
   */
  useEffect(() => {
    const el = listRef.current
    if (!el || feed.loading || !feed.hasMore) return
    if (el.scrollHeight > el.clientHeight + 8) return
    void feed.loadMore?.()
  }, [feed, feed.items.length, feed.hasMore, feed.loading])

  function roleLabelOf(role?: string): string {
    if (!role) return ''
    if (role === 'owner') return t('commonDocEditor.docHeaderRoleOwner')
    if (role === 'editor') return t('commonDocEditor.docHeaderRoleEditor')
    if (role === 'reader') return t('commonDocEditor.docHeaderRoleReader')
    return role
  }

  return (
    <div className="flex w-full flex-col overflow-hidden" role="dialog" aria-label={title}>
      <div className="flex flex-col gap-0.5 px-3 pb-1.5 pt-2.5">
        <div className="text-[0.8125rem] font-semibold leading-5 text-[var(--text-color-primary)]">
          {title}
        </div>
        {subtitle ? (
          <div className="text-[0.6875rem] leading-4 text-[var(--text-color-secondary)]">
            {subtitle}
          </div>
        ) : null}
      </div>
      <div
        ref={listRef}
        className="flex max-h-[18rem] flex-col overflow-auto px-1 pb-1"
        onScroll={onScroll}
      >
        {feed.items.map((member) => {
          const roleLabel = roleLabelOf(member.role)
          return (
            <div
              key={member.userId || member.name}
              className="flex items-center gap-2 rounded-lg px-1.5 py-1"
            >
              <CwAvatar
                src={member.avatar || undefined}
                fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
                text={member.name}
                size={2}
              />
              <div className="flex min-w-0 flex-1 flex-col justify-center">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-[0.8125rem] font-medium leading-5 text-[var(--text-color-primary)]">
                    {member.name}
                  </span>
                  {roleLabel ? (
                    <span className="shrink-0 rounded-sm border border-[var(--border-color)] px-1 text-[0.625rem] leading-4 text-[var(--text-color-secondary)]">
                      {roleLabel}
                    </span>
                  ) : null}
                </div>
                {member.org ? (
                  <div className="truncate text-[0.6875rem] leading-4 text-[var(--text-color-secondary)]">
                    {member.org}
                  </div>
                ) : null}
              </div>
            </div>
          )
        })}
        {feed.loading ? (
          <div className="flex items-center justify-center py-2 text-[0.6875rem] leading-4 text-[var(--text-color-secondary)]">
            {t('commonDocEditor.docHeaderMemberLoading')}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default BsDocumentMemberPopup
