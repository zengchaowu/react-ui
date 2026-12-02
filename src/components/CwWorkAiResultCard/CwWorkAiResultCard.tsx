import { useMemo } from 'react'
import { useWorkAiText as useCwText } from '../../i18n/domains/workAi'
import { FOCUS_VISIBLE_INTERACTIVE_CLASS } from '@zengchaowu/ui-shared/functions/ui/focusStyles'
import type { CwWorkAiResultCardProps } from './types'

/** 权限拒绝原因码：与 shared `workAi.reason.*` 一一对应，未命中时回落到 ai_hidden */
const DENIED_REASONS = new Set([
  'ai_hidden',
  'ai_readonly',
  'missing_project',
  'template_not_found',
  'download_failed',
  'create_failed',
  'unsupported_doc',
  'replace_not_allowed',
  'empty_content',
  'too_long',
  'write_failed',
  'unsupported_action',
  'missing_team',
  'team_forbidden',
  'invalid_invite',
  'owner_cannot_leave',
  'not_member',
  'join_failed',
  'leave_failed',
  'missing_target',
  'tag_failed',
  'tag_not_found',
  'tag_delete_failed',
  'favorite_failed',
  'move_failed',
  'rename_failed',
  'profile_update_failed',
  'icon_write_failed',
  'icon_not_found',
  'icon_delete_failed',
  'channel_create_failed',
  'channel_update_failed',
  'channel_not_found',
  'channel_delete_failed',
  'publish_failed',
  'delete_failed',
  'restore_failed',
  'version_not_found',
  'too_many',
  'batch_failed',
])

/** 改动卡只渲染文档写操作，其余 op（move / tag）暂不展示 */
const CHANGE_OPS = new Set(['append', 'replace'])

export function CwWorkAiResultCard({ state, actions, className }: CwWorkAiResultCardProps) {
  const t = useCwText()

  /** 全空时不渲染任何 DOM，避免宿主聊天流里出现空白卡片 */
  const visible =
    state.artifacts.length > 0 || state.changes.length > 0 || !!state.denied

  const deniedReason = useMemo(() => {
    const reason = String(state.denied?.reason ?? '').trim()
    if (DENIED_REASONS.has(reason)) return t(`workAi.reason.${reason}`)
    return t('workAi.reason.ai_hidden')
  }, [state.denied, t])

  /** 追加 / 整篇替换的文案；其它 op 返回空串由条件渲染跳过 */
  function changeOpText(op: string): string {
    return CHANGE_OPS.has(op) ? t(`workAi.change.${op}`) : ''
  }

  /** 改动数量单位：表格按行，文档按块 */
  function changeCountText(change: { kind?: string; blocksChanged?: number }): string {
    const count = change.blocksChanged ?? 0
    return change.kind === 'sheet'
      ? t('workAi.change.rows', { count })
      : t('workAi.change.blocks', { count })
  }

  function openArtifact(docId: string) {
    actions?.onOpenArtifact?.(docId)
  }

  if (!visible) return null

  return (
    <div
      className={[
        'cw-work-ai-result-card flex w-full min-w-0 max-w-full flex-col gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--chat-message-card-bg)] p-2 text-[var(--text-color-primary)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-cw-work-ai-result-card
    >
      {state.artifacts.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-medium">{t('workAi.artifact.title')}</span>
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {state.artifacts.map((artifact) => (
              <button
                key={artifact.docId}
                type="button"
                className={[
                  'flex min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-left outline-none',
                  FOCUS_VISIBLE_INTERACTIVE_CLASS,
                ].join(' ')}
                onClick={() => openArtifact(artifact.docId)}
              >
                <span className="min-w-0 truncate text-xs">{artifact.title || artifact.kind}</span>
                <span className="shrink-0 text-xs text-[var(--brand-color)]">
                  {t('workAi.artifact.open')}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {state.changes.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-medium">{t('workAi.change.title')}</span>
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {state.changes.map((change) => (
              <button
                key={change.id}
                type="button"
                className={[
                  'flex min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded border border-[var(--border-color)] bg-transparent px-1.5 py-1 text-left outline-none',
                  FOCUS_VISIBLE_INTERACTIVE_CLASS,
                ].join(' ')}
                onClick={() => openArtifact(change.docId)}
              >
                <span className="min-w-0 truncate text-xs">{change.title || change.docId}</span>
                {changeOpText(change.op) ? (
                  <span className="shrink-0 text-xs text-[var(--text-color-secondary)]">
                    {changeOpText(change.op)}
                  </span>
                ) : null}
                {change.blocksChanged ? (
                  <span className="shrink-0 text-xs text-[var(--text-color-placeholder)]">
                    {changeCountText(change)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <span className="text-xs text-[var(--text-color-placeholder)]">
            {t('workAi.change.rollbackHint')}
          </span>
        </section>
      ) : null}

      {state.denied ? (
        <p className="rounded bg-[var(--warning-color-light)] px-1.5 py-1 text-xs text-[var(--warning-color-6)]">
          {deniedReason}
        </p>
      ) : null}
    </div>
  )
}

export default CwWorkAiResultCard