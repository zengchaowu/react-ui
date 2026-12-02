import type { MouseEvent } from 'react'
import { CwIcon } from '../CwIcon'
import type { BsCodeWorkspaceGitPanelGraphSectionProps } from './types'
import { useCodeWorkspaceText } from '../../i18n/domains/codeWorkspace'

/** SCM 面板底部 Graph 区块：可折叠头 + 提交列表（对齐 VS Code Graph） */
export default function BsCodeWorkspaceGitPanelGraphSection({
  commitList,
  graphExpanded,
  graphHeaderBranch,
  commitsError,
  commitsLoading,
  commitsHasMore,
  commitsRepoLabel,
  commitsRepoPath,
  onToggle,
  onSwitchGraphRepo,
  onPrefetchBranches,
  onSwitchBranch,
}: BsCodeWorkspaceGitPanelGraphSectionProps) {
  const t = useCodeWorkspaceText()

  function onSwitchGraphRepoClick(event: MouseEvent<HTMLElement>) {
    event.stopPropagation()
    onSwitchGraphRepo?.(event)
  }

  function onSwitchBranchClick(event: MouseEvent<HTMLElement>) {
    event.stopPropagation()
    onSwitchBranch?.(String(commitsRepoPath ?? ''), event)
  }

  return (
    <div
      className={[
        'git-scm-commits flex min-h-0 flex-col px-1',
        graphExpanded ? 'h-full' : 'h-[1.5rem] overflow-hidden',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        className="flex w-full shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent py-px pl-1.5 pr-1.5 text-left leading-snug outline-none [min-height:1.375rem] hover:bg-[var(--bg-color-component-hover)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-color-6)]"
        aria-expanded={graphExpanded}
        title={
          graphExpanded
            ? t('codeWorkspace.gitGraph.collapse')
            : t('codeWorkspace.gitGraph.expand')
        }
        onClick={() => onToggle?.()}
      >
        <span
          className="inline-flex w-3 shrink-0 items-center justify-center text-[var(--text-color-primary)]"
          aria-hidden="true"
        >
          <CwIcon
            name="common--dir--arrow-down-line"
            prefix="icon"
            size={0.75}
            className={[
              'inline-flex items-center justify-center transition-transform duration-200',
              graphExpanded ? 'transform rotate-0' : 'transform -rotate-90',
            ]
              .filter(Boolean)
              .join(' ')}
          />
        </span>
        <span className="git-scm-section-label min-w-0 flex-1 truncate uppercase tracking-wide text-[var(--text-color-explorer)] [font-size:11px] [font-weight:600] leading-snug">
          GRAPH
          {commitsRepoLabel ? (
            <span
              className="inline-flex max-w-full cursor-pointer items-center rounded px-0.5 normal-case tracking-normal [font-weight:500] text-[var(--text-color-secondary)] hover:bg-[color-mix(in_srgb,var(--text-color-primary)_8%,transparent)] hover:text-[var(--text-color-primary)]"
              title={t('codeWorkspace.gitGraph.switchRepo', { label: commitsRepoLabel })}
              role="button"
              tabIndex={0}
              onClick={onSwitchGraphRepoClick}
            >
              {`· ${commitsRepoLabel}`}
            </span>
          ) : null}
        </span>
        {graphHeaderBranch ? (
          <button
            type="button"
            className="inline-flex min-w-0 max-w-[10rem] shrink-0 cursor-pointer items-center gap-0.5 rounded border-0 bg-transparent px-0.5 pl-1 [font-size:var(--font-size-caption)] text-[var(--text-color-secondary)] outline-none hover:bg-[color-mix(in_srgb,var(--text-color-primary)_8%,transparent)] hover:text-[var(--text-color-primary)] focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)]"
            title={t('codeWorkspace.gitGraph.switchBranch', { branch: graphHeaderBranch })}
            onMouseEnter={() => onPrefetchBranches?.(String(commitsRepoPath ?? ''))}
            onClick={onSwitchBranchClick}
          >
            <CwIcon
              name="common--nav--git-branch-line"
              prefix="icon"
              size={0.75}
              className="shrink-0"
            />
            <span className="min-w-0 truncate">{graphHeaderBranch}</span>
          </button>
        ) : null}
      </button>
      {graphExpanded ? (
        <>
          {commitsError ? (
            <p className="m-0 px-2 pb-2 text-xs text-[var(--function-color-error)]">
              {commitsError}
            </p>
          ) : !commitsLoading && commitList.length === 0 ? (
            <p className="m-0 px-2 pb-2 text-xs text-[var(--text-color-placeholder)]">
              {t('codeWorkspace.gitGraph.empty')}
            </p>
          ) : (
            <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto pb-2">
              {commitList.map((c, idx) => (
                <li
                  key={c.hash || `${c.shortHash}-${idx}`}
                  className={[
                    'git-scm-commit-row relative flex w-full min-w-0 items-center gap-1.5 px-1.5 py-0.5 hover:bg-[var(--bg-color-component-hover)]',
                    idx === 0
                      ? 'bg-[color-mix(in_srgb,var(--text-color-primary)_4%,transparent)]'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={`${c.hash}\n${c.authorName}${c.authorEmail ? ` <${c.authorEmail}>` : ''}`}
                >
                  <span
                    className="git-scm-commit-graph relative flex h-4 w-3 shrink-0 items-center justify-center"
                    aria-hidden="true"
                  >
                    {idx < commitList.length - 1 || commitsHasMore ? (
                      <span className="absolute left-1/2 top-1/2 h-[calc(100%+0.25rem)] w-px -translate-x-1/2 bg-[color-mix(in_srgb,var(--brand-color-6)_45%,transparent)]" />
                    ) : null}
                    <span
                      className={[
                        'relative z-[var(--z-index-above)] box-border h-2 w-2 rounded-full',
                        idx === 0
                          ? 'border-[1.5px] border-[var(--brand-color-6)] bg-transparent'
                          : 'bg-[var(--brand-color-6)]',
                      ].join(' ')}
                    />
                  </span>
                  <span
                    className={[
                      'min-w-0 flex-1 truncate [font-size:var(--font-size-caption)] leading-snug text-[color-mix(in_srgb,var(--text-color-primary)_70%,transparent)]',
                      idx === 0 ? 'font-semibold' : 'font-normal',
                    ].join(' ')}
                  >
                    {c.subject || t('codeWorkspace.gitGraph.noMessage')}
                  </span>
                  {/* HEAD：分支徽章；其余：作者（对齐 VS Code Graph） */}
                  {idx === 0 && graphHeaderBranch ? (
                    <span
                      className="inline-flex max-w-[40%] shrink-0 items-center gap-0.5 truncate rounded-full bg-[color-mix(in_srgb,var(--brand-color-6)_18%,transparent)] px-1.5 py-0.5 [font-size:10px] leading-none text-[var(--brand-color-6)]"
                      title={graphHeaderBranch}
                    >
                      <CwIcon
                        name="common--nav--git-branch-line"
                        prefix="icon"
                        size={0.625}
                        className="shrink-0"
                      />
                      <span className="min-w-0 truncate">{graphHeaderBranch}</span>
                    </span>
                  ) : idx > 0 ? (
                    <span
                      className="max-w-[40%] shrink-0 truncate pl-1 [font-size:var(--font-size-caption)] text-[color-mix(in_srgb,var(--text-color-primary)_70%,transparent)]"
                      title={c.authorName || undefined}
                    >
                      {c.authorName || '—'}
                    </span>
                  ) : null}
                </li>
              ))}
              {commitsHasMore && commitList.length > 0 ? (
                <li className="px-2 py-1 text-center [font-size:10px] text-[var(--text-color-placeholder)]">
                  {t('codeWorkspace.gitGraph.recentOnly')}
                </li>
              ) : null}
            </ul>
          )}
        </>
      ) : null}
    </div>
  )
}