import { useCallback, useMemo, useState } from 'react'
import type {
  ChatConversationHistoryFilters,
  ChatConversationHistoryTab,
} from '@zengchaowu/shared/types/im-chat'
import { CwEmptyState } from '../CwEmptyState'
import { CwIcon } from '../CwIcon'
import { CwPopup } from '../CwPopup'
import { CwSearchBar } from '../CwSearchBar'
import { CwTabsStrip, type CwTabsStripItem } from '../CwTabsStrip'
import type { CwSelectOption } from '../CwSelect/types'
import { attachQuotePreviewsToMessages } from '@zengchaowu/shared/functions/im/imQuotePreview'
import {
  collectHistorySenderOptions,
  emptyChatConversationHistoryFilters,
  filterChatConversationHistoryMessages,
  historyFiltersAreActive,
} from '@zengchaowu/shared/functions/im/imConversationHistoryFilter'
import { useChatLayoutBelowMdMedia } from '../../chatKit/hooks/chatLayout/useChatLayoutBelowMdMedia'
import { chatCwPopupPlugins } from '../../chatKit/hooks/chatView/chatCwPopupPlugins'
import {
  chatConversationHistoryFilterAsideClass,
  chatConversationHistoryFilterPopupClass,
  chatConversationHistoryFilterTriggerClass,
  chatConversationHistoryInsetClass,
  chatConversationHistoryToolbarClass,
  chatDialogConversationHistoryMessageListScrollClass,
  chatDialogConversationHistoryPanelClass,
  chatDialogConversationHistoryPanelNarrowClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import CwChatConversationHistoryFilterFields from '../CwChatConversationHistoryFilterFields/CwChatConversationHistoryFilterFields'
import CwChatDialogReadonlyMessagesBody from '../CwChatDialogReadonlyMessagesBody/CwChatDialogReadonlyMessagesBody'
import type { CwChatConversationHistoryPanelProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

/**
 * 聊天记录面板：搜索 / Tab / 筛选（宽屏侧栏、窄屏弹层）+ 只读消息列表。
 */
export default function CwChatConversationHistoryPanel({
  messages,
  mentionItems,
  mentionLabelResolver,
  mediaBubbleMaxSide = 280,
  onAttachmentPreviewOpen,
  onInlineAttachmentsOpen,
  onMarkdownCodeBlockCopy,
  actions,
}: CwChatConversationHistoryPanelProps) {
  const t = useCwText()

  const { isBelowMd } = useChatLayoutBelowMdMedia()

  const [searchKeyword, setSearchKeyword] = useState('')
  const [activeTab, setActiveTab] = useState<ChatConversationHistoryTab>('records')
  const [filters, setFilters] = useState<ChatConversationHistoryFilters>(() =>
    emptyChatConversationHistoryFilters(),
  )

  const resolvedMentionItems = useMemo(() => mentionItems ?? [], [mentionItems])

  const tabItems = useMemo(
    (): CwTabsStripItem[] => [
      { value: 'records', label: t('commonChatShell.historyPanel.tabRecords') },
      { value: 'file', label: t('commonChatShell.historyPanel.tabFile') },
      { value: 'image', label: t('commonChatShell.historyPanel.tabImage') },
      { value: 'link', label: t('commonChatShell.historyPanel.tabLink') },
    ],
    [t],
  )

  const senderSelectOptions = useMemo(
    (): CwSelectOption[] =>
      collectHistorySenderOptions(messages).map((s) => ({
        label: s.name,
        value: s.id,
      })),
    [messages],
  )

  const mentionSelectOptions = useMemo(
    (): CwSelectOption[] =>
      resolvedMentionItems.map((u) => ({
        label: `@${u.label}`,
        value: u.id,
      })),
    [resolvedMentionItems],
  )

  const filtersActive = useMemo(() => historyFiltersAreActive(filters), [filters])

  const panelClass = isBelowMd
    ? chatDialogConversationHistoryPanelNarrowClass
    : chatDialogConversationHistoryPanelClass

  const mentionLabelByUserId = useCallback(
    (userId: string) => {
      const id = userId.trim()
      const hit = resolvedMentionItems.find((x) => x.id === id)
      return hit?.label?.trim() ?? id
    },
    [resolvedMentionItems],
  )

  const filteredMessages = useMemo(() => {
    const list = filterChatConversationHistoryMessages(messages, {
      tab: activeTab,
      keyword: searchKeyword,
      filters,
      mentionLabelByUserId,
    })
    const sorted = [...list].sort(
      (a, b) =>
        (b.timestamp?.getTime?.() ?? 0) - (a.timestamp?.getTime?.() ?? 0),
    )
    return attachQuotePreviewsToMessages(sorted, mentionLabelResolver)
  }, [
    messages,
    activeTab,
    searchKeyword,
    filters,
    mentionLabelByUserId,
    mentionLabelResolver,
  ])

  function resetFilters() {
    setFilters(emptyChatConversationHistoryFilters())
  }

  const filterFields = (
    <CwChatConversationHistoryFilterFields
      senderIds={filters.senderIds}
      mentionUserIds={filters.mentionUserIds}
      timeStartMs={filters.timeStartMs}
      timeEndMs={filters.timeEndMs}
      senderSelectOptions={senderSelectOptions}
      mentionSelectOptions={mentionSelectOptions}
      onSenderIdsChange={(ids) =>
        setFilters((prev) => ({ ...prev, senderIds: ids }))
      }
      onMentionUserIdsChange={(ids) =>
        setFilters((prev) => ({ ...prev, mentionUserIds: ids }))
      }
      onTimeStartMsChange={(value) =>
        setFilters((prev) => ({ ...prev, timeStartMs: value }))
      }
      onTimeEndMsChange={(value) =>
        setFilters((prev) => ({ ...prev, timeEndMs: value }))
      }
      onReset={resetFilters}
    />
  )

  return (
    <div className={panelClass}>
      <div className={chatConversationHistoryInsetClass}>
        <div className={chatConversationHistoryToolbarClass}>
          <div
            className={['flex min-w-0 items-center gap-2 py-2', isBelowMd ? '' : 'pb-0']
              .filter(Boolean)
              .join(' ')}
          >
            <CwSearchBar
              value={searchKeyword}
              placeholder={t('commonChatShell.historyPanel.searchPlaceholder')}
              showButton={false}
              className="min-w-0 flex-1"
              onChange={(value) => setSearchKeyword(value)}
            />
            {isBelowMd ? (
              <CwPopup
                placement="bottom-end"
                trigger="click"
                closeOnClickOutside
                plugins={chatCwPopupPlugins}
                popupClass={chatConversationHistoryFilterPopupClass}
                triggerClass="flex shrink-0 items-center"
                triggerSlot={
                  <button
                    type="button"
                    className={chatConversationHistoryFilterTriggerClass}
                    data-active={filtersActive ? 'true' : 'false'}
                    aria-label={t('commonChatShell.historyFilter.title')}
                  >
                    <CwIcon
                      name="common--action--filter-line"
                      prefix="icon"
                      size={1.125}
                    />
                  </button>
                }
              >
                {filterFields}
              </CwPopup>
            ) : null}
          </div>
          <CwTabsStrip
            value={activeTab}
            items={tabItems}
            tabFlushStart
            tabFlushEnd
            className="min-w-0 w-full"
            onChange={(_index, value) =>
              setActiveTab((value ?? 'records') as ChatConversationHistoryTab)
            }
          />
        </div>

        <div className="flex min-h-0 min-w-0 flex-1">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {filteredMessages.length === 0 ? (
              <CwEmptyState
                className="min-h-0 flex-1 py-12"
                size="small"
                text={t('commonChatShell.historyPanel.empty')}
              />
            ) : (
              <CwChatDialogReadonlyMessagesBody
                messages={filteredMessages}
                mentionLabelResolver={mentionLabelResolver}
                layoutLikeForwardBundle
                mediaBubbleMaxSide={mediaBubbleMaxSide}
                listClass={chatDialogConversationHistoryMessageListScrollClass}
                onAttachmentPreviewOpen={onAttachmentPreviewOpen}
                onInlineAttachmentsOpen={onInlineAttachmentsOpen}
                onMarkdownCodeBlockCopy={onMarkdownCodeBlockCopy}
                actions={actions}
              />
            )}
          </div>

          {!isBelowMd ? (
            <aside className={chatConversationHistoryFilterAsideClass}>
              {filterFields}
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  )
}