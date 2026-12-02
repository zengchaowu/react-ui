import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import type { AppearanceMode } from '@zengchaowu/shared/types/appearance'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import BsAiChatPointsRechargeChip from '../BsAiChatPointsRechargeChip/BsAiChatPointsRechargeChip'
import BsAiChatWalletRechargeChip from '../BsAiChatWalletRechargeChip/BsAiChatWalletRechargeChip'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwCell from '../CwCell/CwCell'
import CwCellGroup from '../CwCell/CwCellGroup'
import CwDiv from '../CwDiv/CwDiv'
import CwGrid from '../CwGrid/CwGrid'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwNavBar from '../CwNavBar/CwNavBar'
import { CW_NAV_BAR_ICON_BUTTON_CLASS } from '@zengchaowu/ui-shared/components/CwNavBar/styles'
import CwSwitch from '../CwSwitch/CwSwitch'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatShellModuleItem, AiChatSystemSettingsDeps } from './types'

/** 命令式句柄：宿主可在登录态同步后切到「账户」分类 */
export interface BsAiChatSystemSettingsDialogHandle {
  showAccountPanel: () => Promise<void>
}

export interface BsAiChatSystemSettingsDialogProps {
  close: () => void
  /** 窄屏全屏页，不用居中弹窗 */
  narrow?: boolean
  /** 宿主注入的账户 / 外观 / 壳能力等产品依赖 */
  deps: AiChatSystemSettingsDeps
}

type SettingsNavKey = 'general' | 'account'

type V2rayModuleState = 'stopped' | 'starting' | 'running' | 'error'

const NAV_BTN_CLASS =
  'flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 px-2.5 py-2 text-left text-sm transition-colors'

/**
 * 桌面端 v2ray 的运行态直接取模块列表里的 status（主进程实时维护），
 * 不再等设置页打开后单独异步拉一次，避免开关先「关」后「开」闪一下。
 */
function readV2rayModuleState(item: AiChatShellModuleItem): V2rayModuleState {
  const state = item.status.state
  if (state === 'starting' || state === 'running' || state === 'error') return state
  return item.status.active === true ? 'running' : 'stopped'
}

export const BsAiChatSystemSettingsDialog = forwardRef<
  BsAiChatSystemSettingsDialogHandle,
  BsAiChatSystemSettingsDialogProps
>(function BsAiChatSystemSettingsDialog({ close, narrow = false, deps }, ref) {
  const t = useAiChatUserText()

  /** 宽屏分类面板的当前选中项（纯 UI 状态） */
  const [activeNav, setActiveNav] = useState<SettingsNavKey>('general')

  const navItems = useMemo<
    Array<{
      key: SettingsNavKey
      label: string
      icon: string
    }>
  >(
    () => [
      {
        key: 'general',
        label: t('aiChatUser.settings.navGeneral'),
        icon: 'common--nav--settings-line',
      },
      {
        key: 'account',
        label: t('aiChatUser.settings.navAccount'),
        icon: 'common--user--user-line',
      },
    ],
    [t],
  )

  const themeOptions = useMemo<
    Array<{
      value: AppearanceMode
      label: string
      icon: string
    }>
  >(
    () => [
      { value: 'light', label: t('aiChatUser.settings.themeLight'), icon: 'theme--light-mode' },
      { value: 'dark', label: t('aiChatUser.settings.themeDark'), icon: 'theme--dark-mode' },
      {
        value: 'system',
        label: t('aiChatUser.settings.themeSystem'),
        icon: 'theme--follow-system',
      },
    ],
    [t],
  )

  function onSelectTheme(value: AppearanceMode) {
    deps.setAppearanceMode(value)
  }

  /** 宿主登录态同步后切到「账户」分类 */
  const showAccountPanel = useCallback(async () => {
    // 等价 Vue 的 `await nextTick()`：先同步提交这次分类切换再返回
    flushSync(() => {
      setActiveNav('account')
    })
  }, [])

  useImperativeHandle(ref, () => ({ showAccountPanel }), [showAccountPanel])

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

  function shellModuleStatusText(item: AiChatShellModuleItem): string {
    if (item.id === 'v2ray') {
      const state = readV2rayModuleState(item)
      if (state === 'running') return t('aiChatUser.settings.connectedForward')
      if (state === 'starting') return t('aiChatUser.settings.connecting')
      if (state === 'error') return deps.v2rayError || t('aiChatUser.settings.startFailed')
      return deps.v2rayError
        ? t('aiChatUser.settings.moduleOffWithError', { error: deps.v2rayError })
        : t('aiChatUser.settings.moduleOff')
    }
    if (item.status.available === false) {
      return item.status.error || t('aiChatUser.settings.unavailable')
    }
    // agent 类模块没有 enable/disable，用 running 表达常驻进程状态
    if (typeof item.status.running === 'boolean') {
      return item.status.running
        ? t('aiChatUser.settings.running')
        : t('aiChatUser.settings.notRunning')
    }
    return item.status.enabled
      ? t('aiChatUser.settings.enabled')
      : t('aiChatUser.settings.notEnabled')
  }

  /** 行内开关：v2ray 走宿主的网络加速能力，其余模块走 enable/disable action。 */
  function shellModuleSwitchShown(item: AiChatShellModuleItem): boolean {
    // fridaStore 管的是「一个个可安装的 Frida 模块」，开关需要 module_key，
    // 统一在 /frida-store 页面里逐模块启停，这里不提供总开关。
    if (item.id === 'fridaStore') return false
    return (
      item.id === 'v2ray' ||
      Boolean(item.actions.includes('enable') && item.actions.includes('disable'))
    )
  }

  function shellModuleSwitchOn(item: AiChatShellModuleItem): boolean {
    return item.id === 'v2ray'
      ? readV2rayModuleState(item) === 'running'
      : Boolean(item.status.enabled)
  }

  function shellModuleSwitchDisabled(item: AiChatShellModuleItem): boolean {
    return item.id === 'v2ray'
      ? deps.v2rayBusy
      : item.status.available === false || deps.shellModuleBusyId === item.id
  }

  function onShellModuleSwitch(item: AiChatShellModuleItem, next: boolean) {
    if (item.id === 'v2ray') deps.setV2rayEnabled(next)
    else deps.setShellModuleEnabled(item, next)
  }

  /** 窄屏「本机能力」：桌面端列模块，移动端用 Capacitor 能力补位，保持同一区块同一行样式 */
  const hasLocalCapabilities =
    narrow ||
    (deps.showShellModules && deps.shellModules.length > 0) ||
    deps.showDeviceRemoteControl ||
    deps.v2raySupported ||
    deps.showGithubHostsFix

  /** 窄屏不切换分类，账户在上、其余区块接着往下排 */
  const showAccountPanelVisible = narrow || activeNav === 'account'
  const showGeneralPanel = narrow || activeNav === 'general'

  const showClientDownloadSection =
    deps.showMobileAppDownload || deps.showDesktopClientDownload

  /** 语言区块的显示条件（原模板里用了四处可选字段） */
  const showLanguageSection = Boolean(
    deps.language && deps.languageLabel && deps.languageOptions?.length && deps.setLanguage,
  )

  return (
    <div
      className={[
        'flex w-full min-w-0 overflow-hidden',
        narrow
          ? `ai-chat-system-settings--page h-full min-h-0 flex-col bg-[var(--bg-color-page)] ${APP_OVERLAY_SAFE_BOTTOM_CLASS}`
          : 'h-[min(32rem,calc(var(--app-viewport-height)-6rem))] min-h-[22rem] bg-[var(--bg-color-container)]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* 顶栏连同状态栏安全区一起铺容器底色，避免打包移动端后顶部出现灰条 */}
      {narrow ? (
        <div
          className={['shrink-0 bg-[var(--bg-color-container)]', APP_OVERLAY_SAFE_TOP_CLASS]
            .filter(Boolean)
            .join(' ')}
        >
          <CwNavBar
            appearance="full-width"
            bordered={false}
            title={t('aiChatUser.settings.title')}
            titleAlign="absolute"
            innerClass="px-1.5"
            texts={{ ariaLabel: t('aiChatUser.settings.title') }}
            leftSlot={
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('aiChatUser.common.back')}
                onClick={() => close()}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
            }
          />
        </div>
      ) : null}

      {!narrow ? (
        <nav
          className="flex w-[10.5rem] shrink-0 flex-col gap-0.5 bg-[var(--bg-color-container)] p-2"
          aria-label={t('aiChatUser.settings.categoriesAria')}
        >
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={[
                NAV_BTN_CLASS,
                activeNav === item.key
                  ? 'bg-[var(--bg-color-component-hover)] text-[var(--text-color-primary)]'
                  : 'bg-transparent text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={activeNav === item.key ? 'page' : undefined}
              onClick={() => setActiveNav(item.key)}
            >
              <CwIcon name={item.icon} prefix="icon" size={1.125} className="shrink-0" />
              <span className="min-w-0 truncate">{item.label}</span>
            </button>
          ))}
        </nav>
      ) : null}

      <CwDiv
        className="min-h-0 min-w-0 flex-1"
        contentClass={
          narrow ? 'box-border flex min-h-full flex-col pb-5 pt-3' : 'box-border px-5 py-4'
        }
      >
        {narrow ? (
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
                  subtitle={
                    deps.downloadDirectory || t('aiChatUser.settings.downloadDirectoryDefault')
                  }
                  clickable={!deps.downloadDirectoryBusy}
                  showArrow
                  showUnderline={false}
                  onClick={() => deps.selectDownloadDirectory?.()}
                  rightSlot={
                    deps.downloadDirectoryBusy ? (
                      <CwLoading type="spinner" size="small" />
                    ) : null
                  }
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
                          {shellModuleStatusText(item)}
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
                        {shellModuleSwitchShown(item) ? (
                          <CwSwitch
                            value={shellModuleSwitchOn(item)}
                            disabled={shellModuleSwitchDisabled(item)}
                            size="medium"
                            onChange={(next: boolean) => onShellModuleSwitch(item, next)}
                          />
                        ) : null}
                      </>
                    }
                  />
                ))}
              </CwCellGroup>
            ) : null}

            {deps.shellModuleError ? (
              <p className="m-0 px-3 pb-2 text-xs text-[var(--error-color-6)]">
                {deps.shellModuleError}
              </p>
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
                      deps.desktopClientDownloadBusy ? (
                        <CwLoading type="spinner" size="small" />
                      ) : null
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
                      {deps.closingAccount ? (
                        <CwLoading type="spinner" size="small" />
                      ) : null}
                      {deps.closingAccount
                        ? t('aiChatUser.settings.closingAccount')
                        : t('aiChatUser.settings.closeAccount')}
                    </span>
                  }
                />
              </CwCellGroup>
            ) : null}
          </>
        ) : (
          <>
            {showAccountPanelVisible ? (
              <div key={deps.accountPanelKey} className="flex min-w-0 flex-col">
                <div className="flex items-center gap-4 pb-5">
                  <div className="relative shrink-0 overflow-hidden rounded-full">
                    <CwAvatar
                      src={deps.avatarSrc}
                      fallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
                      text={deps.displayName}
                      shape="circle"
                      size={4}
                    />
                    {deps.isLoggedIn ? (
                      <button
                        type="button"
                        className="absolute inset-0 z-[var(--z-index-above)] cursor-pointer rounded-full bg-transparent transition-colors hover:bg-[var(--overlay-scrim-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)] disabled:cursor-wait"
                        disabled={deps.avatarUploading}
                        aria-label={t('aiChatUser.settings.changeAvatar')}
                        title={t('aiChatUser.settings.changeAvatar')}
                        onClick={() => deps.openAvatarCropper()}
                      />
                    ) : (
                      <button
                        type="button"
                        className="absolute inset-0 z-[var(--z-index-above)] cursor-pointer rounded-full bg-transparent transition-colors hover:bg-[var(--overlay-scrim-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)]"
                        aria-label={t('aiChatUser.settings.login')}
                        title={t('aiChatUser.settings.login')}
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
                    {deps.isLoggedIn ? (
                      <p className="m-0 mt-1 flex min-w-0 items-center gap-1 text-sm text-[var(--text-color-secondary)]">
                        <span className="min-w-0 truncate">
                          {t('aiChatUser.settings.phonePrefix', { value: deps.phoneBindLabel })}
                        </span>
                        <button
                          type="button"
                          className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-0.5 text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                          aria-label={deps.phoneBindAriaLabel}
                          title={deps.phoneBindAriaLabel}
                          onClick={() => deps.openBindPhone()}
                        >
                          <CwIcon name={deps.phoneBindIcon} prefix="icon" size={1} />
                        </button>
                      </p>
                    ) : null}
                    {deps.showWechatBind ? (
                      <p className="m-0 mt-1 flex min-w-0 items-center gap-1 text-sm text-[var(--text-color-secondary)]">
                        <span className="min-w-0 truncate">
                          {t('aiChatUser.settings.wechatPrefix', { value: deps.wechatBindLabel })}
                        </span>
                        <button
                          type="button"
                          className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-0.5 text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                          aria-label={deps.wechatBindAriaLabel}
                          title={deps.wechatBindAriaLabel}
                          onClick={() => deps.openBindWechat()}
                        >
                          <CwIcon name={deps.wechatBindIcon} prefix="icon" size={1} />
                        </button>
                      </p>
                    ) : deps.wechatNickname ? (
                      <p className="m-0 mt-1 truncate text-sm text-[var(--text-color-secondary)]">
                        {t('aiChatUser.settings.wechatPrefix', { value: deps.wechatNickname })}
                      </p>
                    ) : null}
                  </div>
                </div>
                {deps.isLoggedIn ? (
                  <div className="mb-4">
                    <h3 className="mb-2 m-0 text-sm font-medium text-[var(--text-color-primary)]">
                      {t('aiChatUser.settings.points')}
                    </h3>
                    <BsAiChatPointsRechargeChip
                      variant="settings"
                      text={deps.pointsText}
                      ariaLabel={deps.pointsAriaLabel}
                      recharge={deps.openPointsRecharge}
                    />
                  </div>
                ) : null}
                {deps.isLoggedIn ? (
                  <div className="mb-4">
                    <h3 className="mb-2 m-0 text-sm font-medium text-[var(--text-color-primary)]">
                      {t('aiChatUser.settings.wallet')}
                    </h3>
                    <BsAiChatWalletRechargeChip
                      variant="settings"
                      text={deps.walletText}
                      ariaLabel={deps.walletAriaLabel}
                      recharge={deps.openWalletRecharge}
                      refreshOnMount={deps.refreshWalletBalance}
                    />
                  </div>
                ) : null}
                {deps.isLoggedIn && !narrow ? (
                  <button
                    type="button"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--error-color-6)] hover:bg-[var(--bg-color-component-hover)]"
                    onClick={() => deps.onLogout()}
                  >
                    <CwIcon name="common--action--logout-line" prefix="icon" size={1} />
                    {t('aiChatUser.settings.logout')}
                  </button>
                ) : null}
                {deps.isLoggedIn && !narrow ? (
                  <button
                    type="button"
                    className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--error-color-6)] hover:bg-[var(--bg-color-component-hover)] disabled:cursor-wait disabled:opacity-50"
                    disabled={deps.closingAccount}
                    onClick={() => deps.onCloseAccount()}
                  >
                    <CwIcon name="common--action--trash-line" prefix="icon" size={1} />
                    {t('aiChatUser.settings.closeAccount')}
                  </button>
                ) : null}
              </div>
            ) : null}

            {showGeneralPanel ? (
              <>
                <section
                  aria-labelledby="ai-chat-settings-theme"
                  className={[narrow && showAccountPanelVisible ? 'mt-6' : '']
                    .filter(Boolean)
                    .join(' ')}
                >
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
                          {deps.downloadDirectory ||
                            t('aiChatUser.settings.downloadDirectoryDefault')}
                        </span>
                      </span>
                      {deps.downloadDirectoryBusy ? (
                        <CwLoading type="spinner" size="small" />
                      ) : (
                        <CwIcon
                          name="common--action--open"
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
                            <p className="m-0 text-sm text-[var(--text-color-primary)]">
                              {deps.v2rayTitle}
                            </p>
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
                      {/* 移动端：Frida 模块商店（App 内原生 WebView 打开独立站点） */}
                      {narrow ? (
                        <div className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-color)] px-3 py-3">
                          <div className="min-w-0">
                            <p className="m-0 text-sm text-[var(--text-color-primary)]">
                              {t('aiChatUser.settings.fridaStore')}
                            </p>
                            <p className="m-0 mt-1 text-xs text-[var(--text-color-secondary)]">
                              {t('aiChatUser.settings.fridaStoreDescription')}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="shrink-0 cursor-pointer rounded-lg border border-[var(--border-color)] bg-transparent px-2.5 py-1.5 text-xs text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                            onClick={() => deps.openFridaStoreSite()}
                          >
                            {t('aiChatUser.settings.open')}
                          </button>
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
                            <p className="m-0 text-sm text-[var(--text-color-primary)]">
                              {item.title}
                            </p>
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
                              {shellModuleStatusText(item)}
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
                            {shellModuleSwitchShown(item) ? (
                              <CwSwitch
                                value={shellModuleSwitchOn(item)}
                                disabled={shellModuleSwitchDisabled(item)}
                                onChange={(next: boolean) => onShellModuleSwitch(item, next)}
                              />
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                    {deps.shellModuleError ? (
                      <p className="m-0 mt-2 text-xs text-[var(--error-color-6)]">
                        {deps.shellModuleError}
                      </p>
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
            ) : null}
          </>
        )}
      </CwDiv>
    </div>
  )
})

export default BsAiChatSystemSettingsDialog