import { useCallback, useEffect, useMemo, useState } from 'react'
import { bindDeferredEmojiImages } from '@zengchaowu/ui-shared/utils/bindDeferredEmojiImages'
import { groupAiChatSessionsForSidebar } from '@zengchaowu/shared/functions/ai/groupAiChatSessionsForSidebar'
import {
  aiChatSessionTitleToDisplayHtml,
  aiChatSessionTitleToDisplayPlainText,
} from '@zengchaowu/shared/functions/im/imAiChatSessionTitle'
import CwDiv, { type CwDivHandle } from '../CwDiv/CwDiv'
import CwEmptyState from '../CwEmptyState/CwEmptyState'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import BsAiChatSessionListHeader from '../BsAiChatSessionListHeader/BsAiChatSessionListHeader'
import BsAiChatSessionListFooter from '../BsAiChatSessionListFooter/BsAiChatSessionListFooter'
import type { AiChatSessionListActions, AiChatSessionView } from './types'
import { useAiChatListText as useCwText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSessionListPanelProps {
  sessions: AiChatSessionView[]
  activeSessionId: string | null
  listLoading?: boolean
  sessionListActions: AiChatSessionListActions
  /** sheet 抽屉内隐藏收起侧栏 */
  variant?: 'aside' | 'sheet'
  /** 标题 HTML 化所需的环境（emoji / 消息摘要规则，宿主注入） */
  titleHtmlEnv: Parameters<typeof aiChatSessionTitleToDisplayHtml>[1]
  /** 账户区展示 */
  displayName: string
  loggedIn: boolean
  userLoading: boolean
  avatar?: string | null
  /** 桌面客户端下载入口 */
  showDesktopClientDownload: boolean
  desktopClientDownloadBusy: boolean
  desktopClientDownloadLabel: string
  /** 宿主动作 */
  openSearch: (onSelect: (sessionId: string) => void) => void
  openSystemSettings: () => void
  openWelfare: () => void
  promptLogin: () => Promise<boolean>
  refreshCurrentUser: () => Promise<unknown>
  refreshPoints: () => Promise<unknown>
  downloadDesktopClient: () => void

  /** 等价 Vue `@select` */
  onSelect?: (id: string) => void
  /** 等价 Vue `@create` */
  onCreate?: () => void
  /** 等价 Vue `@collapse` */
  onCollapse?: () => void
}

const iconBtnClass =
  'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]'

/** AI 对话会话列表：多选顶栏 / 分组会话 / 账户区 */
export default function BsAiChatSessionListPanel({
  sessions,
  activeSessionId,
  listLoading = false,
  sessionListActions,
  variant = 'aside',
  titleHtmlEnv,
  displayName,
  loggedIn,
  userLoading,
  avatar,
  showDesktopClientDownload,
  desktopClientDownloadBusy,
  desktopClientDownloadLabel,
  openSearch,
  openSystemSettings,
  openWelfare,
  promptLogin,
  refreshCurrentUser,
  refreshPoints,
  downloadDesktopClient,
  onSelect,
  onCreate,
  onCollapse,
}: BsAiChatSessionListPanelProps) {
  const t = useCwText()

  const {
    sessionSelectionActive,
    selectedSessionIds,
    isAllSessionsSelected,
    isSessionPinned,
    exitSessionSelection,
    toggleSelectAllSessions,
    batchDeleteSelectedSessions,
    onSessionListContextMenu,
  } = sessionListActions

  const selectedCount = selectedSessionIds.length
  const showChrome = !sessionSelectionActive

  const desktopClientDownloadAriaLabel = t('aiChatList.sessionList.downloadClientAria', {
    name: desktopClientDownloadLabel,
  })

  const sessionGroups = useMemo(
    () => groupAiChatSessionsForSidebar(sessions, (id) => isSessionPinned(id)),
    [sessions, isSessionPinned],
  )

  function isSelected(id: string) {
    return selectedSessionIds.includes(id)
  }

  function onRowClick(s: AiChatSessionView) {
    if (sessionSelectionActive) {
      sessionListActions.toggleSessionSelected(s.id)
      return
    }
    onSelect?.(s.id)
  }

  function handleSearch() {
    // 窄屏下搜索入口在展开的侧栏内，栈滑入动画会与侧栏位移叠加错乱：直出不播转场
    openSearch((sessionId) => onSelect?.(sessionId))
  }

  function handleCollapseClick() {
    onCollapse?.()
  }

  function handleWelfareClick() {
    openWelfare()
  }

  async function handleUserAreaClick() {
    if (loggedIn) {
      openSystemSettings()
      return
    }
    const ok = await promptLogin()
    if (ok) {
      await refreshCurrentUser()
      await refreshPoints()
    }
  }

  /** 会话列表视口（emoji 摘要懒加载用） */
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null)
  const cwDivRef = useCallback((node: CwDivHandle | null) => {
    setScrollRoot(node?.viewport ?? null)
  }, [])

  useEffect(() => {
    return bindDeferredEmojiImages(scrollRoot)
  }, [scrollRoot, sessions])

  useEffect(() => {
    void refreshPoints()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      className={[
        'ai-chat-session-list flex h-full min-h-0 flex-col',
        variant === 'sheet'
          ? 'bg-[var(--bg-color-container)]'
          : 'bg-[var(--bg-color-secondarycontainer)]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* 多选顶栏 */}
      {sessionSelectionActive ? (
        <div className="flex min-h-[3.25rem] shrink-0 items-center gap-2 px-3 py-2">
          <button
            type="button"
            className="shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-sm text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
            onClick={() => exitSessionSelection()}
          >
            {t('aiChatList.common.cancel')}
          </button>
          <div className="ml-auto flex shrink-0 items-center">
            <button
              type="button"
              className="whitespace-nowrap rounded-md px-2 py-1 text-sm text-[var(--brand-color-6)] hover:bg-[var(--bg-color-component-hover)]"
              onClick={() => toggleSelectAllSessions()}
            >
              {isAllSessionsSelected
                ? t('aiChatList.sessionList.unselectAll')
                : t('aiChatList.sessionList.selectAll')}
            </button>
            {selectedCount > 0 ? (
              <button
                type="button"
                className="whitespace-nowrap rounded-md px-2 py-1 text-sm text-[var(--error-color-6)] hover:bg-[var(--bg-color-component-hover)]"
                onClick={() => batchDeleteSelectedSessions()}
              >
                {t('aiChatList.common.delete')}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <BsAiChatSessionListHeader
          variant={variant}
          iconBtnClass={iconBtnClass}
          onWelfare={handleWelfareClick}
          onSearch={handleSearch}
          onCollapse={handleCollapseClick}
          onCreate={() => onCreate?.()}
        />
      )}

      {listLoading ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <CwLoading type="spinner" size="small" />
        </div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {sessionGroups.length > 0 ? (
            <CwDiv
              ref={cwDivRef}
              className="min-h-0 w-full flex-1"
              contentClass="px-2 pb-2"
              onContextMenu={(event) =>
                onSessionListContextMenu(event.nativeEvent)
              }
            >
              {sessionGroups.map((group) => (
                <section key={group.key} className="mb-3 last:mb-0">
                  <h3 className="m-0 px-2 pb-1.5 pt-1 text-xs font-normal text-[var(--text-color-placeholder)]">
                    {group.label}
                  </h3>
                  <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                    {group.sessions.map((s) => (
                      <li
                        key={s.id}
                        data-ai-chat-session-id={s.id}
                        className={[
                          'relative flex min-w-0 cursor-pointer select-none items-center gap-2 rounded-lg px-2 py-2 text-sm text-[var(--text-color-primary)] [-webkit-touch-callout:none] hover:bg-[var(--bg-color-component-hover)]',
                          ((!sessionSelectionActive && activeSessionId === s.id) ||
                            (sessionSelectionActive && isSelected(s.id))) &&
                            'bg-[var(--bg-color-component-hover)]',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => onRowClick(s)}
                      >
                        {sessionSelectionActive ? (
                          <span
                            className="flex shrink-0 items-center justify-center"
                            aria-hidden="true"
                          >
                            <CwIcon
                              name={
                                isSelected(s.id)
                                  ? 'common--status--checkbox-filled'
                                  : 'common--status--checkbox-line'
                              }
                              prefix="icon"
                              size={1.125}
                              className="leading-none"
                            />
                          </span>
                        ) : null}
                        <span
                          className="flex min-w-0 flex-1 select-none items-center overflow-hidden [-webkit-touch-callout:none]"
                          title={aiChatSessionTitleToDisplayPlainText(s.title)}
                        >
                          {isSessionPinned(s.id) ? (
                            <CwIcon
                              name="chat--session--pin-line"
                              prefix="icon"
                              size={0.875}
                              className="mr-1 inline-flex shrink-0 align-[-0.15em] text-[var(--brand-color-6)]"
                            />
                          ) : null}
                          <span
                            className="ai-chat-session-list-title min-w-0 truncate"
                            dangerouslySetInnerHTML={{
                              __html: aiChatSessionTitleToDisplayHtml(s.title, titleHtmlEnv),
                            }}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </CwDiv>
          ) : (
            <div className="flex flex-1 items-center justify-center px-2 pb-2">
              <CwEmptyState
                size="small"
                appearance="compact"
                texts={{ defaultMessage: t('aiChatList.sessionList.empty') }}
              />
            </div>
          )}
        </div>
      )}

      {showChrome ? (
        <BsAiChatSessionListFooter
          displayName={displayName}
          loggedIn={loggedIn}
          userLoading={userLoading}
          avatar={avatar ?? undefined}
          showDesktopClientDownload={showDesktopClientDownload}
          desktopClientDownloadBusy={desktopClientDownloadBusy}
          desktopClientDownloadAriaLabel={desktopClientDownloadAriaLabel}
          iconBtnClass={iconBtnClass}
          onUserClick={handleUserAreaClick}
          onDownload={downloadDesktopClient}
          onSettings={() => openSystemSettings()}
        />
      ) : null}
    </div>
  )
}