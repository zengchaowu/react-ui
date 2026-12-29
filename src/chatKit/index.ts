/**
 * Chat 运行时入口（对应 `@zengchaowu/vue-ui/chat`）：
 * IM 通话 / 远程协助运行时、会话状态、命令式能力、Chat 组件别名与 shared API 再导出。
 *
 * 宿主需在入口先 `configureImCallRuntime(...)` 注入 socket / 产品名等能力，
 * 再调用一次 `setupImCallSignaling()` 与 `setupImRemoteAssistSignaling()` 绑定信令。
 *
 * 对齐规则：Vue ⊆ React（`scripts/check-chat-export-parity.mjs`）。
 * Vue 侧 Composition API 专属 composable 暂无 React 对应实现，登记在
 * `scripts/chat-export-parity-allowlist.json`。
 */
export * from '@zengchaowu/shared/functions/chat/api/chatStickerPacksApi'
export * from '@zengchaowu/shared/functions/chat/api/chatUserApi'
export { default as MemberGridCell } from '../components/CwMemberGridCell/CwMemberGridCell'
export { default as MessageAttachmentGridCell } from '../components/CwMessageAttachmentGridCell/CwMessageAttachmentGridCell'
export { default as ChatElectronWindowTitleBar } from '../components/CwChatElectronWindowTitleBar/CwChatElectronWindowTitleBar'
export { default as ChatStandaloneAppLayout } from '../components/BsChatStandaloneAppLayout/BsChatStandaloneAppLayout'
export { default as ChatShellCachedRouterView } from '../components/CwChatShellCachedRouterView/CwChatShellCachedRouterView'
export { default as ChatShellDesktopDownloadEntry } from '../components/CwChatShellDesktopDownloadEntry/CwChatShellDesktopDownloadEntry'
export { default as ChatShellMineTabbarIcon } from '../components/CwChatShellMineTabbarIcon/CwChatShellMineTabbarIcon'
export { default as ChatMessageInlineAttachmentsReadonlyDialog } from '../components/CwChatMessageInlineAttachmentsReadonlyDialog/CwChatMessageInlineAttachmentsReadonlyDialog'
export { default as ChatMobileNavBar } from '../components/CwChatMobileNavBar/CwChatMobileNavBar'
export { default as ChatMobileSubPage } from '../components/CwChatMobileSubPage/CwChatMobileSubPage'
export { default as ChatObservabilityBoundary } from '../components/CwChatObservabilityBoundary/CwChatObservabilityBoundary'
export { default as ChatOverlayFlowListHeader } from '../components/CwChatOverlayFlowListHeader/CwChatOverlayFlowListHeader'
export { default as ChatOverlayStackShell } from '../components/CwChatOverlayStackShell/CwChatOverlayStackShell'
export { default as ChatConversationHistoryFilterFields } from '../components/CwChatConversationHistoryFilterFields/CwChatConversationHistoryFilterFields'
export { default as ChatConversationHistoryPanel } from '../components/CwChatConversationHistoryPanel/CwChatConversationHistoryPanel'
export { default as ChatDialogReadonlyMessagesBody } from '../components/CwChatDialogReadonlyMessagesBody/CwChatDialogReadonlyMessagesBody'
export { default as ChatForwardBundleDetailDialog } from '../components/CwChatForwardBundleDetailDialog/CwChatForwardBundleDetailDialog'
export { default as ChatForwardConversationPickerDialog } from '../components/CwChatForwardConversationPickerDialog/CwChatForwardConversationPickerDialog'
export { default as ChatForwardConversationPickerRow } from '../components/CwChatForwardConversationPickerRow/CwChatForwardConversationPickerRow'
export { default as ChatMessageColumn } from '../components/CwChatMessageColumn/CwChatMessageColumn'
export { default as ChatMessageColumnHeader } from '../components/CwChatMessageColumnHeader/CwChatMessageColumnHeader'
export { default as ChatMessageComposerArea } from '../components/CwChatMessageComposerArea/CwChatMessageComposerArea'
export { default as ChatMessageListArea } from '../components/CwChatMessageListArea/CwChatMessageListArea'
export { default as ChatMessageMultiSelectActionBar } from '../components/CwChatMessageMultiSelectActionBar/CwChatMessageMultiSelectActionBar'
export { default as ChatNewConversationDialog } from '../components/CwChatNewConversationDialog/CwChatNewConversationDialog'
export * from '../components/CwChatReadonlyMessageBubbleList/chatReadonlyMessageActions'
export { default as ChatReadonlyMessageBubbleList } from '../components/CwChatReadonlyMessageBubbleList/CwChatReadonlyMessageBubbleList'
export { default as ChatViewAgentPickerDialogContent } from '../components/CwChatViewAgentPickerDialogContent/CwChatViewAgentPickerDialogContent'
export { default as ChatViewConversationListPanel } from '../components/CwChatViewConversationListPanel/CwChatViewConversationListPanel'
export { default as ChatViewConversationListSlot } from '../components/CwChatViewConversationListSlot/CwChatViewConversationListSlot'
export { default as ChatViewMemberPickerDialogContent } from '../components/CwChatViewMemberPickerDialogContent/CwChatViewMemberPickerDialogContent'
export { default as ChatViewMobileMessageColumn } from '../components/CwChatViewMobileMessageColumn/CwChatViewMobileMessageColumn'
export { default as ChatViewMobileMessagesShell } from '../components/CwChatViewMobileMessagesShell/CwChatViewMobileMessagesShell'
export * from '../components/CwChatViewMobileMessageColumn/useChatViewMobileMessageColumnModel'
export { default as ContactsMemberAddDialog } from '../components/BsContactsMemberAddDialog/BsContactsMemberAddDialog'
export { default as ContactsViewContactRow } from '../components/BsContactsViewContactRow/BsContactsViewContactRow'
export { default as ContactsViewIndexBar } from '../components/BsContactsViewIndexBar/BsContactsViewIndexBar'
export { default as ContactsMemberPickerDialog } from '../components/BsContactsMemberPickerDialog/BsContactsMemberPickerDialog'
export { default as ConversationManageSettingsBody } from '../components/BsConversationManageSettingsBody/BsConversationManageSettingsBody'
export { default as ConversationManageSheet } from '../components/BsConversationManageSheet/BsConversationManageSheet'
export { default as ElectronAppUpdateFloater } from '../components/BsElectronAppUpdateFloater/BsElectronAppUpdateFloater'
export * from '../components/BsElectronAppUpdateFloater/types'
export { default as ChatImCallOverlay } from '../components/BsChatImCallOverlay/BsChatImCallOverlay'
export { default as ImPeerProfileDialog } from '../components/BsImPeerProfileDialog/BsImPeerProfileDialog'
export { default as ChatImRemoteAssistOverlay } from '../components/BsChatImRemoteAssistOverlay/BsChatImRemoteAssistOverlay'
export { default as RemoteAssistTargetMachineSheetContent } from '../components/BsRemoteAssistTargetMachineSheetContent/BsRemoteAssistTargetMachineSheetContent'
export { default as RemoteAssistTypeSheetContent } from '../components/BsRemoteAssistTypeSheetContent/BsRemoteAssistTypeSheetContent'
export { default as ChatMarkdownMermaidBlock } from '../components/CwChatMarkdownMermaidBlock/CwChatMarkdownMermaidBlock'
export { default as ChatMarkdownKlineBlock } from '../components/CwChatMarkdownKlineBlock/CwChatMarkdownKlineBlock'
export { default as ProjectLeadAgentPickerDialogContent } from '../components/BsProjectLeadAgentPickerDialogContent/BsProjectLeadAgentPickerDialogContent'
export { default as ChatRedEnvelopeClaimList } from '../components/BsChatRedEnvelopeClaimList/BsChatRedEnvelopeClaimList'
export { default as ChatRedEnvelopeDetailPanel } from '../components/BsChatRedEnvelopeDetailPanel/BsChatRedEnvelopeDetailPanel'
export { default as ChatRedEnvelopeOpenPanel } from '../components/BsChatRedEnvelopeOpenPanel/BsChatRedEnvelopeOpenPanel'
export { default as ChatRedEnvelopeOpenSealShape } from '../components/BsChatRedEnvelopeOpenSealShape/BsChatRedEnvelopeOpenSealShape'
export { default as ChatRedEnvelopeSendNav } from '../components/BsChatRedEnvelopeSendNav/BsChatRedEnvelopeSendNav'
export { default as ChatRedEnvelopeSendPanel } from '../components/BsChatRedEnvelopeSendPanel/BsChatRedEnvelopeSendPanel'
export { default as ChatTransferMemberPickerPanel } from '../components/BsChatTransferMemberPickerPanel/BsChatTransferMemberPickerPanel'
export { default as ChatTransferSendPanel } from '../components/BsChatTransferSendPanel/BsChatTransferSendPanel'
export { default as ChatWalletPayPasswordSetupStackPane } from '../components/BsChatWalletPayPasswordSetupStackPane/BsChatWalletPayPasswordSetupStackPane'
export { default as ChatWalletSendFlowHost } from '../components/BsChatWalletSendFlowHost/BsChatWalletSendFlowHost'
export * from './hooks/wallet/useRedEnvelopeDetailViewModel'
export * from './hooks/wallet/useRedEnvelopeOpenPanelModel'
export * from './hooks/wallet/useRedEnvelopeSendPanelForm'
export * from './hooks/wallet/useWalletSendFlowPayPassword'
export * from './hooks/aiChat/holdToRecordSession'
export * from './hooks/aiChat/useAiChatVoiceInput'
export * from './hooks/chatLayout/useChatLayoutBelowMdMedia'
export * from './hooks/chatLayout/useChatLayoutViewport'
export * from './hooks/chatView/chatComposerVoiceInputRuntime'
export * from './hooks/chatView/chatCwPopupPlugins'
export * from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
export * from '@zengchaowu/shared/functions/chat/lib/chatViewMediaOutboundLocalDraft'
export * from '@zengchaowu/shared/functions/chat/lib/chatViewMediaOutboundLocalMeta'
export * from '@zengchaowu/shared/functions/chat/lib/createChatViewMediaOutboundSelection'
export * from './hooks/chatView/useChatComposerVoiceInput'
export * from './hooks/chatView/useChatComposerVoiceRecord'
export * from './hooks/chatView/useChatMessageColumnModel'
export * from './hooks/chatView/useChatMessageMultiSelect'
export * from './hooks/conversation/useConversationInviteMembersPicker'
export * from './hooks/conversation/useConversationManageSheet'
export * from './hooks/conversation/useConversationManageSheetPanes'
export * from './lib/openImPeerProfileDialog'
export * from './hooks/imCall/imCallRuntimeConfig'
export * from './hooks/imCall/imCallWebRtc'
export * from './hooks/chatView/useChatViewCallToolbarActions'
export * from './hooks/imCall/useImCallSession'
// 消除 imCallWebRtc 与 useImCallSession 同名导出（CallCameraFacingMode）的歧义
export type { CallCameraFacingMode } from './hooks/imCall/useImCallSession'
export * from './hooks/imRealtimeBusy'
export * from './hooks/imCall/imRemoteAssistControl'
export * from './hooks/imCall/imRemoteAssistControlChannel'
export * from './hooks/imCall/useImRemoteAssistSession'
export {
  acquireScreenCaptureStream,
  applyRemoteSessionDescription,
  bindRemoteAssistControlChannel,
  coerceRelayedSessionDescription,
  createRemoteAssistPeerConnection,
  parseControlMessage,
  prepareSessionDescriptionForRelay,
  sanitizeRelayedSdp,
  sanitizeSessionDescription,
  sendControlMessage,
  sessionDescriptionBody,
  watchTrackEnded,
} from './hooks/imCall/imRemoteAssistWebRtc'
export type { RemoteAssistPeerConnectionResult } from './hooks/imCall/imRemoteAssistWebRtc'
export * from './hooks/imCall/openRemoteAssistTargetMachineSheet'
export * from './hooks/imCall/openRemoteAssistTypeSheet'
export * from './hooks/welfare/welfareRuntime'
export * from './constants/chatDefaultAvatar'
export * from './constants/chatForwardBundleTexts'
export * from './constants/chatImComposerTexts'
export * from '@zengchaowu/ui-shared/constants/chat/chatMobileNavBarStyles'
export * from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
export * from '@zengchaowu/ui-shared/constants/chat/chatOverlayDialog'
export * from '@zengchaowu/ui-shared/constants/chat/chatServicesStyles'
export * from './constants/chatWalletAssets'
export * from '@zengchaowu/ui-shared/constants/chat/chatWalletFlowDialogStyles'
export * from '@zengchaowu/ui-shared/constants/chat/chatWalletOverlayDialog'
export * from '@zengchaowu/ui-shared/constants/chat/chatWalletTheme'
export * from '@zengchaowu/shared/functions/im/imGroupPickMember'
export * from '@zengchaowu/ui-shared/constants/chat/memberPickerGrid'
export * from '@zengchaowu/ui-shared/constants/chat/contactsViewWeChatStyles'
export * from '@zengchaowu/shared/functions/im/adminImDexie/conversationListHighlights'
export * from '@zengchaowu/shared/functions/im/adminImDexie/conversationMutations'
export * from '@zengchaowu/shared/functions/im/adminImDexie/conversationPrefs'
export * from '@zengchaowu/shared/functions/im/adminImDexie/conversationsQuery'
export * from '@zengchaowu/shared/functions/im/adminImDexie/dismissed'
export * from '@zengchaowu/shared/functions/im/adminImDexie/facade'
export * from '@zengchaowu/shared/functions/im/adminImDexie/media'
export * from '@zengchaowu/shared/functions/im/adminImDexie/messagesApiMerge'
export * from '@zengchaowu/shared/functions/im/adminImDexie/messagesOps'
export * from '@zengchaowu/shared/functions/im/adminImDexie/messagesUpsert'
export * from '@zengchaowu/shared/functions/im/adminImDexie/openDb'
export * from '@zengchaowu/shared/functions/im/adminImDexie/tables'
export * from '@zengchaowu/shared/functions/im/adminImDexie/userProfiles'
export * from '@zengchaowu/shared/functions/chat/lib/assembleConversationListFromDexie'
export * from '@zengchaowu/shared/functions/chat/lib/chatAppearanceMode'
export * from './lib/chatAttachmentPreviewMenu'
export * from './lib/chatAttachmentPreviewMenuHostDeps'
export * from '@zengchaowu/shared/functions/chat/lib/chatConversationBackgroundStorage'
export * from '@zengchaowu/shared/functions/chat/lib/chatConversationManageViewActions'
export * from './lib/chatInlineAttachmentDisplay'
export * from '@zengchaowu/shared/functions/chat/lib/chatSplitTextToEmojiParts'
export * from './lib/conversationManageSheetDeps'
export * from './lib/copyTextWithChatFeedback'
export * from './lib/download/capacitor'
export * from './lib/download/chatDownloadByUrl'
export * from './lib/download/chatDownloadCompleteToast'
export * from './lib/download/chatInlineAttachmentDownload'
export * from './lib/download/chatRevealLocalFile'
export * from './lib/download/index'
export * from '@zengchaowu/shared/functions/chat/lib/imContacts'
export * from '@zengchaowu/shared/functions/markdown/mermaidDiagramPolicy'
export * from './lib/markdown/renderMermaidSvg'
export * from '@zengchaowu/shared/functions/markdown/mermaidSourceSanitize'
export * from './lib/markdown/useMermaidDiagram'
export * from './lib/navigateToChatConversation'
export * from './lib/observability/index'
export * from './lib/observability/install'
export * from './lib/observability/report'
export * from './lib/observability/sentry'
export * from './lib/openChatConversationWithPeer'
export * from '@zengchaowu/shared/functions/chat/lib/resolveDroppedFilePathForChat'
export { default as ChatConversationBackgroundView } from '../components/PageChatConversationBackgroundView/PageChatConversationBackgroundView'
export { default as ChatConversationHistoryView } from '../components/PageChatConversationHistoryView/PageChatConversationHistoryView'
export { default as ChatConversationInviteMembersView } from '../components/PageChatConversationInviteMembersView/PageChatConversationInviteMembersView'
export { default as ChatConversationManageView } from '../components/PageChatConversationManageView/PageChatConversationManageView'
export { default as ChatConversationNameEditView } from '../components/PageChatConversationNameEditView/PageChatConversationNameEditView'
export { default as ChatConversationProjectLeadPickerView } from '../components/PageChatConversationProjectLeadPickerView/PageChatConversationProjectLeadPickerView'
export { default as ChatShellEmbedView } from '../components/PageChatShellEmbedView/PageChatShellEmbedView'
export { default as WelfareView } from '../components/PageWelfareView/PageWelfareView'
export * from '@zengchaowu/shared/functions/chat/api/aiChat'
export * from '@zengchaowu/shared/functions/chat/api/chatApiFetchRuntimeConfig'
export * from '@zengchaowu/shared/functions/chat/api/im'
export * from '@zengchaowu/shared/functions/chat/api/imAiAgents'
export * from '@zengchaowu/shared/functions/chat/api/imCall'
export * from '@zengchaowu/shared/functions/chat/api/imWallet'
export * from '@zengchaowu/shared/functions/chat/api/pageConfig'
export * from '@zengchaowu/shared/functions/chat/api/video'
export * from '@zengchaowu/shared/functions/chat/api/wallet'
export * from '@zengchaowu/shared/functions/chat/api/welfare'
export * from '@zengchaowu/shared/functions/im/conversationOutboundSerialSingleton'
export * from '@zengchaowu/shared/functions/chat/lib/copyChatMessageContent'
export * from '@zengchaowu/shared/functions/chat/lib/copyChatMessageImageToClipboard'
export * from '@zengchaowu/shared/functions/chat/lib/desktopImNotifications'
export * from '@zengchaowu/shared/functions/chat/lib/fetchChatMessageImageBlob'
export * from '@zengchaowu/shared/functions/browser/getUseMock'
export * from '@zengchaowu/shared/functions/audio/holdToRecordWav'
export * from '@zengchaowu/shared/functions/im/imApiBridge'
export * from '@zengchaowu/shared/functions/chat/lib/observability/context'
export * from '@zengchaowu/shared/functions/chat/lib/observability/ringBuffer'
export * from '@zengchaowu/shared/functions/chat/lib/resolveChatStaticAssetBaseUrl'
export * from '@zengchaowu/shared/functions/chat/utils/uploadVideoThumbnailForImMedia'
export * from '@zengchaowu/shared/functions/chat/lib/writeImageBlobToClipboard'
export * from '@zengchaowu/shared/functions/chat/lib/zcwChatElectronBridge'
export * from '@zengchaowu/shared/functions/chat/utils/chatLocalMediaDimensions'
export * from '@zengchaowu/shared/functions/chat/utils/extractVideoCover'
export * from '@zengchaowu/shared/functions/chat/utils/prepareChatImageFileForUpload'

/* 组件内部能力：Vue `/chat` 入口同样透出，React 侧按现有落地文件再导出 */
export * from '../hooks/useChatMessagesPanelScroll'
export * from './hooks/shell/capacitor/microphonePermission'
export * from '../components/PageChatConversationHistoryView/openChatConversationHistoryDialog'
export type { ChatConversationHistoryContext } from '../components/PageChatConversationHistoryView'
export * from '../components/CwChatForwardBundleDetailDialog/openChatForwardBundleDetailDialog'
export type { OpenChatForwardBundleDetailDialogOptions } from '../components/CwChatForwardBundleDetailDialog/openChatForwardBundleDetailDialog'
export * from '../components/CwChatViewConversationListPanel/useConversationListOverflow'
export type { ChatViewMobileMessagesShellProps } from '../components/CwChatViewMobileMessagesShell'
export type { CwChatMessageListEmits } from '../components/CwChatMessageList'

/* chatView 域 composable（对应 vue `composables/chatKit/chatView`） */
export * from './hooks/chatView/useChatStickerPacks'
export * from './hooks/useChatAppearanceMode'
export * from './lib/showConfirmAfterContextMenu'
export * from './hooks/chatView/useChatViewDesktopImNotify'
export * from './hooks/chatView/useChatMessageReply'
export * from './hooks/chatView/useChatMediaBubbleResize'
export * from './hooks/chatView/useChatConversationBackgroundDisplay'
export * from './hooks/chatView/useChatViewMentionInputs'
export * from './hooks/chatView/useChatViewMessageMultiSelect'
export * from './hooks/chatView/useChatViewMobileShell'
export * from './hooks/chatView/useChatViewMediaUploadDisplay'
export * from './hooks/chatView/createUseChatViewConversationManage'
export * from './hooks/chatView/useChatViewImSocket'
export * from './hooks/chatView/chatViewAiReplyStreamTypes'
export * from './hooks/chatView/useChatViewOutboundDispatch'
export * from './hooks/chatView/createChatViewOutboundDeps'
export * from './hooks/chatView/useChatViewMobileRouteSync'
export * from './hooks/chatView/useChatViewMessageAttachmentPreview'
export * from './hooks/chatView/useChatViewChatProfiles'
export * from './hooks/chatView/useChatViewConversationListModel'
export * from './hooks/chatView/useChatWalletRedEnvelopeFlow'
export * from './hooks/chatView/useChatWalletSendFlow'
export * from './hooks/chatView/useChatWalletMessageFlow'
export * from './hooks/chatView/useChatViewConversationListSync'
export * from './hooks/chatView/useChatViewMessageHistoryLoad'
export * from './hooks/chatView/useChatViewConversationSync'
export * from './hooks/chatView/useChatViewMessageContextMenu'
export * from './hooks/chatView/useChatViewMessageDeleteActions'
export { useChatViewMessageSurface } from './hooks/chatView/useChatViewMessageSurface'
export type {
  ChatViewMessageMultiSelectState,
  UseChatViewMessageSurfaceOptions,
} from './hooks/chatView/useChatViewMessageSurface'
export * from './hooks/chatView/useChatViewPageLifecycle'
export * from './hooks/chatView/useChatViewportShell'
export * from './hooks/chatView/useChatOwnMessageEdit'
export * from './hooks/chatView/useChatViewConversationSidebar'
export * from './hooks/chatView/useChatViewMessageHydration'
export * from './hooks/chatView/useChatViewPageMessageList'
export * from './hooks/chatView/useChatViewImInboundHandlers'
export * from './hooks/chatView/useChatViewPageRealtime'
export * from './hooks/chatView/chatViewMediaOutboundOssUpload'
export * from './hooks/chatView/chatViewMediaOutboundQueueRun'
export * from './hooks/chatView/createChatViewMediaOutboundPipeline'
export * from './lib/ossClientUpload'
export * from './functions/chat/lib/ossSignedUpload'
export * from './lib/chatReadonlyMessageActions'

/* 壳层可视状态（对应 vue `composables/chat/chatShellState`） */
export * from './lib/chatShellState'

/* 桌面机器在线态（对应 vue `composables/chatKit/useDesktopMachinePresence`） */
export * from './lib/desktopMachinePresence'

/* 窄屏 CwStack 与宿主路由协同（对应 vue `composables/chatKit/useMobileStackRouter`） */
export * from './hooks/useMobileStackRouter'

/* 会话创建 / 指定 id 后的选中流程（对应 vue `composables/chatKit/chatView/selectConversationAfterImCreate`） */
export * from './lib/selectConversationAfterImCreate'

/* 单文件弹层（对应 vue `composables/chatKit/chatView/openChat*` 与 `lib/chatMarkdownImageContextMenu`） */
export * from './lib/openChatPeerProfileDialogFromMessage'
export * from './lib/openChatKnowledgeSourcePreview'
export * from './lib/chatMarkdownImageContextMenu'

/* 钱包弹层宿主（对应 vue `chatView/openChatWalletOverlayDialog` / `openChatWalletPayPasswordVerifySheet`） */
export * from './lib/openChatWalletOverlayDialog'
export * from './lib/openChatWalletPayPasswordVerifySheet'

/* chatView 域命令式弹层（对应 vue `composables/chatKit/openChatOverlay*` / `openConversationManageSheet`） */
export * from './lib/openChatOverlayDialog'
export * from './lib/openChatOverlayStackDialog'
export * from './lib/openConversationManageSheet'
export * from './lib/openChatMessageInlineAttachmentsDialog'
export * from './lib/openChatForwardPickerDialog'

/* chatLayout 域：桌面客户端下载（对应 vue `composables/chatKit/chatLayout/useDesktopClientDownload`） */
export * from './hooks/chatLayout/useDesktopClientDownload'
export * from './lib/browserShell'
export * from './lib/chatDesktopClientDownload'

/* im 域：桌面工具清单 / 桌面工具桥（对应 vue `composables/chatKit/im`） */
export * from './lib/desktopToolManifestSync'
export * from './lib/imDesktopToolBridge'
export * from './lib/imConversationOnlinePresence'
export * from './lib/refreshConversationOnlinePresence'

/* 会话列表 UI 绑定（对应 vue `chatKit/lib/chatConversationListUi`） */
export * from './lib/chatConversationListUi'

/* 第十三批：草稿 / 转发 / 内联附件发送编排 */
export * from '../components/CwChatMessageComposer/chatComposerDraftUtils'
export * from './hooks/chatView/useChatConversationComposerDraft'
export * from './hooks/chatView/useChatMessageForward'
export * from './functions/chat/lib/uploadPendingImagesInImRichHtml'
export * from './hooks/useChatInlineAttachmentsSubmit'
export * from './hooks/chatView/useChatViewMessageComposerSubmit'

/* 第十四批：AI 回复流出站队列 / 流式渲染 / 中断（对应 vue `chatView/aiReplyStream/*`） */
export * from './hooks/chatView/aiReplyStream/useChatViewAiReplyStreamQueue'
export * from './hooks/chatView/aiReplyStream/useChatViewAiReplyStreamRendering'
export * from './hooks/chatView/aiReplyStream/useChatViewAiReplyStreamAbortControl'
export * from './hooks/chatView/aiReplyStream/useChatViewAiReplyStreamTransport'
export * from './hooks/chatView/aiReplyStream/useChatViewAiReplyStreamToolCalls'
export * from './hooks/chatView/aiReplyStream/useChatViewAiReplyStream'

/* 第十五批：会话发送栈（乐观发送 + 出站分发 + AI 回复流，对应 vue `chatView/useImConversationSendStack`） */
export * from './hooks/chatView/useImConversationSendStack'

/* 第十六批：AI 对话页栈（流式桥 / 会话控制器 / 数据装载 / SSE 处理 / 发送链路 / 页面编排） */
export * from './aiChat/useAiChatStreamBridge'
export * from './aiChat/useAiChatSessionController'
export * from './aiChat/useAiChatPageLoaders'
export * from './aiChat/aiChatSendStreamHandlers'
export * from './aiChat/useAiChatSendPipeline'
export * from './aiChat/useAiChatPage'

/* 第十七批：AI 对话上传 / 分享图 / 本机号探测 / 音乐迷你条 / 语音通话 / 账户设置 */
export * from './aiChat/uploadAiChatFiles'
export * from './aiChat/uploadChatUserAvatar'
export * from './aiChat/createCarrierOneTapProbe'
export * from './lib/createCarrierOneTapRuntime'
export * from './aiChat/aiChatShareImage'
export * from './aiChat/createMusicMiniPlayer'
export * from './aiChat/useAiChatViewVoiceCall'
export * from './aiChat/useAiChatSystemSettingsAccount'

/* 第十八批：chatLayout 域壳层（根字号 / Tab 导航 / 我的 Tab / 托盘未读 / 工作区布局偏好 / 桌面客户端下载） */
export * from './hooks/chatLayout/useChatRootFontSize'
export * from './hooks/chatLayout/useChatShellTabNavigation'
export * from './hooks/chatLayout/createUseChatShellMineTab'
export * from './hooks/chatLayout/createUseElectronTrayUnreadBadge'
export * from './hooks/chatLayout/createUseCodeWorkspaceLayoutPrefs'
export * from './hooks/chatLayout/createUseChatDesktopClientDownload'

/* 第十九批：壳层总编排 / 单会话 IM 通道（对应 vue `chatLayout/createUseChatLayoutShell`、`chatView/createUseChatImChannel`） */
export * from './hooks/chatLayout/createUseChatLayoutShell'
export * from './hooks/chatView/createUseChatImChannel'
export * from './lib/chatShellFullscreenQuery'

/* 第二十批：聊天页流式与档案域（对应 vue `chatView/createUseChatViewPageStreaming`） */
export * from './hooks/chatView/createUseChatViewPageStreaming'

/* 第二十一批：新建会话流程 / 会话切换与生命周期（对应 vue `chatView/useChatViewNewConversationFlow`、`useChatViewPageConversationSwitch`） */
export * from './hooks/chatView/createUseChatViewNewConversationFlow'
export * from './hooks/chatView/createUseChatViewPageConversationSwitch'

/* 第二十二批：聊天页输入草稿与快捷操作（对应 vue `chatView/useChatViewPageComposer`） */
export * from './hooks/chatView/useChatViewPageComposer'

/* 第二十三批：聊天页基础骨架（对应 vue `chatView/createUseChatViewPageCore`） */
export * from './hooks/chatView/createUseChatViewPageCore'

/* 第二十四批：聊天页总编排（对应 vue `chatView/createUseChatViewPage`） */
export * from './hooks/chatView/createUseChatViewPage'

/* 第二十五批：代码仓库会话 Tab 域（对应 vue `chatView/createUseWorkCodeRepoChatTabs`） */
export * from './hooks/chatView/createUseWorkCodeRepoChatTabs'

/* 第二十六批：Vue 本地壳层模块（第一批：本机标识 / 原生 shell / 系统栏 / 短视频上传 / 附件调试 / 会话面板样式 / Markdown 扩展） */
export * from './lib/projectMachine'
export * from './lib/capacitorShellExec'
export * from './lib/systemBars'
export * from './functions/api/chat/videoUpload'
export * from '../utils/cwAttachmentPreviewDebug'
export * from './constants/chatConversationManageSheetStyles'
export * from './lib/markdown/chatMarkdownCodeBlockExtensions'
export { createImAiAgentsApi } from '@zengchaowu/shared/functions/chat/lib/imAiAgentsApi'
export type {
  AiAgentRuntimeSnapshot,
  AiAgentTaskRunRow,
  CreateImAiAgentsApiOptions,
  ImAiAgentsDoFetch,
} from '@zengchaowu/shared/functions/chat/lib/imAiAgentsApi'

/* 第二十七批：路由开窗 / 下载版本号 / 通话流只读对象 / IM 网关 Socket 绑定层 / 录音会话工厂 */
export * from './lib/openChatRouteWindow'
export * from './lib/download/downloadRevisions'
export * from './lib/imCallStreamRefs'
export * from './lib/imGatewaySocket'
export * from './hooks/im/useImUnreadTotalBadge'

/* 第二十八批：更新检查（渲染进程发布清单 / 原生壳手动检查 / Electron 更新控制） */
export * from './lib/chatReleaseUpdateCheck'
export * from './lib/runCapacitorManualUpdateCheck'
export * from './lib/electronAppUpdate'

/* 第二十九批：Vue 运行时桥接的 React 等价实现（路由绑定 / 壳能力 / 窄表单页 / 登录弹窗 / 原生壳工具桥） */
export * from './lib/presentPhoneLoginDialog'
export * from './lib/pushCwNarrowFormPage'
export * from './aiChat/provideChatShellCapabilities'
export * from './lib/imNativeShellToolBridge'

/* 第三十批：页面 / 调试组件（对应 vue `chatKit/components/{PageChatView,PageChatLayout,BsChatMusicMiniPlayer,BsChatShellUpdateButton,BsDeviceFarmDebugPanel}`） */
export * from './constants/chatShellTabsContext'
export * from './components/BsChatMusicMiniPlayer'
export * from './components/BsChatShellUpdateButton'
export * from './components/BsDeviceFarmDebugPanel'
export * from './components/PageChatView'
export * from './components/PageChatLayout'
