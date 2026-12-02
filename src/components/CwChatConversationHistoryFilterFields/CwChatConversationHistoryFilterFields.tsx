import { CwDatePicker } from '../CwDatePicker'
import { CwSelect, type CwSelectOption } from '../CwSelect'
import type { CwChatConversationHistoryFilterFieldsProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

/**
 * 聊天记录筛选字段：发送人 / 时间范围 / @用户，宽屏侧栏与窄屏弹出层共用。
 */
export default function CwChatConversationHistoryFilterFields({
  senderSelectOptions,
  mentionSelectOptions,
  senderIds,
  mentionUserIds,
  timeStartMs,
  timeEndMs,
  onSenderIdsChange,
  onMentionUserIdsChange,
  onTimeStartMsChange,
  onTimeEndMsChange,
  onReset,
}: CwChatConversationHistoryFilterFieldsProps) {
  const t = useCwText()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-[var(--text-color-primary)]">
          {t('commonChatShell.historyFilter.title')}
        </span>
        <button
          type="button"
          className="text-sm text-[var(--brand-color-6)] hover:text-[var(--brand-color-5)]"
          onClick={() => onReset?.()}
        >
          {t('commonChatShell.historyFilter.reset')}
        </button>
      </div>

      {senderSelectOptions.length > 0 ? (
        <div>
          <div className="mb-1 text-sm text-[var(--text-color-secondary)]">
            {t('commonChatShell.historyFilter.sender')}
          </div>
          <CwSelect
            value={senderIds}
            options={senderSelectOptions}
            multiple
            clearable
            placeholder={t('commonChatShell.historyFilter.pickPlaceholder')}
            tagsProps={{ maxRows: 2 }}
            onChange={(value) =>
              onSenderIdsChange?.(
                Array.isArray(value) ? (value as string[]) : [],
              )
            }
          />
        </div>
      ) : null}

      <div>
        <div className="mb-1 text-sm text-[var(--text-color-secondary)]">
          {t('commonChatShell.historyFilter.time')}
        </div>
        <div className="flex flex-col gap-1.5">
          <CwDatePicker
            value={timeStartMs}
            valueType="timestamp"
            format="YYYY-MM-DD"
            placeholder={t('commonChatShell.historyFilter.startPlaceholder')}
            clearable
            onChange={(value) =>
              onTimeStartMsChange?.(typeof value === 'number' ? value : null)
            }
          />
          <CwDatePicker
            value={timeEndMs}
            valueType="timestamp"
            format="YYYY-MM-DD"
            placeholder={t('commonChatShell.historyFilter.endPlaceholder')}
            clearable
            onChange={(value) =>
              onTimeEndMsChange?.(typeof value === 'number' ? value : null)
            }
          />
        </div>
      </div>

      {mentionSelectOptions.length > 0 ? (
        <div>
          <div className="mb-1 text-sm text-[var(--text-color-secondary)]">
            {t('commonChatShell.historyFilter.mention')}
          </div>
          <CwSelect
            value={mentionUserIds}
            options={mentionSelectOptions}
            multiple
            clearable
            placeholder={t('commonChatShell.historyFilter.pickPlaceholder')}
            onChange={(value) =>
              onMentionUserIdsChange?.(
                Array.isArray(value) ? (value as string[]) : [],
              )
            }
          />
        </div>
      ) : null}
    </div>
  )
}