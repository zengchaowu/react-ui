import type { AppearanceMode } from '@zengchaowu/shared/types/appearance'
import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import BsAiChatPointsRechargeChip from '../BsAiChatPointsRechargeChip/BsAiChatPointsRechargeChip'
import BsAiChatWalletRechargeChip from '../BsAiChatWalletRechargeChip/BsAiChatWalletRechargeChip'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwCell from '../CwCell/CwCell'
import CwCellGroup from '../CwCell/CwCellGroup'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwSwitch from '../CwSwitch/CwSwitch'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatSystemSettingsDeps } from './types'
import {
  applyShellModuleSwitch,
  buildShellModuleStatusText,
  isShellModuleSwitchDisabled,
  isShellModuleSwitchOn,
  isShellModuleSwitchShown,
} from './settingsPanelHelpers'

/** 主题选项（由 Shell 依据当前语言生成） */
export interface SettingsThemeOption {
  value: AppearanceMode
  label: string
  icon: string
}

/** `BsAiChatSystemSettingsNarrowPanel` 的 props */
export interface BsAiChatSystemSettingsNarrowPanelProps {
  /** 宿主注入的产品依赖 */
  deps: AiChatSystemSettingsDeps
  /** 主题选项 */
  themeOptions: SettingsThemeOption[]
  /** 选择主题 */
  onSelectTheme: (value: AppearanceMode) => void
}

/**
 * 设置页窄屏（全屏页）内容：账户 / 外观 / 语言 / 本机能力 / 客户端下载 / 关于
 *
 * 从 BsAiChatSystemSettingsDialog 拆出的可视区块，行为与原内联实现一致；
 * 小程序 / App 全屏形态只走这一支。
 */
export function BsAiChatSystemSettingsNarrowPanel({
  deps,
  themeOptions,
  onSelectTheme,
}: BsAiChatSystemSettingsNarrowPanelProps) {
  const t = useAiChatUserText()

  /** 窄屏：设备协助行的状态说明（状态 + 无障碍提示 + 错误） */
  const deviceAgentSubtitle = [
    deps.deviceAgentStatusText,
    !deps.deviceAgentAccessibilityReady ? t('aiChatUser.settings.accessibilityNeed') : '',
    deps.deviceAgentError,
  ]
    .filter(Boolean)
    .join('；')

  /** 窄屏：网络加速行的状态说明（状态 + 错误，去重避免 error 时重复两次） */
  const v2raySubtitle = [...new Set([deps.v2rayStatusText, deps.v2rayError].filter(Boolean))].join(
    '；',
  )

  const showLanguageSection = Boolean(
    deps.language && deps.languageLabel && deps.languageOptions?.length && deps.setLanguage,
  )

  const showClientDownloadSection =
    deps.showMobileAppDownload || deps.showDesktopClientDownload

  return (
    <>
      <div key={deps.accountPanelKey} className="flex min-w-0 flex-col">
        <CwCellGroup appearance="compact-row">
          <CwCell
            clickable={false}
            showArrow={false}
            contentSlot={
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full">
                  <CwAvatar
                    src={deps.avatarSrc}
                    fallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
                    text={deps.displayName}
                    shape="circle"
                    size={3}
                  />
                  {deps.isLoggedIn ? (
                    <button
                      type="button"
                      className="absolute inset-0 z-[var(--z-index-above)] cursor-pointer rounded-full bg-transparent disabled:cursor-wait"
                      disabled={deps.avatarUploading}
                      aria-label={t('aiChatUser.settings.changeAvatar')}
                      onClick={() => deps.openAvatarCropper()}
                    />
                  ) : (
                    <button
                      type="button"
                      className="absolute inset-0 z-[var(--z-index-above)] cursor-pointer rounded-full bg-transparent"
                      aria-label={t('aiChatUser.settings.login')}
                      onClick={() => deps.onLogin()}
                    />
                  )}
                  {deps.avatarUploading ? (
                    <div
                      className="pointer-events-none absolute inset-0 z-[var(--z-index-above-top)] flex items-center justify-center rounded-full bg-[var(--bg-color-container)]/80"
                      aria-hidden="true"
                    >
                      <CwLoading type="spinner" size="small" />
                    </div>
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  {!deps.isLoggedIn ? (
                    <button
                      type="button"
                      className="m-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-base font-medium text-[var(--text-color-primary)]"
                      onClick={() => deps.onLogin()}
                    >
                      {deps.displayName}
                    </button>
                  ) : (
                    <p className="m-0 truncate text-base font-medium text-[var(--text-color-primary)]">
                      {deps.displayName}
                    </p>
                  )}
                </div>
              </div>
            }
          />
          {deps.isLoggedIn ? (
            <CwCell
              title={t('aiChatUser.settings.phoneLabel')}
              clickable
              showArrow
              showUnderline={deps.showWechatBind || !!deps.wechatNickname}
              onClick={() => deps.openBindPhone()}
              rightSlot={
                <span className="text-sm text-[var(--text-color-secondary)]">
                  {deps.phoneBindLabel}
                </span>
              }
            />
          ) : null}
          {deps.showWechatBind ? (
            <CwCell
              title={t('aiChatUser.settings.wechatLabel')}
              clickable
              showArrow
              showUnderline={false}
              onClick={() => deps.openBindWechat()}
              rightSlot={
                <span className="text-sm text-[var(--text-color-secondary)]">
                  {deps.wechatBindLabel}
                </span>
              }
            />
          ) : deps.isLoggedIn && deps.wechatNickname ? (
            <CwCell
              title={t('aiChatUser.settings.wechatLabel')}
              clickable={false}
              showArrow={false}
              showUnderline={false}
              rightSlot={
                <span className="text-sm text-[var(--text-color-secondary)]">
                  {deps.wechatNickname}
                </span>
              }
            />
          ) : null}
        </CwCellGroup>

        {deps.isLoggedIn ? (
          <CwCellGroup appearance="compact-row">
            <CwCell
              title={t('aiChatUser.settings.pointsBalance')}
              clickable
              showArrow
              onClick={() => deps.openPointsRecords()}
              rightSlot={
                <BsAiChatPointsRechargeChip
                  variant="sidebar"
                  text={deps.pointsText}
                  ariaLabel={deps.pointsAriaLabel}
                  recharge={deps.openPointsRecharge}
                />
              }
            />
            <CwCell
              title={t('aiChatUser.common.walletBalance')}
              clickable
              showArrow
              showUnderline={false}
              onClick={() => deps.openWalletRecords()}
              rightSlot={
                <BsAiChatWalletRechargeChip
                  variant="sidebar"
                  text={deps.walletText}
                  ariaLabel={deps.walletAriaLabel}
                  recharge={deps.openWalletRecharge}
                  refreshOnMount={deps.refreshWalletBalance}
                />
              }
            />
          </CwCellGroup>
        ) : null}
      </div>

      <CwCellGroup appearance="compact-row">
        {themeOptions.map((opt) => (
          <CwCell
            key={opt.value}
            clickable
            showArrow={false}
            showUnderline={opt.value !== 'system'}
            onClick={() => onSelectTheme(opt.value)}
            titleSlot={
              <span className="inline-flex min-w-0 items-center gap-2">
                <CwIcon name={opt.icon} prefix="icon" size={1.125} className="shrink-0" />
                <span className="min-w-0 truncate">{opt.label}</span>
              </span>
            }
            rightSlot={
              deps.appearanceMode === opt.value ? (
                <CwIcon
                  name="common--status--check-line"
                  prefix="icon"
                  size={1.125}
                  className="text-[var(--brand-color-6)]"
                  aria-hidden="true"
                />
              ) : null
            }
          />
        ))}
      </CwCellGroup>

      {showLanguageSection ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            title={deps.languageLabel}
            clickable={false}
            showArrow={false}
            showUnderline={false}
            rightSlot={
              <div
                className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-color)] p-0.5"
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
                      'cursor-pointer rounded-md border-0 px-2 py-1 text-xs transition-colors',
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
            }
          />
        </CwCellGroup>
      ) : null}

      {deps.showDownloadDirectory ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            title={t('aiChatUser.settings.downloadDirectory')}
            subtitle={deps.downloadDirectory || t('aiChatUser.settings.downloadDirectoryDefault')}
            clickable={!deps.downloadDirectoryBusy}
            showArrow
            showUnderline={false}
            onClick={() => deps.selectDownloadDirectory?.()}
            rightSlot={deps.downloadDirectoryBusy ? <CwLoading type="spinner" size="small" /> : null}
          />
        </CwCellGroup>
      ) : null}

      {deps.showDeviceRemoteControl ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            title={t('aiChatUser.settings.allowDeviceAssist')}
            subtitle={deviceAgentSubtitle}
            clickable={false}
            showArrow={false}
            showUnderline={!deps.deviceAgentAccessibilityReady}
            titleRightSlot={
              <CwSwitch
                value={deps.deviceAgentRunning}
                disabled={deps.deviceAgentBusy}
                size="medium"
                onChange={deps.setDeviceRemoteControl}
              />
            }
          />
          {!deps.deviceAgentAccessibilityReady ? (
            <CwCell
              title={t('aiChatUser.settings.openAccessibility')}
              clickable
              showArrow
              showUnderline={false}
              onClick={() => deps.openDeviceAgentAccessibilitySettings()}
            />
          ) : null}
        </CwCellGroup>
      ) : null}

      {deps.v2raySupported && !deps.showShellModules ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            title={t('aiChatUser.settings.allowV2ray')}
            subtitle={v2raySubtitle}
            clickable={false}
            showArrow={false}
            showUnderline={false}
            titleRightSlot={
              <CwSwitch
                value={deps.v2rayRunning}
                disabled={deps.v2rayBusy}
                size="medium"
                onChange={deps.setV2rayEnabled}
              />
            }
          />
        </CwCellGroup>
      ) : null}

      <CwCellGroup appearance="compact-row">
        <CwCell
          title={t('aiChatUser.settings.fridaStore')}
          subtitle={t('aiChatUser.settings.fridaStoreDescription')}
          clickable
          showArrow
          showUnderline={false}
          onClick={() => deps.openFridaStoreSite()}
        />
      </CwCellGroup>

      {deps.showShellModules && deps.shellModules.length ? (
        <CwCellGroup appearance="compact-row">
          {deps.shellModules.map((item, index) => (
            <CwCell
              key={item.id}
              title={item.title}
              clickable={false}
              showArrow={false}
              showUnderline={index < deps.shellModules.length - 1}
              subtitleSlot={
                <div className="mt-0.5 flex flex-col gap-0.5">
                  {item.description ? (
                    <span className="text-xs leading-snug text-[var(--text-color-secondary)]">
                      {item.description}
                    </span>
                  ) : null}
                  <span
                    className={[
                      'text-xs leading-snug',
                      item.status.available === false
                        ? 'text-[var(--error-color-6)]'
                        : 'text-[var(--text-color-secondary)]',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {buildShellModuleStatusText(item, deps, t)}
                  </span>
                </div>
              }
              rightSlot={
                <>
                  {item.hasUi ? (
                    <button
                      type="button"
                      className="cursor-pointer border-0 bg-transparent p-0 text-sm text-[var(--brand-color-6)] disabled:cursor-wait disabled:opacity-50"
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
                      size="medium"
                      onChange={(next: boolean) => applyShellModuleSwitch(item, next, deps)}
                    />
                  ) : null}
                </>
              }
            />
          ))}
        </CwCellGroup>
      ) : null}

      {deps.shellModuleError ? (
        <p className="m-0 px-3 pb-2 text-xs text-[var(--error-color-6)]">{deps.shellModuleError}</p>
      ) : null}

      {deps.showGithubHostsFix ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            title={t('aiChatUser.settings.githubHosts')}
            subtitle={deps.githubHostsSubtitle}
            clickable={false}
            showArrow={false}
            showUnderline={false}
            titleRightSlot={
              <CwSwitch
                value={deps.githubHostsEnabled}
                disabled={deps.githubHostsBusy}
                size="medium"
                onChange={deps.setGithubHostsEnabled}
              />
            }
          />
        </CwCellGroup>
      ) : null}

      {showClientDownloadSection ? (
        <CwCellGroup appearance="compact-row">
          {deps.showDesktopClientDownload ? (
            <CwCell
              title={t('aiChatUser.settings.downloadDesktopClient', {
                client: deps.desktopClientDownloadLabel,
              })}
              clickable={!deps.desktopClientDownloadBusy}
              showArrow
              showUnderline={deps.showMobileAppDownload}
              onClick={() => deps.downloadDesktopClient()}
              rightSlot={
                deps.desktopClientDownloadBusy ? <CwLoading type="spinner" size="small" /> : null
              }
            />
          ) : null}
          {deps.showMobileAppDownload ? (
            <CwCell
              title={t('aiChatUser.settings.downloadAndroidApp')}
              clickable={!deps.mobileAppDownloadBusy}
              showArrow
              showUnderline={false}
              onClick={() => deps.downloadMobileApp()}
              rightSlot={
                deps.mobileAppDownloadBusy ? <CwLoading type="spinner" size="small" /> : null
              }
            />
          ) : null}
        </CwCellGroup>
      ) : null}

      {deps.showAboutSection ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            title={t('aiChatUser.settings.version')}
            clickable={false}
            showArrow={false}
            rightSlot={
              <span className="text-sm text-[var(--text-color-secondary)]">
                {deps.versionLabel}
              </span>
            }
          />
          <CwCell
            title={t('aiChatUser.settings.checkUpdate')}
            clickable={!deps.checkingUpdate}
            showArrow={false}
            showUnderline={false}
            onClick={() => deps.onCheckUpdate()}
            rightSlot={
              deps.checkingUpdate ? (
                <CwLoading type="spinner" size="small" />
              ) : (
                <CwIcon name="common--action--refresh-line" prefix="icon" size={1.125} />
              )
            }
          />
        </CwCellGroup>
      ) : null}

      {deps.isLoggedIn ? (
        <CwCellGroup appearance="compact-row">
          <CwCell
            clickable
            showArrow={false}
            showUnderline={true}
            onClick={() => deps.onLogout()}
            titleSlot={
              <span className="block w-full text-center text-sm text-[var(--error-color-6)]">
                {t('aiChatUser.settings.logout')}
              </span>
            }
          />
          <CwCell
            clickable={!deps.closingAccount}
            showArrow={false}
            showUnderline={false}
            onClick={() => deps.onCloseAccount()}
            titleSlot={
              <span className="flex w-full items-center justify-center gap-1.5 text-sm text-[var(--error-color-6)]">
                {deps.closingAccount ? <CwLoading type="spinner" size="small" /> : null}
                {deps.closingAccount
                  ? t('aiChatUser.settings.closingAccount')
                  : t('aiChatUser.settings.closeAccount')}
              </span>
            }
          />
        </CwCellGroup>
      ) : null}
    </>
  )
}