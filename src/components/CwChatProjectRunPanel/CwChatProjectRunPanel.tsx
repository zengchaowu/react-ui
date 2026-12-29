import { formatDate } from '@zengchaowu/shared/functions/date/formatDate'
import { projectRunProgressRatio } from '@zengchaowu/shared/functions/ai/projectRunProgress'
import {
  projectRunAgentStatusTone,
  type ProjectRunAgentActivity,
  type ProjectRunAgentStatus,
} from '@zengchaowu/shared/functions/ai/projectRunAgentActivity'
import {
  chatReportToneBadgeClasses,
  chatReportToneTextClasses,
} from '@zengchaowu/ui-shared/components/CwChatReportBlock/reportCardStyles'
import { chatNavBarActionIconStyles, chatNavBarIconButtonClass } from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import { useCommonChatCellText } from '../../i18n/domains/commonChatCell'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import type { CwChatProjectRunPanelProps } from './types'

function cls(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(' ')
}

/** 时间统一用绝对格式：面板会长期挂在群里，相对时间容易过期 */
function formatTime(value: string | null | undefined): string {
  const raw = String(value ?? '').trim()
  if (!raw || Number.isNaN(Date.parse(raw))) return ''
  return formatDate(raw, 'YYYY-MM-DD HH:mm')
}

/**
 * 项目 Run 进度面板（与 Vue 版同形）：阶段 / 里程碑 / 写预算 / 积分预算 / 待确认问题。
 * 纯展示，数据与刷新时机由宿主注入。
 */
export function CwChatProjectRunPanel({
  state,
  onClose,
  onRefresh,
  className,
}: CwChatProjectRunPanelProps) {
  const t = useCommonChatCellText()
  const progress = state.progress

  const statusLabel = (() => {
    const status = progress?.status
    if (status === 'running') return t('commonChatCell.projectRun.statusRunning')
    if (status === 'waiting_user') return t('commonChatCell.projectRun.statusWaitingUser')
    if (status === 'paused') return t('commonChatCell.projectRun.statusPaused')
    return t('commonChatCell.projectRun.statusPlanning')
  })()

  const lastCheckInLabel = formatTime(progress?.lastCheckInAt)
  const updatedAtLabel = formatTime(progress?.updatedAt)

  /** 协作 Agent：负责人置顶、执行中的排前面（排序在 shared 纯函数里完成） */
  const agents = progress?.agents ?? []
  const versions = progress?.versions ?? []

  const agentStatusLabel = (status: ProjectRunAgentStatus): string => {
    if (status === 'working') return t('commonChatCell.projectRun.agentStatusWorking')
    if (status === 'failed') return t('commonChatCell.projectRun.agentStatusFailed')
    if (status === 'paused') return t('commonChatCell.projectRun.agentStatusPaused')
    return t('commonChatCell.projectRun.agentStatusIdle')
  }

  /** 一行副标题：执行中看动作，空闲看上次活跃时间 */
  const agentActionLabel = (agent: ProjectRunAgentActivity): string => {
    if (agent.actionKind === 'thinking') {
      return t('commonChatCell.projectRun.agentActionThinking')
    }
    if (agent.actionKind === 'tool') {
      return t('commonChatCell.projectRun.agentActionTool', { name: agent.actionText })
    }
    if (agent.actionKind === 'task') {
      return t('commonChatCell.projectRun.agentActionTask', { title: agent.actionText })
    }
    if (agent.actionKind === 'reply') {
      return t('commonChatCell.projectRun.agentActionReply', { text: agent.actionText })
    }
    if (agent.actionKind === 'error') {
      return t('commonChatCell.projectRun.agentActionError', { text: agent.actionText })
    }
    const lastActive = formatTime(agent.lastActiveAt)
    return lastActive
      ? t('commonChatCell.projectRun.agentLastActive', { time: lastActive })
      : ''
  }

  return (
    <div
      className={cls('flex h-full min-h-0 w-full flex-col bg-[var(--bg-color-container)]', className)}
      data-cw-chat-project-run=""
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color-light)] px-4">
        <h3 className="m-0 min-w-0 truncate text-sm font-medium text-[var(--text-color-primary)]">
          {t('commonChatCell.projectRun.title')}
        </h3>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={chatNavBarIconButtonClass}
            aria-label={t('commonChatCell.projectRun.refresh')}
            onClick={onRefresh}
          >
            <CwIcon
              name="common--action--refresh-line"
              prefix="icon"
              size={chatNavBarActionIconStyles.size ?? 1}
              className={chatNavBarActionIconStyles.class}
            />
          </button>
          <button
            type="button"
            className={chatNavBarIconButtonClass}
            aria-label={t('commonChatCell.projectRun.close')}
            onClick={onClose}
          >
            <CwIcon
              name="common--status--close-line"
              prefix="icon"
              size={chatNavBarActionIconStyles.size ?? 1}
              className={chatNavBarActionIconStyles.class}
            />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {state.loading && !progress ? (
          <div className="flex justify-center py-8">
            <CwLoading type="spinner" size="medium" />
          </div>
        ) : state.failed ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <CwIcon
              name="common--status--info-filled"
              prefix="icon"
              size={2}
              className="text-[var(--error-color-6)]"
            />
            <p className="m-0 text-xs text-[var(--error-color-6)]">
              {t('commonChatCell.projectRun.loadFailed')}
            </p>
            <button
              type="button"
              className="rounded-md border border-[var(--border-color-light)] px-3 py-1 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
              onClick={onRefresh}
            >
              {t('commonChatCell.projectRun.refresh')}
            </button>
          </div>
        ) : !progress ? (
          <p className="m-0 py-8 text-center text-xs leading-relaxed text-[var(--text-color-secondary)]">
            {t('commonChatCell.projectRun.empty')}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={cls(
                  'rounded-full px-2 py-0.5 text-xs',
                  chatReportToneBadgeClasses[progress.statusTone],
                )}
              >
                {statusLabel}
              </span>
              {progress.phase ? (
                <span className="min-w-0 truncate font-mono text-xs text-[var(--text-color-secondary)]">
                  {progress.phase}
                </span>
              ) : null}
            </div>

            <section className="flex flex-col gap-1">
              <span className="text-xs text-[var(--text-color-secondary)]">
                {t('commonChatCell.projectRun.goal')}
              </span>
              <p className="m-0 text-sm leading-relaxed text-[var(--text-color-primary)]">
                {progress.goal}
              </p>
            </section>

            {progress.milestone ? (
              <section className="flex flex-col gap-1">
                <span className="text-xs text-[var(--text-color-secondary)]">
                  {t('commonChatCell.projectRun.milestone')}
                </span>
                <p className="m-0 text-sm leading-relaxed text-[var(--text-color-primary)]">
                  {progress.milestone}
                </p>
              </section>
            ) : null}

            {progress.status === 'waiting_user' && progress.waitingQuestion ? (
              <section className="rounded-lg bg-[var(--warning-color-1)] px-3 py-2">
                <div className={cls('text-xs font-medium', chatReportToneTextClasses.warn)}>
                  {t('commonChatCell.projectRun.waitingQuestion')}
                </div>
                <p className="m-0 mt-1 text-sm leading-relaxed text-[var(--text-color-primary)]">
                  {progress.waitingQuestion}
                </p>
              </section>
            ) : null}

            {versions.length > 0 ? (
              <section className="flex flex-col gap-2" data-cw-chat-project-run-versions="">
                <span className="text-xs text-[var(--text-color-secondary)]">
                  {t('commonChatCell.projectRun.versionsTitle')}
                </span>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {versions.map((version) => (
                    <li
                      key={version.id}
                      className="flex flex-col gap-1 rounded-lg border border-[var(--border-color-light)] px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm text-[var(--text-color-primary)]">
                          {version.title}
                        </span>
                        <span className="shrink-0 text-xs text-[var(--text-color-secondary)]">
                          {version.done}/{version.total}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-color-component-hover)]">
                        <div
                          className="h-full rounded-full bg-[var(--primary-color-6)]"
                          style={{ width: `${version.percent}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {agents.length > 0 ? (
              <section className="flex flex-col gap-2" data-cw-chat-project-run-agents="">
                <span className="text-xs text-[var(--text-color-secondary)]">
                  {t('commonChatCell.projectRun.agentsTitle')}
                </span>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {agents.map((agent) => (
                    <li
                      key={agent.bindingId}
                      className="flex flex-col gap-1 rounded-lg border border-[var(--border-color-light)] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        {agent.avatar ? (
                          <img
                            src={agent.avatar}
                            alt=""
                            className="h-6 w-6 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color-component-hover)] text-[0.625rem] text-[var(--text-color-secondary)]">
                            {agent.name.slice(0, 1)}
                          </div>
                        )}
                        <span className="min-w-0 truncate text-sm text-[var(--text-color-primary)]">
                          {agent.name}
                        </span>
                        {agent.isLeader ? (
                          <span className="shrink-0 rounded-full bg-[var(--brand-color-1)] px-1.5 py-0.5 text-[0.625rem] text-[var(--brand-color-7)]">
                            {t('commonChatCell.projectRun.agentLeader')}
                          </span>
                        ) : null}
                        <span
                          className={cls(
                            'shrink-0 rounded-full px-1.5 py-0.5 text-[0.625rem]',
                            chatReportToneBadgeClasses[projectRunAgentStatusTone(agent.status)],
                          )}
                        >
                          {agentStatusLabel(agent.status)}
                        </span>
                        <span className="ml-auto shrink-0 font-mono text-[0.625rem] text-[var(--text-color-secondary)]">
                          {t('commonChatCell.projectRun.agentPoints', { points: agent.pointsUsed })}
                        </span>
                      </div>
                      {agentActionLabel(agent) ? (
                        <p className="m-0 truncate text-xs leading-relaxed text-[var(--text-color-secondary)]">
                          {agentActionLabel(agent)}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-color-secondary)]">
                <span>{t('commonChatCell.projectRun.actions')}</span>
                <span className="font-mono">
                  {progress.actionsUsed} / {progress.actionBudget}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-color-component-hover)]">
                <div
                  className="h-full rounded-full bg-[var(--brand-color-6)] transition-[width] duration-300"
                  style={{
                    width: `${Math.round(
                      projectRunProgressRatio(progress.actionsUsed, progress.actionBudget) * 100,
                    )}%`,
                  }}
                />
              </div>

              <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-color-secondary)]">
                <span>{t('commonChatCell.projectRun.points')}</span>
                <span className="font-mono">
                  {progress.pointsUsed} / {progress.pointsBudget}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-color-component-hover)]">
                <div
                  className="h-full rounded-full bg-[var(--brand-color-6)] transition-[width] duration-300"
                  style={{
                    width: `${Math.round(
                      projectRunProgressRatio(progress.pointsUsed, progress.pointsBudget) * 100,
                    )}%`,
                  }}
                />
              </div>
            </section>

            <section className="flex flex-col gap-1 text-xs text-[var(--text-color-secondary)]">
              <div className="flex items-center justify-between gap-2">
                <span>{t('commonChatCell.projectRun.lastCheckIn')}</span>
                <span className="font-mono">
                  {lastCheckInLabel || t('commonChatCell.projectRun.neverCheckedIn')}
                </span>
              </div>
              {updatedAtLabel ? (
                <div className="flex items-center justify-between gap-2">
                  <span>{t('commonChatCell.projectRun.updatedAt')}</span>
                  <span className="font-mono">{updatedAtLabel}</span>
                </div>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

export default CwChatProjectRunPanel
