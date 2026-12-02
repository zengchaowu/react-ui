import type { AppearanceMode } from '@zengchaowu/shared/types/appearance'

/** 壳模块运行状态（宿主 Electron preload 返回的字段子集） */
export interface AiChatShellModuleStatus {
  available?: boolean
  active?: boolean
  enabled?: boolean
  error?: string
  /** 是否有常驻进程在跑（agent 类模块用） */
  running?: unknown
  /** v2ray 等模块的实时运行态 */
  state?: unknown
  [key: string]: unknown
}

/** 本机能力面板中的一个壳模块 */
export interface AiChatShellModuleItem {
  id: string
  title: string
  description: string
  version: string
  platforms: string[]
  capabilities: string[]
  actions: string[]
  hasUi: boolean
  status: AiChatShellModuleStatus
}

export interface AiChatSystemSettingsLanguageOption {
  value: string
  label: string
}

/**
 * 系统设置弹窗需要宿主注入的状态与产品能力。
 *
 * 组件库只负责布局、面板切换与展示；头像上传、注销账号、检查更新、
 * 壳模块、V2Ray / GitHub hosts、客户端下载、设备远控、绑定入口等
 * 全部经此接口注入，组件内不感知任何业务 composable。
 */
export interface AiChatSystemSettingsDeps {
  // ---------- 账户 ----------
  isLoggedIn: boolean
  displayName: string
  avatarSrc?: string
  avatarUploading: boolean
  closingAccount: boolean
  /** 登录身份变化时用于重挂账户区 */
  accountPanelKey: string
  showWechatBind: boolean
  wechatNickname?: string
  phoneBindLabel: string
  phoneBindIcon: string
  phoneBindAriaLabel: string
  wechatBindLabel: string
  wechatBindIcon: string
  wechatBindAriaLabel: string
  openAvatarCropper: () => void
  openBindPhone: () => void
  openBindWechat: () => void
  onLogin: () => void
  onLogout: () => void
  onCloseAccount: () => void

  // ---------- 外观 ----------
  appearanceMode: AppearanceMode
  setAppearanceMode: (mode: AppearanceMode) => void

  // ---------- 语言（宿主可选） ----------
  language?: string
  languageLabel?: string
  languageOptions?: AiChatSystemSettingsLanguageOption[]
  setLanguage?: (language: string) => void

  // ---------- 积分 / 钱包 ----------
  pointsText: string
  pointsAriaLabel: string
  openPointsRecords: () => void
  openPointsRecharge: () => void
  walletText: string
  walletAriaLabel: string
  openWalletRecords: () => void
  openWalletRecharge: () => void
  refreshWalletBalance: () => void

  // ---------- 客户端下载 ----------
  showMobileAppDownload: boolean
  mobileAppDownloadBusy: boolean
  downloadMobileApp: () => void
  showDesktopClientDownload: boolean
  desktopClientDownloadLabel: string
  desktopClientDownloadBusy: boolean
  downloadDesktopClient: () => void

  // ---------- 下载目录（宿主可选，仅桌面端） ----------
  showDownloadDirectory?: boolean
  /** 当前下载目录；空表示使用系统默认 */
  downloadDirectory?: string
  downloadDirectoryBusy?: boolean
  selectDownloadDirectory?: () => void

  // ---------- 设备协助（受控端） ----------
  showDeviceRemoteControl: boolean
  deviceAgentBusy: boolean
  deviceAgentError: string
  deviceAgentRunning: boolean
  deviceAgentAccessibilityReady: boolean
  deviceAgentStatusText: string
  setDeviceRemoteControl: (enabled: boolean) => void
  openDeviceAgentAccessibilitySettings: () => void

  // ---------- GitHub hosts ----------
  showGithubHostsFix: boolean
  githubHostsEnabled: boolean
  githubHostsBusy: boolean
  githubHostsSubtitle: string
  setGithubHostsEnabled: (enabled: boolean) => void

  // ---------- 网络加速 ----------
  v2rayTitle: string
  v2raySupported: boolean
  v2rayBusy: boolean
  v2rayError: string
  v2rayRunning: boolean
  v2rayStatusText: string
  setV2rayEnabled: (enabled: boolean) => void

  // ---------- 壳模块 ----------
  showShellModules: boolean
  shellModules: AiChatShellModuleItem[]
  shellModuleBusyId: string
  shellModuleError: string
  setShellModuleEnabled: (item: AiChatShellModuleItem, enabled: boolean) => void
  openShellModulePanel: (item: AiChatShellModuleItem) => void

  // ---------- Frida 模块商店 ----------
  openFridaStoreSite: () => void

  // ---------- 关于 ----------
  showAboutSection: boolean
  versionLabel: string
  checkingUpdate: boolean
  onCheckUpdate: () => void
}