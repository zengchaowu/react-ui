import { useMemo, useState } from 'react'
import type { AiMcpCredentialMode } from '@zengchaowu/shared/functions/ai/aiMcpCatalogTypes'
import type { AiMcpMarketItemView } from '@zengchaowu/shared/functions/ai/aiMcpMarketView'
import { CwButton } from '../CwButton'
import { CwIcon } from '../CwIcon'
import { CwInput } from '../CwInput'
import { CwLoading } from '../CwLoading'
import { CwSwitch } from '../CwSwitch'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { BsAiChatMcpMarketPanelProps } from './types'

function cls(...values: Array<string | false | undefined>): string {
  return values.filter(Boolean).join(' ')
}

/**
 * 「MCP 市场」面板（与 Vue 版同形）：浏览已上架 MCP、安装、填自己的凭据、启停与卸载。
 *
 * 只做展示与表单，状态与动作全部由宿主 deps 注入；
 * 明文凭据只在提交方向出现，已有值永远只显示「已填写」，不回填。
 */
export function BsAiChatMcpMarketPanel({ deps, className }: BsAiChatMcpMarketPanelProps) {
  const t = useAiChatUserText()
  const items = useMemo<AiMcpMarketItemView[]>(() => deps.mcpItems ?? [], [deps.mcpItems])
  const [editingId, setEditingId] = useState('')
  const [serverUrlDraft, setServerUrlDraft] = useState('')
  const [credentialDrafts, setCredentialDrafts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [connectingId, setConnectingId] = useState('')
  const busyId = deps.mcpBusyId ?? ''

  function startEdit(item: AiMcpMarketItemView): void {
    setEditingId(item.id)
    setServerUrlDraft('')
    setCredentialDrafts({})
  }

  function cancelEdit(): void {
    setEditingId('')
    setServerUrlDraft('')
    setCredentialDrafts({})
  }

  async function submit(item: AiMcpMarketItemView): Promise<void> {
    const credentials: Record<string, string> = {}
    for (const [key, value] of Object.entries(credentialDrafts)) {
      const trimmed = String(value ?? '').trim()
      if (trimmed) credentials[key] = trimmed
    }
    setSaving(true)
    try {
      const ok = await deps.installMcp?.(item, {
        serverUrl: serverUrlDraft.trim() || undefined,
        credentials,
      })
      // 返回 false 表示失败，保留表单让用户改；undefined 视为已完成
      if (ok !== false) cancelEdit()
    } finally {
      setSaving(false)
    }
  }

  async function connect(item: AiMcpMarketItemView): Promise<void> {
    if (connectingId) return
    setConnectingId(item.id)
    try {
      await deps.connectMcp?.(item)
    } finally {
      setConnectingId('')
    }
  }

  function statusLabel(item: AiMcpMarketItemView): string {
    if (!item.installed) return t('aiChatUser.settings.mcpNotInstalled')
    if (!item.configured) return t('aiChatUser.settings.mcpNeedConfig')
    return item.enabled
      ? t('aiChatUser.settings.mcpEnabled')
      : t('aiChatUser.settings.mcpDisabled')
  }

  function statusClass(item: AiMcpMarketItemView): string {
    if (!item.installed) {
      return 'bg-[var(--bg-color-component-hover)] text-[var(--text-color-secondary)]'
    }
    if (!item.configured) {
      return 'bg-[var(--warning-color-1)] text-[var(--warning-color-6)]'
    }
    return item.enabled
      ? 'bg-[var(--bg-color-secondarycontainer)] text-[var(--brand-color-6)]'
      : 'bg-[var(--bg-color-component-hover)] text-[var(--text-color-secondary)]'
  }

  function modeLabel(mode: AiMcpCredentialMode): string {
    if (mode === 'platform') return t('aiChatUser.settings.mcpModePlatform')
    if (mode === 'user_instance') return t('aiChatUser.settings.mcpModeInstance')
    if (mode === 'oauth') return t('aiChatUser.settings.mcpModeOauth')
    return t('aiChatUser.settings.mcpModeUser')
  }

  function missingText(item: AiMcpMarketItemView): string {
    if (item.missingFields.length === 0) return ''
    return t('aiChatUser.settings.mcpMissingHint', {
      fields: item.missingFields
        .map((key) => {
          if (key === 'server_url') return t('aiChatUser.settings.mcpServerUrlLabel')
          if (key === 'oauth') return t('aiChatUser.settings.mcpOauthMissing')
          return item.credentialFields.find((f) => f.key === key)?.label ?? key
        })
        .join('、'),
    })
  }

  return (
    <section aria-labelledby="ai-chat-settings-mcp" className={className}>
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3
          id="ai-chat-settings-mcp"
          className="m-0 text-sm font-medium text-[var(--text-color-primary)]"
        >
          {t('aiChatUser.settings.mcpTitle')}
        </h3>
        <CwButton
          type="default"
          variant="text"
          size="compact"
          disabled={Boolean(deps.mcpLoading)}
          onClick={() => deps.reloadMcp?.()}
        >
          {t('aiChatUser.settings.mcpRefresh')}
        </CwButton>
      </div>
      <p className="m-0 mb-3 text-xs text-[var(--text-color-secondary)]">
        {t('aiChatUser.settings.mcpDescription')}
      </p>

      {deps.mcpError ? (
        <p className="m-0 mb-2 text-xs text-[var(--error-color)]">{deps.mcpError}</p>
      ) : null}

      {deps.mcpLoading ? (
        <CwLoading type="spinner" size="small" />
      ) : items.length === 0 ? (
        <p className="m-0 text-sm text-[var(--text-color-secondary)]">
          {t('aiChatUser.settings.mcpEmpty')}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-[var(--border-color)] px-3 py-2.5"
            >
              <div className="flex items-start gap-2">
                {item.icon && /^https?:/i.test(item.icon) ? (
                  <img
                    src={item.icon}
                    alt={item.label}
                    className="mt-0.5 h-6 w-6 shrink-0 rounded-md object-contain"
                  />
                ) : (
                  <span className="mt-0.5 text-base leading-6">{item.icon || '🧩'}</span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-medium text-[var(--text-color-primary)]">
                      {item.label}
                    </span>
                    <span className={cls('rounded-full px-1.5 py-0.5 text-xs', statusClass(item))}>
                      {statusLabel(item)}
                    </span>
                    {item.category ? (
                      <span className="rounded-full bg-[var(--bg-color-component-hover)] px-1.5 py-0.5 text-xs text-[var(--text-color-secondary)]">
                        {item.category}
                      </span>
                    ) : null}
                  </div>
                  <p className="m-0 mt-0.5 text-xs text-[var(--text-color-secondary)]">
                    {item.summary || modeLabel(item.credentialMode)}
                  </p>
                  <p className="m-0 mt-0.5 text-xs text-[var(--text-color-secondary)]">
                    <span>{modeLabel(item.credentialMode)}</span>
                    {item.installCount > 0 ? (
                      <span>
                        {' · '}
                        {t('aiChatUser.settings.mcpInstallCount', { count: item.installCount })}
                      </span>
                    ) : null}
                  </p>
                  {item.missingFields.length > 0 ? (
                    <p className="m-0 mt-1 text-xs text-[var(--warning-color-6)]">
                      {missingText(item)}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {item.installed ? (
                    <CwSwitch
                      value={item.enabled}
                      disabled={busyId === item.id || !item.canEnable}
                      onChange={(next: boolean) => deps.setMcpEnabled?.(item, next)}
                    />
                  ) : null}
                  {item.credentialMode === 'oauth' && (!item.installed || !item.configured) ? (
                    <CwButton
                      type="primary"
                      variant="solid"
                      size="compact"
                      loading={busyId === item.id || connectingId === item.id}
                      onClick={() => void connect(item)}
                    >
                      {t('aiChatUser.settings.mcpConnect')}
                    </CwButton>
                  ) : item.credentialMode === 'oauth' ? (
                    <CwButton
                      type="default"
                      variant="text"
                      size="compact"
                      loading={busyId === item.id || connectingId === item.id}
                      onClick={() => void connect(item)}
                    >
                      {t('aiChatUser.settings.mcpReauthorize')}
                    </CwButton>
                  ) : !item.installed || !item.configured ? (
                    <CwButton
                      type="primary"
                      variant="solid"
                      size="compact"
                      loading={busyId === item.id && editingId === item.id}
                      onClick={() => startEdit(item)}
                    >
                      {item.installed
                        ? t('aiChatUser.settings.mcpReconfigure')
                        : t('aiChatUser.settings.mcpInstall')}
                    </CwButton>
                  ) : (
                    <CwButton
                      type="default"
                      variant="text"
                      size="compact"
                      onClick={() => startEdit(item)}
                    >
                      {t('aiChatUser.settings.mcpReconfigure')}
                    </CwButton>
                  )}
                  {item.installed ? (
                    <button
                      type="button"
                      className="shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-1.5 text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50"
                      disabled={busyId === item.id}
                      aria-label={t('aiChatUser.settings.mcpUninstall')}
                      onClick={() => deps.uninstallMcp?.(item)}
                    >
                      <CwIcon name="common--action--trash-line" prefix="icon" size={1} />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* 安装 / 配置表单：自建地址 + 该条目声明的凭据字段 */}
              {editingId === item.id && item.credentialMode !== 'oauth' ? (
                <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border-color)] pt-3">
                  {item.needServerUrl ? (
                    <CwInput
                      size="small"
                      label={t('aiChatUser.settings.mcpServerUrlLabel')}
                      showLabel
                      value={serverUrlDraft}
                      placeholder={t('aiChatUser.settings.mcpServerUrlPlaceholder')}
                      onChange={(value: string) => setServerUrlDraft(value)}
                    />
                  ) : null}
                  {item.credentialFields.map((field) => (
                    <div key={field.key} className="flex flex-col gap-1">
                      <CwInput
                        size="small"
                        type={field.secret ? 'password' : 'text'}
                        label={field.label}
                        showLabel
                        value={credentialDrafts[field.key] ?? ''}
                        placeholder={
                          field.configured
                            ? t('aiChatUser.settings.mcpCredentialKeep')
                            : t('aiChatUser.settings.mcpCredentialPlaceholder')
                        }
                        onChange={(value: string) =>
                          setCredentialDrafts((prev) => ({ ...prev, [field.key]: value }))
                        }
                      />
                      {field.help ? (
                        <span className="text-xs text-[var(--text-color-secondary)]">
                          {field.help}
                        </span>
                      ) : null}
                    </div>
                  ))}
                  <div className="flex items-center justify-end gap-2">
                    <CwButton
                      type="default"
                      variant="text"
                      size="compact"
                      disabled={saving}
                      onClick={() => cancelEdit()}
                    >
                      {t('aiChatUser.settings.mcpCancel')}
                    </CwButton>
                    <CwButton
                      type="primary"
                      variant="solid"
                      size="compact"
                      loading={saving}
                      disabled={saving}
                      onClick={() => void submit(item)}
                    >
                      {item.installed
                        ? t('aiChatUser.settings.mcpSave')
                        : t('aiChatUser.settings.mcpInstall')}
                    </CwButton>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default BsAiChatMcpMarketPanel
