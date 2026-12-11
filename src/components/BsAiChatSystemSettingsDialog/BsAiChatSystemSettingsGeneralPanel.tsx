import type { AppearanceMode } from '@zengchaowu/shared/types/appearance'
import CwGrid from '../CwGrid/CwGrid'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwSwitch from '../CwSwitch/CwSwitch'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatSystemSettingsDeps } from './types'
import type { SettingsThemeOption } from './BsAiChatSystemSettingsNarrowPanel'
import {
  applyShellModuleSwitch,
  buildShellModuleStatusText,
  isShellModuleSwitchDisabled,
  isShellModuleSwitchOn,
  isShellModuleSwitchShown,
} from './settingsPanelHelpers'

/** `BsAiChatSystemSettingsGeneralPanel` 的 props */
export interface BsAiChatSystemSettingsGeneralPanelProps {
  /** 宿主注入的产品依赖 */
  deps: AiChatSystemSettingsDeps
  /** 主题选项 */
  themeOptions: SettingsThemeOption[]
  /** 选择主题 */
  onSelectTheme: (value: AppearanceMode) => void
}

/**
 * 设置页宽屏「通用」分类面板：外观 / 语言 / 下载目录 / 本机能力 / 客户端 / 关于
 *
 * 从 BsAiChatSystemSettingsDialog 拆出的可视区块，行为与原内联实现一致。
 */
export function BsAiChatSystemSettingsGeneralPanel({
  deps,
  themeOptions,
  onSelectTheme,
}: BsAiChatSystemSettingsGeneralPanelProps) {
  const t = useAiChatUserText()

  /** 「本机能力」：桌面端列模块，移动端用 Capacitor 能力补位 */
  const hasLocalCapabilities =
    (deps.showShellModules && deps.shellModules.length > 0) ||
    deps.showDeviceRemoteControl ||
    deps.v2raySupported ||
    deps.showGithubHostsFix

  const showClientDownloadSection = deps.showMobileAppDownload || deps.showDesktopClientDownload

  const showLanguageSection = Boolean(
    deps.language && deps.languageLabel && deps.languageOptions?.length && deps.setLanguage,
  )

  return (
    <>
      <section aria-labelledby="ai-chat-settings-theme">
        <h3
          id="ai-chat-settings-theme"
          className="mb-3 m-0 text-sm font-medium text-[var(--text-color-primary)]"
        >
          {t('aiChatUser.settings.themeSection')}
        </h3>
        <CwGrid
          columns={3}
          gutter={8}
          rowGap={8}
          align="top"
          justify="start"
          role="radiogroup"
          aria-labelledby="ai-chat-settings-theme"
        >
          {themeOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={deps.appearanceMode === opt.value}
              className={[
                'flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-sm transition-colors',
                deps.appearanceMode === opt.value
                  ? 'border-[var(--brand-color-6)] bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-primary)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelectTheme(opt.value)}
            >
              <CwIcon name={opt.icon} prefix="icon" size={1.25} />
              <span>{opt.label}</span>
            </button>
          ))}
        </CwGrid>
      </section>

      {showLanguageSection ? (
        <section className="mt-6" aria-labelledby="ai-chat-settings-language">
          <h3
            id="ai-chat-settings-language"
            className="mb-3 m-0 text-sm font-medium text-[var(--text-color-primary)]"
          >
            {deps.languageLabel}
          </h3>
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-color)] p-1"
            role="radiogroup"
            aria-label={deps.languageLabel}
          >
            {deps.languageOptions?.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={deps.language === opt.value}
                className={[
                  'cursor-pointer rounded-lg border-0 px-3 py-2 text-sm transition-colors',
                  deps.language === opt.value
                    ? 'bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-primary)]'
                    : 'bg-transparent text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => deps.setLanguage?.(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {deps.showDownloadDirectory ? (
        <section className="mt-6" aria-labelledby="ai-chat-settings-download-directory">
          <h3
            id="ai-chat-settings-download-directory"
            className="mb-3 m-0 text-sm font-medium text-[var(--text-color-primary)]"
          >
            {t('aiChatUser.settings.downloadDirectory')}
          </h3>
          <button
            type="button"
            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-3 text-left hover:bg-[var(--bg-color-component-hover)] disabled:cursor-wait disabled:opacity-60"
            disabled={deps.downloadDirectoryBusy}
            onClick={() => deps.selectDownloadDirectory?.()}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm text-[var(--text-color-primary)]">
                {deps.downloadDirectory || t('aiChatUser.settings.downloadDirectoryDefault')}
              </span>
            </span>
            {deps.downloadDirectoryBusy ? (
              <CwLoading type="spinner" size="small" />
            ) : (
              <CwIcon
                name="common--action--open-line"
                prefix="icon"
                size={1.125}
                className="shrink-0 text-[var(--text-color-secondary)]"
              />
            )}
          </button>
        </section>
      ) : null}

      {hasLocalCapabilities ? (
        <section className="mt-6" aria-labelledby="ai-chat-settings-local-capabilities">
          <h3
            id="ai-chat-settings-local-capabilities"
            className="mb-3 m-0 text-sm font-medium text-[var(--text-color-primary)]"
          >
            {t('aiChatUser.settings.localCapabilities')}
          </h3>
          <div className="flex flex-col gap-2">
            {/* 移动端：Capacitor 受控协助（桌面端对应 deviceFarm 模块行） */}
            {deps.showDeviceRemoteControl ? (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-color)] px-3 py-3">
                <div className="min-w-0">
                  <p className="m-0 text-sm text-[var(--text-color-primary)]">
                    {t('aiChatUser.settings.deviceAssist')}
                  </p>
                  <p className="m-0 mt-1 text-xs text-[var(--text-color-secondary)]">
                    {deps.deviceAgentStatusText}
                  </p>
                  {!deps.deviceAgentAccessibilityReady ? (
                    <p className="m-0 mt-1 text-xs text-[var(--error-color-6)]">
                      {t('aiChatUser.settings.accessibilityNeed')}
                    </p>
                  ) : null}
                  {deps.deviceAgentError ? (
                    <p className="m-0 mt-1 text-xs text-[var(--error-color-6)]">
                      {deps.deviceAgentError}
                    </p>
                  ) : null}
                  {!deps.deviceAgentAccessibilityReady ? (
                    <button
                      type="button"
                      className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                      onClick={() => deps.openDeviceAgentAccessibilitySettings()}
                    >
                      <CwIcon name="common--nav--settings-line" prefix="icon" size={1} />
                      {t('aiChatUser.settings.openAccessibility')}
                    </button>
                  ) : null}
                </div>
                <CwSwitch
                  value={deps.deviceAgentRunning}
                  disabled={deps.deviceAgentBusy}
                  onChange={deps.setDeviceRemoteControl}
                />
              </div>
            ) : null}
            {/* 移动端：Capacitor 网络加速（桌面端对应 v2ray 模块行） */}
            {deps.v2raySupported && !deps.showShellModules ? (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-color)] px-3 py-3">
                <div className="min-w-0">
                  <p className="m-0 text-sm text-[var(--text-color-primary)]">{deps.v2rayTitle}</p>
                  <p className="m-0 mt-1 text-xs text-[var(--text-color-secondary)]">
                    {deps.v2rayStatusText}
                  </p>
                  {deps.v2rayError ? (
                    <p className="m-0 mt-1 text-xs text-[var(--error-color-6)]">
                      {deps.v2rayError}
                    </p>
                  ) : null}
                </div>
                <CwSwitch
                  value={deps.v2rayRunning}
                  disabled={deps.v2rayBusy}
                  onChange={deps.setV2rayEnabled}
                />
              </div>
            ) : null}
            {/* 桌面端：GitHub 固定 IP 解析（写系统 hosts） */}
            {deps.showGithubHostsFix ? (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-color)] px-3 py-3">
                <div className="min-w-0">
                  <p className="m-0 text-sm text-[var(--text-color-primary)]">
                    {t('aiChatUser.settings.githubHosts')}
                  </p>
                  <p className="m-0 mt-1 text-xs text-[var(--text-color-secondary)]">
                    {deps.githubHostsSubtitle}
                  </p>
                </div>
                <CwSwitch
                  value={deps.githubHostsEnabled}
                  disabled={deps.githubHostsBusy}
                  onChange={deps.setGithubHostsEnabled}
                />
              </div>
            ) : null}
            {deps.shellModules.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-color)] px-3 py-3"
              >
                <div className="min-w-0">
                  <p className="m-0 text-sm text-[var(--text-color-primary)]">{item.title}</p>
                  <p className="m-0 mt-1 text-xs text-[var(--text-color-secondary)]">
                    {item.description}
                  </p>
                  <p
                    className={[
                      'm-0 mt-1 text-xs',
                      item.status.available === false
                        ? 'text-[var(--error-color-6)]'
                        : 'text-[var(--text-color-secondary)]',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {buildShellModuleStatusText(item, deps, t)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.hasUi ? (
                    <button
                      type="button"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-color)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)] disabled:cursor-wait disabled:opacity-50"
                      disabled={deps.shellModuleBusyId === item.id}
                      onClick={() => deps.openShellModulePanel(item)}
                    >
                      {t('aiChatUser.settings.actionSettings')}
                    </button>
                  ) : null}
                  {isShellModuleSwitchShown(item) ? (
                    <CwSwitch
                      value={isShellModuleSwitchOn(item)}
                      disabled={isShellModuleSwitchDisabled(item, deps)}
                      onChange={(next: boolean) => applyShellModuleSwitch(item, next, deps)}
                    />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          {deps.shellModuleError ? (
            <p className="m-0 mt-2 text-xs text-[var(--error-color-6)]">{deps.shellModuleError}</p>
          ) : null}
        </section>
      ) : null}

      {showClientDownloadSection ? (
        <section className="mt-6" aria-labelledby="ai-chat-settings-client">
          <h3
            id="ai-chat-settings-client"
            className="mb-3 m-0 text-sm font-medium text-[var(--text-color-primary)]"
          >
            {t('aiChatUser.settings.client')}
          </h3>
          <div className="flex flex-wrap gap-2">
            {deps.showDesktopClientDownload ? (
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50"
                disabled={deps.desktopClientDownloadBusy}
                onClick={() => deps.downloadDesktopClient()}
              >
                <CwIcon name="common--action--download-line" prefix="icon" size={1} />
                {t('aiChatUser.settings.downloadDesktopClient', {
                  client: deps.desktopClientDownloadLabel,
                })}
              </button>
            ) : null}
            {deps.showMobileAppDownload ? (
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50"
                disabled={deps.mobileAppDownloadBusy}
                onClick={() => deps.downloadMobileApp()}
              >
                <CwIcon name="common--action--download-line" prefix="icon" size={1} />
                {t('aiChatUser.settings.downloadAndroidApp')}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {deps.showAboutSection ? (
        <section className="mt-6" aria-labelledby="ai-chat-settings-about">
          <h3
            id="ai-chat-settings-about"
            className="mb-3 m-0 text-sm font-medium text-[var(--text-color-primary)]"
          >
            {t('aiChatUser.settings.about')}
          </h3>
          <p className="m-0 mb-3 text-sm text-[var(--text-color-secondary)]">
            {t('aiChatUser.settings.versionValue', { version: deps.versionLabel })}
          </p>
          <button
            type="button"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)] disabled:opacity-50"
            disabled={deps.checkingUpdate}
            onClick={() => deps.onCheckUpdate()}
          >
            {t('aiChatUser.settings.checkUpdate')}
          </button>
        </section>
      ) : null}
    </>
  )
}