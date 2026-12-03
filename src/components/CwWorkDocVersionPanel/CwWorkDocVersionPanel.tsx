import { useWorkAiText as useCwText } from '../../i18n/domains/workAi'
import { CwDocVersionList } from '../CwDocVersionList'
import type { CwWorkDocVersionPanelProps } from './types'

/**
 * 文档版本面板：所有内容后端共用一套版本入口。
 * 宿主只传 `state`（列表 + 权限 + 后端能力）与 `actions`（回退），文案与结构由本组件负责。
 */
export function CwWorkDocVersionPanel({ state, actions, className }: CwWorkDocVersionPanelProps) {
  const t = useCwText()

  return (
    <div
      className={['flex min-h-0 min-w-0 w-full flex-1 flex-col gap-3', className]
        .filter(Boolean)
        .join(' ')}
      data-cw-work-doc-version-panel
    >
      <p className="m-0 shrink-0 text-[0.8125rem] text-[var(--text-color-secondary)]">
        {state.unsupported
          ? t('workAi.versionPanel.unsupported')
          : state.realtimeCollab
            ? t('workAi.versionPanel.hintCollab')
            : t('workAi.versionPanel.hintBinary')}
      </p>
      {state.unsupported ? null : (
        <CwDocVersionList
          className="min-h-0 flex-1"
          state={{
            items: state.items,
            loading: state.loading,
            busyId: state.busyId,
            canRestore: state.canRestore,
            restoreDisabledIds: state.restoreDisabledIds,
          }}
          actions={{ onRestore: actions.onRestore }}
        />
      )}
    </div>
  )
}

export default CwWorkDocVersionPanel