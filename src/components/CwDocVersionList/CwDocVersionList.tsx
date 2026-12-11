import { useWorkAiText as useCwText } from '../../i18n/domains/workAi'
import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import { CwEmptyState } from '../CwEmptyState'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import type { CwDocVersionItem, CwDocVersionListProps } from './types'

export function CwDocVersionList({ state, actions, className }: CwDocVersionListProps) {
  const t = useCwText()

  /** 来源标签走 i18n；未知来源直接显示原值，避免渲染空标签 */
  function sourceLabel(source: string): string {
    return t(`workAi.version.source.${source}`)
  }

  function onRestore(item: CwDocVersionItem) {
    actions?.onRestore?.(item)
  }

  /** 发布构建版本等不可回退的条目置灰 */
  function isRestoreDisabled(item: CwDocVersionItem): boolean {
    return state.restoreDisabledIds?.includes(item.id) === true
  }

  return (
    <div
      className={['flex min-h-0 min-w-0 w-full flex-1 flex-col gap-3', className]
        .filter(Boolean)
        .join(' ')}
      data-cw-doc-version-list
    >
      {state.loading ? (
        <div className="flex flex-1 items-center justify-center py-8" aria-busy="true">
          <CwLoading type="spinner" size="small" />
        </div>
      ) : state.items.length === 0 ? (
        <CwEmptyState
          className="flex-1"
          appearance="compact"
          texts={{ defaultMessage: t('workAi.version.empty') }}
          icon={
            <CwIcon
              name="common--status--empty-line"
              prefix="icon"
              size={3}
              className="text-[var(--text-color-secondary)]"
            />
          }
        />
      ) : (
        <CwDiv className="min-h-0 flex-1">
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {state.items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-[var(--radius-default)] border border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[0.875rem] font-medium text-[var(--text-color-primary)]">
                    v{item.versionNo}
                    <span className="ml-2 font-normal text-[var(--text-color-secondary)]">
                      {sourceLabel(item.source)}
                    </span>
                  </div>
                  <div className="mt-1 text-[0.75rem] text-[var(--text-color-secondary)]">
                    {item.displayTime || t('workAi.version.unknownTime')}
                    {item.summary ? <span className="ml-2">{item.summary}</span> : null}
                  </div>
                  {item.label ? (
                    <div
                      className="mt-1 truncate text-[0.75rem] text-[var(--text-color-secondary)]"
                      title={item.label}
                    >
                      {item.label}
                    </div>
                  ) : null}
                </div>
                {state.canRestore ? (
                  <CwButton
                    size="small"
                    disabled={state.busyId === item.id || isRestoreDisabled(item)}
                    loading={state.busyId === item.id}
                    title={
                      isRestoreDisabled(item)
                        ? t('workAi.version.restoreUnsupported')
                        : undefined
                    }
                    onClick={() => onRestore(item)}
                  >
                    {t('workAi.version.restore')}
                  </CwButton>
                ) : null}
              </li>
            ))}
          </ul>
        </CwDiv>
      )}
    </div>
  )
}

export default CwDocVersionList