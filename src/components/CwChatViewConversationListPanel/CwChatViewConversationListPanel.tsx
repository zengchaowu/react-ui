import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { forwardRef } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { bindDeferredEmojiImages } from '@zengchaowu/ui-shared/utils/bindDeferredEmojiImages'
import {
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
  CW_GLASS_FROSTED_SHELL_PAD_CLASS,
  resolveCwContextMenuStyles,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import {
  buildChatNavBarClass,
  chatNavBarCircleActionIconStyles,
} from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import { formatImChatConversationListTime } from '@zengchaowu/shared/functions/im/formatImChatConversationListTime'
import { buildImConversationContextMenuItems } from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { authAccessTokenSnapshot } from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import CwButton from '../CwButton/CwButton'
import CwChatConversationCell from '../CwChatConversationCell/CwChatConversationCell'
import type {
  CwChatConversationSwipeAction,
  CwChatConversationSwipeTone,
} from '../CwChatConversationCell/types'
import CwDiv, { type CwDivHandle } from '../CwDiv/CwDiv'
import CwEmptyState from '../CwEmptyState/CwEmptyState'
import CwIcon from '../CwIcon/CwIcon'
import CwInput from '../CwInput/CwInput'
import CwLoading from '../CwLoading/CwLoading'
import CwNavBar from '../CwNavBar/CwNavBar'
import { CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS } from '../CwNavBar'
import CwPopup from '../CwPopup/CwPopup'
import type { CwPopupInstance, PopupPluginFunction } from '../CwPopup/types'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import { useConversationListOverflow } from './useConversationListOverflow'
import type {
  CwChatViewConversationListPanelHandle,
  CwChatViewConversationListPanelProps,
} from './types'

/** 与会话列表右键 glass-frosted 菜单同壳；overflow-visible 以免裁掉气泡箭头 */
const glassContextMenuStyles = resolveCwContextMenuStyles('glass-frosted')
const newConvPopupClass = glassContextMenuStyles.panel.replace(
  /\boverflow-hidden\b/g,
  'overflow-visible',
)
/** 与 CwDropdown / 右键菜单一致：留白与项间距挂在 role=menu 层 */
const newConvMenuClass = CW_GLASS_FROSTED_SHELL_PAD_CLASS
/** 项基类不含 hover，未选中项需另挂 hover tint（与其它 glass 菜单一致） */
const newConvMenuItemClass = [
  glassContextMenuStyles.item,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
].join(' ')
const newConvMenuItemDisabledClass = glassContextMenuStyles.itemDisabled

/** 置顶 / 免打扰角标：比副标题大一级（body），垂直居中 */
const conversationPrefIconStyles = {
  class: 'inline-flex shrink-0 items-center leading-none text-current',
  wrapClass:
    'flex shrink-0 items-center gap-1 [font-size:var(--chat-conversation-list-pref-icon-size)] leading-none text-[var(--chat-conversation-list-pref-icon-fg)]',
  size: 0,
} as const

function swipeToneForConversationMenuKey(key: string): CwChatConversationSwipeTone {
  if (key === 'pin' || key === 'unpin') return 'primary'
  if (key === 'mute' || key === 'unmute') return 'muted'
  if (key === 'remove' || key === 'delete') return 'danger'
  return 'default'
}

/** 会话列表面板：顶栏新建入口 + 会话行（含左滑操作 / 置顶免打扰角标） */
const CwChatViewConversationListPanel = forwardRef<
  CwChatViewConversationListPanelHandle,
  CwChatViewConversationListPanelProps
>(function CwChatViewConversationListPanel(
  {
    conversationListClass,
    conversationListContentClass,
    newConvSubmitting,
    newConvInlinePanel,
    newConvPopupPlugins,
    filteredConversations,
    listLoading = false,
    activeId,
    showActiveSelection,
    extendNavBarUnderStatusBar,
    enableConversationSwipeActions,
    newPeerUserIdInput,
    onNewPeerUserIdInputChange,
    navBarExtraSlot,
    onNewConvPopupVisible,
    onOpenAgentSelect,
    onOpenNewByPeerInputDialog,
    onOpenMemberPickerDialog,
    onCloseInlinePanel,
    onSubmitPeerInputInline,
    onListContextmenu,
    onSelectConversation,
    onConversationSwipeAction,
  },
  ref,
) {
  const t = useCwText()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const cwDivRef = useRef<CwDivHandle | null>(null)
  const newConvPopupRef = useRef<CwPopupInstance | null>(null)
  const [scrollViewport, setScrollViewport] = useState<HTMLElement | null>(null)

  /** 互斥：仅一行保持左滑展开 */
  const [conversationSwipeOpenKey, setConversationSwipeOpenKey] = useState<
    string | null
  >(null)

  const setCwDivInstance = useCallback((node: CwDivHandle | null) => {
    cwDivRef.current = node
    setScrollViewport(node?.viewport ?? null)
  }, [])

  const overflowWatchKey = `${filteredConversations.length}\u0000${
    newConvInlinePanel ?? ''
  }\u0000${conversationListContentClass}`

  const { listHasVerticalOverflow } = useConversationListOverflow({
    scrollRef: cwDivRef,
    rootRef,
    watchKey: overflowWatchKey,
  })

  const conversationListNavBarClass = useMemo(
    () =>
      buildChatNavBarClass(imChatClass.conversationListNavBar, {
        safeTop: extendNavBarUnderStatusBar,
      }),
    [extendNavBarUnderStatusBar],
  )

  const conversationListNavBarInnerClass = useMemo(
    () => (extendNavBarUnderStatusBar ? '' : 'px-2'),
    [extendNavBarUnderStatusBar],
  )

  const emptyConversationsMessage = useMemo(
    () =>
      authAccessTokenSnapshot.value
        ? t('commonChatShell.conversationList.empty')
        : t('commonChatShell.conversationList.loginHint'),
    [t],
  )

  /** 会话摘要 emoji 懒加载：列表内容或滚动视口变化后重新绑定 */
  useEffect(() => {
    const root = scrollViewport ?? rootRef.current
    return bindDeferredEmojiImages(root)
  }, [scrollViewport, filteredConversations])

  useImperativeHandle(
    ref,
    () => ({
      get newConvPopupRef() {
        return newConvPopupRef.current
      },
    }),
    [],
  )

  function conversationSwipeActionsFor(
    conversation: ChatConversation,
  ): CwChatConversationSwipeAction[] {
    return buildImConversationContextMenuItems(conversation, getAuthSub()).map((item) => ({
      key: item.key,
      label: item.label,
      tone: swipeToneForConversationMenuKey(item.key),
    }))
  }

  function onSelectConversationFromCell(conversation: ChatConversation) {
    setConversationSwipeOpenKey(null)
    onSelectConversation?.(conversation)
  }

  const popupPlugins = newConvPopupPlugins as unknown as PopupPluginFunction[]

  return (
    <div ref={rootRef} className={conversationListClass}>
      <CwNavBar
        appearance="emphasized"
        title={t('commonChatShell.conversationList.title')}
        titleAlign="absolute"
        bordered={false}
        className={conversationListNavBarClass}
        innerClass={conversationListNavBarInnerClass}
        texts={{ ariaLabel: t('commonChatShell.conversationList.ariaLabel') }}
        rightSlot={
          <div className="flex items-center gap-1">
            {navBarExtraSlot}
            <CwPopup
              ref={newConvPopupRef}
              placement="bottom-start"
              trigger="click"
              closeOnClickOutside
              plugins={popupPlugins}
              popupClass={newConvPopupClass}
              triggerClass="flex items-center"
              onVisibleChange={(visible) => onNewConvPopupVisible?.(visible)}
              triggerSlot={
                <button
                  type="button"
                  className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS}
                  aria-label={t('commonChatShell.conversationList.newConversation')}
                >
                  <CwIcon
                    name="common--action--circle-add-line"
                    prefix="icon"
                    size={chatNavBarCircleActionIconStyles.size ?? 1}
                    className={chatNavBarCircleActionIconStyles.class}
                  />
                </button>
              }
            >
              <div className={newConvMenuClass} role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className={[
                    newConvMenuItemClass,
                    newConvSubmitting ? newConvMenuItemDisabledClass : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={newConvSubmitting}
                  onClick={() => onOpenAgentSelect?.()}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center justify-center text-current text-[1em] leading-none"
                  >
                    <CwIcon name="common--nav--ai-line" prefix="icon" size={1} />
                  </span>
                  <span className="min-w-0 flex-1">Agent</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={[
                    newConvMenuItemClass,
                    newConvSubmitting ? newConvMenuItemDisabledClass : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={newConvSubmitting}
                  onClick={() => onOpenNewByPeerInputDialog?.()}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center justify-center text-current text-[1em] leading-none"
                  >
                    <CwIcon name="chat--session--private-line" prefix="icon" size={1} />
                  </span>
                  <span className="min-w-0 flex-1">
                    {t('commonChatShell.conversationList.byPeerInput')}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={[
                    newConvMenuItemClass,
                    newConvSubmitting ? newConvMenuItemDisabledClass : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={newConvSubmitting}
                  onClick={() => onOpenMemberPickerDialog?.()}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex shrink-0 items-center justify-center text-current text-[1em] leading-none"
                  >
                    <CwIcon name="chat--session--group-line" prefix="icon" size={1} />
                  </span>
                  <span className="min-w-0 flex-1">
                    {t('commonChatShell.conversationList.groupChat')}
                  </span>
                </button>
              </div>
            </CwPopup>
          </div>
        }
      />

      {newConvInlinePanel ? (
        <div className="hairline-border-b border-[var(--border-color)] bg-[var(--chat-ding-sidebar-bg)] p-3">
          {newConvInlinePanel === 'by-peer-input' ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  className="rounded-md px-2 py-1 text-sm text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
                  disabled={newConvSubmitting}
                  onClick={() => onCloseInlinePanel?.()}
                >
                  {t('commonChatShell.common.close')}
                </button>
              </div>
              <CwInput
                value={newPeerUserIdInput}
                placeholder={t('commonChatShell.newConversation.peerPlaceholder')}
                clearable
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  onSubmitPeerInputInline?.()
                }}
                onChange={(value) => onNewPeerUserIdInputChange?.(value)}
              />
              <div className="flex justify-end gap-2">
                <CwButton
                  type="default"
                  variant="outline"
                  size="medium"
                  disabled={newConvSubmitting}
                  onClick={() => onCloseInlinePanel?.()}
                >
                  {t('commonChatShell.common.cancel')}
                </CwButton>
                <CwButton
                  type="primary"
                  size="medium"
                  loading={newConvSubmitting}
                  onClick={() => onSubmitPeerInputInline?.()}
                >
                  {t('commonChatShell.common.confirm')}
                </CwButton>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={conversationListContentClass}>
        <CwDiv
          ref={setCwDivInstance}
          className="min-h-0 w-full flex-1"
          onContextMenu={(event) => onListContextmenu?.(event)}
        >
          {filteredConversations.map((conversation, conversationIndex) => (
            <div
              key={conversation.id}
              className="min-w-0 w-full"
              data-chat-conversation-id={conversation.id}
            >
              <CwChatConversationCell
                name={conversation.name}
                avatar={conversation.avatar}
                avatarFallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
                description={
                  conversation.description || conversation.lastMessage || ''
                }
                time={formatImChatConversationListTime(conversation.timestamp)}
                unreadCount={
                  !conversation.muted ? (conversation.unreadCount ?? 0) : undefined
                }
                unreadMax={99}
                showRedDot={Boolean(
                  conversation.unreadCount &&
                    conversation.unreadCount > 0 &&
                    conversation.muted,
                )}
                selected={showActiveSelection ? conversation.id === activeId : false}
                swipeActions={
                  enableConversationSwipeActions
                    ? conversationSwipeActionsFor(conversation)
                    : undefined
                }
                swipeRowKey={
                  enableConversationSwipeActions ? conversation.id : undefined
                }
                swipePeerOpenKey={
                  enableConversationSwipeActions ? conversationSwipeOpenKey : undefined
                }
                showBodyInsetDivider={
                  !showActiveSelection &&
                  !(
                    listHasVerticalOverflow &&
                    conversationIndex === filteredConversations.length - 1
                  )
                }
                descriptionSlot={
                  conversation.pinned || conversation.muted ? (
                    <div className={conversationPrefIconStyles.wrapClass}>
                      {conversation.pinned ? (
                        <CwIcon
                          name="chat--session--pin-line"
                          prefix="icon"
                          size={conversationPrefIconStyles.size ?? 1}
                          className={conversationPrefIconStyles.class}
                          texts={{ label: t('commonChatShell.conversationList.pinned') }}
                        />
                      ) : null}
                      {conversation.muted ? (
                        <CwIcon
                          name="chat--session--mute-line"
                          prefix="icon"
                          size={conversationPrefIconStyles.size ?? 1}
                          className={conversationPrefIconStyles.class}
                          texts={{ label: t('commonChatShell.conversationList.muted') }}
                        />
                      ) : null}
                    </div>
                  ) : undefined
                }
                onSwipeOpenChange={(key) => setConversationSwipeOpenKey(key)}
                onSwipeAction={(key) =>
                  onConversationSwipeAction?.({ key, conversation })
                }
                onClick={() => onSelectConversationFromCell(conversation)}
              />
            </div>
          ))}
        </CwDiv>
        {!listLoading && filteredConversations.length === 0 ? (
          <div className="absolute inset-0 z-[var(--z-index-base)] flex items-center justify-center">
            <CwEmptyState
              size="small"
              appearance="compact"
              texts={{ defaultMessage: emptyConversationsMessage }}
            />
          </div>
        ) : null}
        {listLoading && filteredConversations.length === 0 ? (
          <div
            className="pointer-events-none absolute inset-0 z-[var(--z-index-sticky)] flex items-center justify-center bg-[color-mix(in_srgb,var(--bg-color-container)_50%,transparent)]"
            aria-busy="true"
          >
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : null}
      </div>
    </div>
  )
})

export default CwChatViewConversationListPanel