import { useMemo } from 'react'
import { readImReportDisplayProps } from '@zengchaowu/shared/functions/im/imDisplayExtra'
import {
  chatReportCardHeaderClasses,
  chatReportCardMilestoneClasses,
  chatReportCardPhaseClasses,
  chatReportCardRootClasses,
  chatReportCardStatusClasses,
  chatReportCardTitleClasses,
  chatReportMetricCellClasses,
  chatReportMetricGridClasses,
  chatReportMetricLabelClasses,
  chatReportMetricTotalClasses,
  chatReportMetricValueClasses,
  chatReportSectionClasses,
  chatReportSectionItemClasses,
  chatReportSectionListClasses,
  chatReportSectionTitleClasses,
  chatReportToneBadgeClasses,
  chatReportToneTextClasses,
} from '@zengchaowu/ui-shared/components/CwChatReportBlock/reportCardStyles'
import { useCommonChatCellText } from '../../i18n/domains/commonChatCell'
import { CwMarkdown } from '../CwMarkdown'
import type { CwChatReportBlockProps, ImReportDisplayTone } from './types'

function cls(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(' ')
}

/**
 * `im.report` 阶段汇报卡片（与 Vue 版同形）：阶段 / 里程碑 / 计数指标 / 分段结论。
 * 纯展示，无交互。
 */
export function CwChatReportBlock({
  displayProps,
  chatMessageId,
  className,
}: CwChatReportBlockProps) {
  const t = useCommonChatCellText()
  const report = useMemo(() => readImReportDisplayProps(displayProps), [displayProps])

  if (!report) return null

  const title = report.title ?? t('commonChatCell.report.title')
  const toneTextClass = (tone: ImReportDisplayTone | undefined) =>
    chatReportToneTextClasses[tone ?? 'neutral']

  return (
    <div
      className={cls(chatReportCardRootClasses, className)}
      data-chat-message-id={chatMessageId}
      data-cw-chat-message-bubble-body=""
      data-cw-chat-report=""
    >
      <div className={chatReportCardHeaderClasses}>
        <div className="min-w-0">
          <div className={chatReportCardTitleClasses}>{title}</div>
          {report.phase ? (
            <span className={chatReportCardPhaseClasses}>{report.phase}</span>
          ) : null}
        </div>
        {report.status ? (
          <span
            className={cls(
              chatReportCardStatusClasses,
              chatReportToneBadgeClasses[report.statusTone ?? 'neutral'],
            )}
          >
            {report.status}
          </span>
        ) : null}
      </div>

      {report.milestone ? (
        <div className={chatReportCardMilestoneClasses}>{report.milestone}</div>
      ) : null}

      {report.metrics && report.metrics.length > 0 ? (
        <div className={chatReportMetricGridClasses}>
          {report.metrics.map((metric) => (
            <div key={metric.id} className={chatReportMetricCellClasses}>
              <span className={chatReportMetricLabelClasses}>{metric.label}</span>
              <span className={cls(chatReportMetricValueClasses, toneTextClass(metric.tone))}>
                {metric.value}
                {metric.total ? (
                  <span className={chatReportMetricTotalClasses}>/{metric.total}</span>
                ) : null}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {(report.sections ?? []).map((section) => (
        <div key={section.title} className={chatReportSectionClasses}>
          <div className={chatReportSectionTitleClasses}>{section.title}</div>
          {section.kind === 'text' ? (
            <CwMarkdown content={section.text ?? ''} size="small" />
          ) : (
            <ul className={chatReportSectionListClasses}>
              {(section.items ?? []).map((item, index) => (
                <li key={`${section.title}-${index}`} className={chatReportSectionItemClasses}>
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  )
}

export default CwChatReportBlock
