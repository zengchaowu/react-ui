import { useEffect, useMemo, useState } from 'react'
import CwButton from '../CwButton/CwButton'
import CwChromeTab from '../CwChromeTab/CwChromeTab'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwPopup from '../CwPopup/CwPopup'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import type { CwChromeTabItem } from '@zengchaowu/ui-shared/components/CwChromeTab/types'
import {
  CW_GLASS_FROSTED_SHELL_PAD_CLASS,
  resolveCwContextMenuStyles,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import type { BsCodeWorkspaceChatTabsProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 历史会话菜单与 CwDropdown / 右键菜单同规范：glass 壳 + role=menu 承载 p-1 gap-1 + 项 hover tint */
const historyMenuStyles = resolveCwContextMenuStyles('glass-frosted')

const historyPopupPlugins = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 4 }),
  createPreventOverflow({ padding: 8 }),
]

const EMPTY_AI_REPLYING: Record<string, true> = {}

const CHROME_TAB_CLASS =
  'min-w-0 flex-1 [&_[role=tab]]:!gap-1.5 [&_[role=tab]]:!px-[10px] [&_[role=tab]]:![font-size:0.8125rem] [&_[role=tab]_[role=button]]:!h-4 [&_[role=tab]_[role=button]]:!w-4 [&_[role=tab]_[role=button]_svg]:!h-2.5 [&_[role=tab]_[role=button]_svg]:!w-2.5'

/** 项目内对话标签条：标签 + 历史会话菜单 + 新建对话 */
export default function BsCodeWorkspaceChatTabs({
  openTabIds,
  activeTabId,
  tabTitle,
  conversations,
  aiReplyingByConversationId = EMPTY_AI_REPLYING,
  onSelect,
  onClose,
  onCloseOthers,
  onCloseToTheRight,
  onCloseAll,
  onCreate,
  onOpenHistoryItem,
  onOpenHistory,
}: BsCodeWorkspaceChatTabsProps) {
  const t = useCwText()

  const [showHistory, setShowHistory] = useState(false)

  const chromeTabs = useMemo<CwChromeTabItem[]>(
    () =>
      openTabIds.map((id) => ({
        id,
        label: tabTitle(id),
      })),
    [openTabIds, tabTitle],
  )

  const isTabAiReplying = (tabId: string | number | null | undefined): boolean => {
    const key = normalizeImConversationId(tabId)
    return !!(key && aiReplyingByConversationId[key])
  }

  /** 等价 Vue `watch(showHistory)`：打开时通知宿主 */
  useEffect(() => {
    if (showHistory) onOpenHistory?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHistory])

  const toggleHistory = () => {
    setShowHistory((prev) => !prev)
  }

  const onHistoryItem = (conversationId: string) => {
    const cid = String(conversationId ?? '').trim()
    if (!cid) return
    setShowHistory(false)
    onOpenHistoryItem?.(cid)
  }

  const onActiveId = (id: string | number | null) => {
    const cid = id != null ? String(id).trim() : ''
    if (!cid) return
    onSelect?.(cid)
  }

  return (
    <div className="flex min-w-0 shrink-0 items-end bg-[var(--bg-color-secondarycontainer)]">
      {chromeTabs.length > 0 ? (
        <CwChromeTab
          className={CHROME_TAB_CLASS}
          appearance="tab-strip"
          tabs={chromeTabs}
          activeId={activeTabId}
          closable
          texts={{ tablistLabel: t('codeWorkspace.chatTabs.tablistLabel') }}
          onActiveIdChange={onActiveId}
          onClose={(id) => onClose?.(String(id))}
          onCloseOthers={(keepId) => onCloseOthers?.(String(keepId))}
          onCloseToTheRight={(id) => onCloseToTheRight?.(String(id))}
          onCloseAll={() => onCloseAll?.()}
          tabIconSlot={({ tab }) =>
            isTabAiReplying(tab.id) ? (
              <CwLoading
                type="spinner"
                appearance="mutedInline"
                aria-label={t('codeWorkspace.chatTabs.aiReplying')}
              />
            ) : (
              <CwIcon
                name="chat--session--chat-bubble-line"
                prefix="icon"
                size={0.9375}
                className="text-[var(--text-color-secondary)]"
              />
            )
          }
        />
      ) : (
        <div className="flex min-h-[2rem] min-w-0 flex-1 items-center px-2 hairline-border-b border-[var(--border-color)] [font-size:var(--font-size-caption)] text-[var(--text-color-placeholder)]">
          {t('codeWorkspace.chatTabs.empty')}
        </div>
      )}

      <div className="flex shrink-0 items-center gap-0.5 self-stretch px-0.5 hairline-border-b border-[var(--border-color)]">
        <CwPopup
          modelValue={showHistory}
          onUpdateModelValue={(visible) => setShowHistory(visible)}
          placement="bottom-end"
          trigger="manual"
          closeOnClickOutside={true}
          plugins={historyPopupPlugins}
          popupClass={historyMenuStyles.panel}
          triggerClass="inline-flex shrink-0"
          triggerSlot={
            <CwButton
              variant="text"
              shape="square"
              size="small"
              className="!h-7 !w-7 min-h-0 min-w-0"
              texts={{ label: t('codeWorkspace.chatTabs.history') }}
              aria-expanded={showHistory ? 'true' : 'false'}
              aria-haspopup="menu"
              onClick={toggleHistory}
            >
              <CwIcon name="common--nav--clock-line" prefix="icon" size={0.875} />
            </CwButton>
          }
        >
          <div
            role="menu"
            className={['max-h-64 overflow-y-auto', CW_GLASS_FROSTED_SHELL_PAD_CLASS]
              .filter(Boolean)
              .join(' ')}
          >
            {conversations.map((c) => (
              <button
                key={c.conversationId}
                type="button"
                role="menuitem"
                className={[
                  historyMenuStyles.item,
                  historyMenuStyles.itemHover,
                  c.conversationId === activeTabId ? 'font-medium' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onHistoryItem(c.conversationId)}
              >
                <span className="min-w-0 flex-1 truncate">
                  {c.title?.trim() || t('codeWorkspace.chatTabs.untitled')}
                </span>
              </button>
            ))}
            {conversations.length === 0 ? (
              <div className="px-2.5 py-2 text-[0.8125rem] text-[var(--text-color-placeholder)]">
                {t('codeWorkspace.chatTabs.historyEmpty')}
              </div>
            ) : null}
          </div>
        </CwPopup>

        <CwButton
          variant="text"
          shape="square"
          size="small"
          className="!h-7 !w-7 min-h-0 min-w-0"
          texts={{ label: t('codeWorkspace.chatTabs.create') }}
          onClick={() => onCreate?.()}
        >
          <CwIcon name="common--status--plus-line" prefix="icon" size={0.875} />
        </CwButton>
      </div>
    </div>
  )
}