import { useMemo } from 'react'
import { readImMeetingDisplayProps } from '@zengchaowu/shared/functions/im/imDisplayExtra'
import {
  chatMeetingCardHeaderClasses,
  chatMeetingCardRootClasses,
  chatMeetingCardStatusClasses,
  chatMeetingCardTitleClasses,
  chatMeetingCardTopicClasses,
  chatMeetingMinutesClasses,
  chatMeetingParticipantChipClasses,
  chatMeetingParticipantRowClasses,
  chatMeetingSectionClasses,
  chatMeetingSectionItemClasses,
  chatMeetingSectionListClasses,
  chatMeetingSectionTitleClasses,
  chatMeetingTurnClasses,
  chatMeetingTurnDigestClasses,
  chatMeetingTurnNameClasses,
} from '@zengchaowu/ui-shared/components/CwChatMeetingBlock/meetingCardStyles'
import { chatReportToneBadgeClasses } from '@zengchaowu/ui-shared/components/CwChatReportBlock/reportCardStyles'
import { useCommonChatCellText } from '../../i18n/domains/commonChatCell'
import type { CwChatMeetingBlockProps } from './types'

function cls(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(' ')
}

/**
 * `im.meeting` 项目会议卡片（与 Vue 版同形）：主题 / 状态 / 参会角色 / 议题 /
 * 各角色发言结论 / 纪要入口。纯展示，纪要由宿主通过 `onOpenMinutes` 打开。
 */
export function CwChatMeetingBlock({
  displayProps,
  chatMessageId,
  onOpenMinutes,
  className,
}: CwChatMeetingBlockProps) {
  const t = useCommonChatCellText()
  const meeting = useMemo(() => readImMeetingDisplayProps(displayProps), [displayProps])

  if (!meeting) return null
  const statusTone = meeting.statusTone ?? 'neutral'
  const minutesDocId = meeting.minutesDocId ?? ''

  return (
    <div
      className={cls(chatMeetingCardRootClasses, className)}
      data-chat-message-id={chatMessageId}
      data-cw-chat-message-bubble-body=""
      data-cw-chat-meeting=""
    >
      <div className={chatMeetingCardHeaderClasses}>
        <div className="min-w-0">
          <div className={chatMeetingCardTitleClasses}>
            {meeting.title ?? t('commonChatCell.meeting.title')}
          </div>
          <span className={chatMeetingCardTopicClasses}>{meeting.topic}</span>
        </div>
        {meeting.status ? (
          <span
            className={cls(
              chatMeetingCardStatusClasses,
              chatReportToneBadgeClasses[statusTone],
            )}
          >
            {meeting.status}
          </span>
        ) : null}
      </div>

      <div className={chatMeetingParticipantRowClasses}>
        {meeting.participants.map((participant) => (
          <span key={participant.name} className={chatMeetingParticipantChipClasses}>
            {participant.role ? <span>{participant.role}</span> : null}
            <span className="text-[var(--text-color-secondary)]">{participant.name}</span>
          </span>
        ))}
      </div>

      {meeting.agenda && meeting.agenda.length > 0 ? (
        <div className={chatMeetingSectionClasses}>
          <div className={chatMeetingSectionTitleClasses}>
            {t('commonChatCell.meeting.agenda')}
          </div>
          <ul className={chatMeetingSectionListClasses}>
            {meeting.agenda.map((item, index) => (
              <li key={`agenda-${index}`} className={chatMeetingSectionItemClasses}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {meeting.turns && meeting.turns.length > 0 ? (
        <div className={chatMeetingSectionClasses}>
          <div className={chatMeetingSectionTitleClasses}>
            {t('commonChatCell.meeting.turns')}
          </div>
          {meeting.turns.map((turn) => (
            <div key={`turn-${turn.name}`} className={chatMeetingTurnClasses}>
              <span className={chatMeetingTurnNameClasses}>{turn.name}</span>
              <span className={chatMeetingTurnDigestClasses}>{turn.digest}</span>
            </div>
          ))}
        </div>
      ) : null}

      {minutesDocId && onOpenMinutes ? (
        <button
          type="button"
          className={chatMeetingMinutesClasses}
          data-cw-chat-meeting-minutes=""
          onClick={() => onOpenMinutes({ docId: minutesDocId })}
        >
          {t('commonChatCell.meeting.minutes')}
        </button>
      ) : null}
    </div>
  )
}

export default CwChatMeetingBlock
