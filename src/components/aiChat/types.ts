import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'
import type { AiChatAttachment } from '@zengchaowu/shared/functions/ai/normalizeAiChatAttachments'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import type {
  AiChatAvailableModel,
  AiChatMessage,
  AiChatSession,
  AiChatSuggestionsPayload,
} from '@zengchaowu/shared/types/ai-chat'
import type { ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import type { InviteHome } from '@zengchaowu/shared/types/invite'
import type { PointsRecord as SharedPointsRecord } from '@zengchaowu/shared/types/points'
import type { WalletTransaction as SharedWalletTransaction } from '@zengchaowu/shared/functions/chat/api/wallet'
import type { HoldToRecordClip } from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import type { CwChatAssistantMessageFeedbackVote } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatChoicePickPayload } from '../CwChatMessageCell/types'

/** 福利签到日历单日 */
export interface WelfareCheckinDay {
  day: number
  points: number
  checked: boolean
  is_today: boolean
}

/** 福利首页中签到弹窗所需的数据切片（宿主可从完整 WelfareHome 直接传入） */
export interface AiChatWelfareHome {
  checkin: {
    consecutive_days: number
    today_checked_in: boolean
    days: WelfareCheckinDay[]
  }
}

/** 福利每日任务项 */
export interface AiChatWelfareTaskItem {
  task_key: string
  title: string
  description: string
  progress: number
  target: number
  reward_points: number
  status: 'in_progress' | 'claimable' | 'claimed'
}

/** 激励广告 SDK 配置（由福利首页下发） */
export interface AiChatWelfareAdConfig {
  remaining: number
  daily_limit: number
  reward_points: number
  enabled?: boolean
  provider?: string
  admob_rewarded_unit_id?: string
  admob_testing?: boolean
  topon_app_id?: string
  topon_app_key?: string
  topon_rewarded_placement_id?: string
}

/** 激励广告播放结果 */
export type AiChatRewardedAdResult = { ok: true } | { ok: false; reason: string }

/** 福利首页完整数据（GET /welfare/home） */
export interface AiChatWelfareHomeData {
  balance: AmountInput
  today_earned: AmountInput
  checkin: AiChatWelfareHome['checkin']
  treasure: {
    can_open: boolean
    next_open_at: string | null
    reward_points: number
    cooldown_sec: number
  }
  ads: AiChatWelfareAdConfig
  tasks: AiChatWelfareTaskItem[]
}

/** 邀请首页数据（GET /invite/my） */
export type AiChatInviteHome = InviteHome

/** 福利中心弹窗需要宿主注入的接口与平台能力 */
export interface AiChatWelfareDeps {
  fetchHome: () => Promise<AiChatWelfareHomeData>
  checkin: () => Promise<unknown>
  issueAdTicket: () => Promise<{ ticket_id: string }>
  claimAd: (ticketId: string) => Promise<{ reward_points: number }>
  claimTask: (taskKey: string) => Promise<{ reward_points: number }>
  fetchInvite: () => Promise<AiChatInviteHome>
  /** 复制文本并反馈，返回是否成功 */
  copyText: (text: string) => Promise<boolean>
  /** 播放激励广告 */
  playRewardedAd: (config?: AiChatWelfareAdConfig) => Promise<AiChatRewardedAdResult>
  /** 刷新宿主侧积分余额 */
  refreshPoints: () => Promise<void>
  /** 福利页跳转的站点地址（按部署环境注入，库内不写死域名） */
  siteUrls: {
    games: string
    music: string
    video: string
    community: string
    /** 管理后台首页（打开时通过 URL fragment 同步登录态） */
    admin: string
  }
}

/** 微信绑定二维码结果（与账号绑定接口约定一致） */
export type WechatBindQrcodeResult =
  | {
      mode: 'open_platform'
      state: string
      appId: string
      redirectUri: string
      scope: string
    }
  | {
      mode: 'oa_follow'
      state: string
      ticket: string
      qrcodeUrl: string
      expireSeconds: number
      hint: string
    }

/** 微信绑定轮询状态 */
export interface WechatBindStatus {
  status: 'pending' | 'success' | 'expired' | 'failed'
  message?: string
  userInfo?: { id?: string; nickname?: string; avatar?: string }
}

/** 微信绑定弹层需要宿主注入的账号绑定能力 */
export interface AiChatWechatBindDeps {
  getMe: () => Promise<unknown>
  isZcwNativeApp: () => boolean
  bindWechatInNativeApp: () => Promise<void>
  isWeChatInAppBrowser: () => boolean
  startWechatH5Bind: (
    returnUrl: string,
  ) => Promise<{ state: string; authUrl: string }>
  createWechatBindQrcode: () => Promise<WechatBindQrcodeResult>
  currentBindReturnUrl: () => string
  pollWechatBindStatus: (state: string) => Promise<WechatBindStatus>
}

/** 会话列表项（侧栏渲染所需的最小字段） */
export interface AiChatSessionView {
  id: string
  title?: string | null
  last_message_at?: string
  updated_at?: string
  created_at?: string
}

/**
 * 会话多选 / 置顶 / 右键菜单等交互状态与动作（宿主注入）。
 *
 * Vue 端这些字段是 `Readonly<Ref<T>>`；React 端按框架习惯直接传值，
 * 值变化由宿主重渲染驱动。
 */
export interface AiChatSessionListActions {
  sessionSelectionActive: boolean
  selectedSessionIds: string[]
  isAllSessionsSelected: boolean
  isSessionPinned: (id: string) => boolean
  exitSessionSelection: () => void
  toggleSelectAllSessions: () => void
  batchDeleteSelectedSessions: () => void
  toggleSessionSelected: (id: string) => void
  onSessionListContextMenu: (e: MouseEvent) => void
}

/** 知识库集合（AI 对话选择引用知识库时的选项） */
export interface KnowledgeCollection {
  id: string
  name: string
  description?: string
  owner_user_id?: string
  created_at?: string
  updated_at?: string
}

/** Frida 模块商店目录条目（宿主已剥离脚本正文，只带元信息） */
export interface FridaStoreCatalogItem {
  module_key: string
  title: string
  subtitle?: string
  description?: string
  category?: string
  version?: string
  author?: string
  icon_url?: string
  target_process?: string
  status?: string
  featured?: boolean
  script_sha256?: string
}

/** Frida 模块商店页依赖：路由回退 + 宿主模块能力 */
export interface FridaStorePageDeps {
  goBack: () => void
  openStoreSite: () => void
  openSystemSettings: () => void
  refresh: () => void
  install: (moduleKey: string) => void
  uninstall: (moduleKey: string) => void
  enable: (moduleKey: string) => void
  disable: (moduleKey: string) => void
}

/** 积分流水（GET /points/records 单项） */
export type PointsRecord = SharedPointsRecord

/** 钱包流水（GET /wallet/transactions 单项） */
export type WalletTransaction = SharedWalletTransaction

/** 实时语音通话状态 */
export type RealtimeVoiceCallStatus =
  | 'idle'
  | 'connecting'
  | 'active'
  | 'ending'
  | 'ended'
  | 'error'

/** 实时语音通话转写条目 */
export interface RealtimeVoiceCallTurn {
  role: 'user' | 'assistant'
  text: string
}

/**
 * AI 对话页状态聚合。
 * 宿主把状态组装成一个对象传入，避免页面适配层展开几十个 props。
 */
export interface AiChatPageState {
  isBelowMd: boolean
  models: AiChatAvailableModel[]
  sessions: AiChatSession[]
  sessionListActions: AiChatSessionListActions
  displayMessages: AiChatMessage[]
  activeSessionId: string | null
  displaySessionTitle: string
  selectedModelId: string | null
  temperature: number
  showTemperature: boolean
  modelTools: Array<{ key: string; label: string }>
  enabledTools: string[]
  knowledgeCollections: KnowledgeCollection[]
  selectedCollectionIds: string[]
  listLoading: boolean
  messagesLoading: boolean
  messagesLoadingOlder: boolean
  messagesHasOlder: boolean
  bindMessageListViewport: (getter: () => HTMLElement | null) => void
  onLoadOlderMessages: () => void | Promise<void>
  sending: boolean
  voiceCommitting: boolean
  showEmptyWelcome: boolean
  suggestions?: AiChatSuggestionsPayload
  suggestionsLoading: boolean
  composerFocusNonce: number
  forkEditActive: boolean
  forkEditPrefill: { nonce: number; text: string }
  voiceCallAvailable: boolean
  showClientDownload: boolean
  clientDownloadBusy: boolean
  clientDownloadAriaLabel: string
  narrowSidebarOpen: boolean
  voiceCallOpen: boolean
  voiceCallStatus: RealtimeVoiceCallStatus
  voiceCallError: string
  voiceCallMuted: boolean
  voiceCallLevels: number[]
  voiceCallTurns: RealtimeVoiceCallTurn[]
  voiceCallPartialAssistant: string
  voiceCallDurationLabel: string
}

/**
 * AI 对话页动作聚合。
 * 与 {@link AiChatPageState} 配套，宿主用对象字面量注入，页面内不感知路由 / 状态实现。
 */
export interface AiChatPageActions {
  submit: (payload: {
    text: string
    attachments?: AiChatAttachment[]
    voice?: AiChatVoice
  }) => void
  voiceRecorded: (clip: HoldToRecordClip) => void
  pickSuggestion: (text: string) => void
  /** 点选 `im.choice` 方向卡片：以当前用户身份发送一条文本消息 */
  choicePick: (payload: CwChatChoicePickPayload) => void
  stop: () => void
  selectSession: (id: string) => void
  createSession: () => void
  updateSelectedModelId: (value: string | null) => void
  updateSelectedCollectionIds: (value: string[]) => void
  assistantFeedback: (payload: {
    messageId: string
    vote: CwChatAssistantMessageFeedbackVote | null
  }) => void
  updateTemperature: (value: number) => void
  toggleModelTool: (key: string) => void
  forkFromMessage: (messageId: string) => void
  forkEditCancel: () => void
  retryOutbound: (messageId: string) => void
  voiceCall: () => void
  clientDownload: () => void
  openNarrowSidebar: () => void
  closeNarrowSidebar: () => void
  narrowSelectSession: (id: string) => void
  narrowCreateSession: () => void
  voiceHangup: () => void
  voiceToggleMute: () => void
  voiceClose: () => void
  /** 打开模型设置（宿主弹层实现） */
  openModelSettings: () => void
  /** 语音通话页系统栏同步（宿主壳能力） */
  applySystemBars: (theme: 'light' | 'dark') => void
  /** 窄屏侧栏根元素挂载回调（宿主用于焦点 / 滚动管理） */
  setNarrowAsideElement: (el: HTMLElement | null) => void
}

/** 充值订单最小字段（宿主可传完整订单） */
export interface AiChatRechargeOrder {
  id: number | string
  amount: number | string
  status: 'pending' | 'paying' | 'paid' | 'failed' | 'cancelled' | 'closed'
}

/** 积分充值弹窗需要宿主注入的余额 / 下单能力 */
export interface AiChatPointsRechargeDeps {
  /** 钱包可用余额 */
  getWalletBalance: () => Promise<{ available_balance: number }>
  /** 积分余额（接口原始值） */
  getPointsBalance: () => Promise<{ balance: AmountInput }>
  /** 用钱包余额购买积分 */
  purchasePoints: (cnyAmount: number) => Promise<{ points: AmountInput }>
  /** 刷新宿主侧的积分余额 */
  refreshPoints: () => Promise<void>
  /** 打开钱包充值流程 */
  openWalletRecharge: () => Promise<void>
  /** 1 元兑换的积分数量 */
  pointsPerCny: number
}

/** 钱包充值弹窗需要宿主注入的订单 / 支付能力 */
export interface AiChatWalletRechargeDeps {
  /** 钱包可用余额 */
  getWalletBalance: () => Promise<{ available_balance: number }>
  /** 刷新宿主侧的钱包余额 */
  refreshWalletBalance: () => Promise<void>
  getOrder: (orderId: number | string) => Promise<AiChatRechargeOrder>
  createOrder: (body: { amount: number; remark?: string }) => Promise<AiChatRechargeOrder>
  cancelOrder: (orderId: number | string) => Promise<unknown>
  capturePayPal: (orderId: number | string) => Promise<AiChatRechargeOrder>
  startWechatNative: (orderId: number | string) => Promise<{
    wechat: { code_url?: string; [key: string]: unknown }
  }>
  startPayPal: (
    orderId: number | string,
    body?: { return_url?: string; cancel_url?: string },
  ) => Promise<{
    paypal: { approval_url: string; [key: string]: unknown }
  }>
  /** 当前环境的微信支付渠道 */
  wechatPayChannel: () => 'jsapi' | 'h5' | 'native' | 'app'
  beginWechatJsapi: (amount: number) => Promise<void>
  beginWechatH5: (amount: number) => Promise<void>
  beginWechatApp: (amount: number) => Promise<void>
  /** 微信 native 二维码链接转 data URL */
  walletPayQrDataUrl: (codeUrl: string) => Promise<string>
}

/** 知识库文档（预览正文与检索来源使用） */
export interface KnowledgeDocument {
  id: string
  collection_id: string
  title: string
  source_type?: string
  content: string
  status?: string
  chunk_count?: number
  error_message?: string
  created_at?: string
  updated_at?: string
}

/** 输入区语音录音实现（录音 / 转写能力由宿主注入） */
export interface AiChatComposerVoiceInjection {
  voiceInput: {
    isSupported: () => boolean
    start: () => void | Promise<void>
    cancel: () => void | Promise<void>
    prewarm: () => Promise<void>
    takeClip: () => Promise<unknown>
  }
  isMicrophonePermissionDeniedError: (error: unknown) => boolean
  isSecureContext: () => boolean
  scheduleTimeout: (callback: () => void, delayMs: number) => void
}

/** 输入区附件 / 权限 / 语音能力（宿主注入） */
export interface AiChatComposerDeps {
  /** 壳原生文件选择器；未提供时走隐藏 input */
  pickShellFiles?: (
    action: 'camera' | 'photo' | 'local-file',
    accept: string,
  ) => Promise<File[]>
  /** 相机权限查询；返回 granted 时不再引导 */
  checkCameraPermission?: () => Promise<string>
  /** 相机 / 麦克风权限引导 */
  showPermissionGuide?: (kind: 'camera' | 'microphone') => void | Promise<void>
  /** 上传附件并返回归一化结果 */
  uploadFiles: (files: File[]) => Promise<AiChatAttachment[]>
  voice: AiChatComposerVoiceInjection
}

/** 分享图片保存 / 系统分享能力（宿主注入） */
export interface AiChatMessageShareImageDeps {
  saveImage?: (input: {
    dataUrl: string
    fileName: string
    title: string
  }) => Promise<void>
  shareImage?: (input: {
    dataUrl: string
    fileName: string
    title: string
  }) => Promise<void>
  shareImageToWechat?: (
    input: { dataUrl: string },
    scene: 'session' | 'timeline',
  ) => Promise<void>
}

/** 分享面板图标资源（宿主注入，避免组件库持有业务素材） */
export interface AiChatMessageShareIcons {
  link: string
  screenshot: string
  card: string
  wechat: string
  moments: string
  saveAlbum: string
  more: string
}

/** 助手消息操作依赖（反馈 / 分享 / 截图与卡片） */
export interface AiChatMessageActionsDeps {
  setMessageFeedback: (
    sessionId: string,
    messageId: string,
    vote: CwChatAssistantMessageFeedbackVote | null,
  ) => Promise<{ vote?: CwChatAssistantMessageFeedbackVote | null }>
  createMessageShareLink: (
    sessionId: string,
    messageId: string,
  ) => Promise<{ share_url?: string }>
  resolveInviteCode: () => Promise<string | null>
  captureMessageImage: (messageId: string) => Promise<string>
  renderShareCard: (input: {
    question: string
    answer: string
    shareUrl: string
    appName: string
  }) => Promise<string>
  shareImage: AiChatMessageShareImageDeps
  shareIcons: AiChatMessageShareIcons
  productName?: string
}

/** 助手消息朗读依赖 */
export interface AiChatMessageSpeechDeps {
  requestMessageSpeech: (
    sessionId: string,
    messageId: string,
  ) => Promise<{ url?: string }>
}

/** 主区面板依赖：消息操作 + 朗读 + 知识库预览 + 输入区 */
export interface AiChatMainPanelDeps {
  messageActions: AiChatMessageActionsDeps
  messageSpeech: AiChatMessageSpeechDeps
  /** 打开知识库来源预览 */
  openKnowledgeDocument: (source: ChatMessageKnowledgeSource) => void
  composer: AiChatComposerDeps
}

/** 公开分享页依赖：拉取分享内容 + 知识库摘录预览 */
export interface AiChatSharePageDeps {
  fetchShare: (
    token: string,
  ) => Promise<import('@zengchaowu/shared/types/ai-chat').AiChatPublicSharePayload>
  openKnowledgeDocument: (
    source: ChatMessageKnowledgeSource,
    options: { fetchFull: boolean },
  ) => void
}

/** 内嵌 Web 壳页依赖（Electron preload 注入的 window.zcwShell 子集） */
export interface InAppWebShellBridge {
  isElectron: boolean
  platform: string
  windowClose?: () => Promise<void>
  windowMinimize?: () => Promise<void>
  windowMaximize?: () => Promise<void>
  windowIsMaximized?: () => Promise<boolean>
  onWindowMaximizedChange?: (listener: (value: boolean) => void) => () => void
  modules?: {
    invoke?: (
      moduleId: string,
      action: string,
      payload?: unknown,
    ) => Promise<unknown>
    on?: (listener: (event: unknown) => void) => (() => void) | void | undefined
  }
}

/** 积分 / 余额记录弹窗的数据加载依赖（按 kind 二选一注入） */
export interface AiChatRecordsDialogDeps {
  /** 积分流水加载（kind 为 points 时使用） */
  loadPointsRecords?: (params: {
    limit?: number
    offset?: number
  }) => Promise<PointsRecord[]>
  /** 钱包流水加载（kind 为 wallet 时使用） */
  loadWalletTransactions?: (params: {
    limit?: number
    offset?: number
  }) => Promise<WalletTransaction[]>
}