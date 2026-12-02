import { useMemo, useState } from 'react'
import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import { CwEmptyState } from '../CwEmptyState'
import { formatImChatConversationListTime } from '@zengchaowu/shared/functions/im/formatImChatConversationListTime'
import { chatDialogFooterActionsClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { useChatLayoutViewport } from '../../chatKit/hooks/chatLayout/useChatLayoutViewport'
import CwChatForwardConversationPickerRow from '../CwChatForwardConversationPickerRow/CwChatForwardConversationPickerRow'
import type { CwChatForwardConversationPickerDialogProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

/** 转发目标会话选择弹窗：多选后确认发送 */
export default function CwChatForwardConversationPickerDialog({
  conversations,
  excludeConversationId,
  close,
  onConfirm,
}: CwChatForwardConversationPickerDialogProps) {
  const t = useCwText()

  const { isBelowMd } = useChatLayoutViewport()

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())

  const excludeId = excludeConversationId?.trim() ?? ''

  const list = useMemo(
    () => conversations.filter((c) => c.id && c.id !== excludeId),
    [conversations, excludeId],
  )

  const canSubmit = selectedIds.size > 0

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleConfirm() {
    if (!canSubmit) return
    onConfirm?.([...selectedIds])
    close()
  }

  return (
    <div className="flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col">
      <CwDiv className="min-h-0 max-h-[min(22.5rem,50vh)] flex-1 overflow-y-auto overflow-x-hidden">
        {list.length === 0 ? (
          <CwEmptyState
            className="py-8"
            size="small"
            text={t('commonChatShell.forwardPicker.empty')}
          />
        ) : (
          <div className="flex flex-col">
            {list.map((c, index) => (
              <CwChatForwardConversationPickerRow
                key={c.id}
                name={c.name}
                time={formatImChatConversationListTime(c.timestamp)}
                avatar={c.avatar}
                selected={selectedIds.has(c.id)}
                showBodyInsetDivider={isBelowMd && index !== list.length - 1}
                onClick={() => toggleSelected(c.id)}
              />
            ))}
          </div>
        )}
      </CwDiv>
      <div className={[chatDialogFooterActionsClass, 'px-4 pb-4 pt-3'].join(' ')}>
        <CwButton variant="outline" onClick={() => close()}>
          {t('commonChatShell.common.cancel')}
        </CwButton>
        <CwButton type="primary" disabled={!canSubmit} onClick={handleConfirm}>
          {t('commonChatShell.forwardPicker.send')}
        </CwButton>
      </div>
    </div>
  )
}