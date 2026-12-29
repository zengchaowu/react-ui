import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { ComponentType, MouseEvent as ReactMouseEvent } from 'react'
import type { ChatMessage, ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import type {
  AiChatAvailableModel,
  AiChatMessage,
  AiChatSuggestionsPayload,
} from '@zengchaowu/shared/types/ai-chat'
import type { AiChatAttachment } from '@zengchaowu/shared/functions/ai/normalizeAiChatAttachments'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import type { HoldToRecordClip } from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import { IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX } from '@zengchaowu/shared/functions/im/imMessageViewLayout'
import type { RefObject } from 'react'
import {
  useChatMessagesPanelScroll,
  useChatMessagesThreadAutoScrollWatch,
  type ChatMessagesPanelListHandle,
} from '../../hooks/useChatMessagesPanelScroll'
import CwChatMessageListArea from '../CwChatMessageListArea/CwChatMessageListArea'
import type { CwChatMessageListAreaHandle } from '../CwChatMessageListArea/types'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import CwSplit from '../CwSplit/CwSplit'
import {
  CW_AI_ASSISTANT_BUBBLE_APPEARANCE as AI_CHAT_ASSISTANT_BUBBLE_APPEARANCE,
  CW_CHAT_MESSAGE_ASSISTANT_ACTIONS_ACTION_ICON_CLASS,
  cwChatMessageAssistantActionIconStyles,
  type CwChatAssistantMessageFeedbackVote,
  type CwChatMessageBubbleAppearance,
} from '../CwChatMessageCell'
import type { AiChatMainPanelDeps, KnowledgeCollection } from './types'
import BsAiChatComposerArea from '../BsAiChatComposerArea/BsAiChatComposerArea'
import BsAiChatEmptyWelcome from '../BsAiChatEmptyWelcome/BsAiChatEmptyWelcome'
import BsAiChatHtmlPreviewPanel from '../BsAiChatHtmlPreviewPanel/BsAiChatHtmlPreviewPanel'
import BsAiChatMainPanelHeader from '../BsAiChatMainPanelHeader/BsAiChatMainPanelHeader'
import BsAiChatOwnForkAction from '../BsAiChatOwnForkAction/BsAiChatOwnForkAction'
import { showAiChatShareImageDialog } from '../BsAiChatShareImageDialog/showAiChatShareImageDialog'
import { openAiChatAttachmentPreview } from '../aiChat/openAiChatAttachmentPreview'
import { useAiChatHtmlPreviewPane } from '../aiChat/useAiChatHtmlPreviewPane'
import { useAiChatPanelDerived } from '../aiChat/useAiChatPanelDerived'
import {
  isAssistantMarkdownMessage,
  useAiChatMessageSpeech,
} from '../aiChat/useAiChatMessageSpeech'
import { useAiChatMessageActions } from '../aiChat/useAiChatMessageActions'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { useAiChatMainText as useCwText } from '../../i18n/domains/aiChatMain'

/** 消息区与左侧会话列表同底：--bg-color-container */
const AI_CHAT_MESSAGES_CLASS =
  'ai-chat-view__main box-border min-h-0 flex-1 bg-[var(--bg-color-container)]'
/** 左右 padding / 列宽由根节点上挂的 --ai-chat-main-* 变量统一（勿再写死 px-*） */
const AI_CHAT_MESSAGES_CONTENT_CLASS =
  'box-border mx-auto w-full max-w-[var(--ai-chat-main-column)] space-y-8 px-[var(--ai-chat-main-pad-x)] py-3'

/** 代码块「执行」按钮支持的语言：仅 HTML 单文件可用 iframe 预览 */
const codeBlockPreviewLanguages = ['html']

export interface BsAiChatMainPanelProps {
  /** 宿主注入：消息操作 / 朗读 / 知识库预览 / 输入区 */
  deps: AiChatMainPanelDeps
  /** 公共资源根（由宿主按部署方式解析后传入） */
  publicAssetBaseUrl: string
  /** 宿主私有播放器组件（可选） */
  musicPlayerComponent?: ComponentType
  sessionId?: string | null
  sessionTitle?: string
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  knowledgeCollections?: KnowledgeCollection[]
  selectedCollectionIds?: string[]
  messages: AiChatMessage[]
  messagesLoading: boolean
  messagesLoadingOlder?: boolean
  messagesHasOlder?: boolean
  sending: boolean
  /** 语音已显示，转写上传还没结束 */
  voiceCommitting?: boolean
  /** 注册消息列表滚动容器（首屏条数估算） */
  bindMessageListViewport?: (getter: () => HTMLElement | null) => void
  onLoadOlder?: () => void | Promise<void>
  showEmptyWelcome?: boolean
  suggestions?: AiChatSuggestionsPayload
  suggestionsLoading?: boolean
  /** 递增时聚焦输入框（新建会话等） */
  focusComposerNonce?: number
  /** 「编辑后继续」态：输入框上方提示条 */
  forkEditActive?: boolean
  /** 「编辑后继续」预填：nonce 变化时输入框写入 text */
  forkEditPrefill?: { nonce: number; text: string }
  /** 对方 AI 气泡外观；默认去边框与 padding */
  assistantBubbleAppearance?: CwChatMessageBubbleAppearance
  /** 是否展示助手消息操作栏 */
  showAssistantMessageActions?: boolean
  /** 采样温度（模型能力允许时显示滑块） */
  temperature?: number
  /** 当前模型是否允许调节温度 */
  showTemperature?: boolean
  /** 当前模型可开的工具（开关条） */
  modelTools?: Array<{ key: string; label: string }>
  /** 已开启的工具 key */
  enabledTools?: string[]
  /** 服务端是否配置了实时语音，未配置时隐藏语音通话入口 */
  voiceCallAvailable?: boolean

  /** 等价 Vue `@submit` */
  onSubmit?: (payload: {
    text: string
    attachments?: AiChatAttachment[]
    voice?: AiChatVoice
  }) => void
  /** 等价 Vue `@voice-recorded` */
  onVoiceRecorded?: (clip: HoldToRecordClip) => void
  /** 等价 Vue `@pick-suggestion` */
  onPickSuggestion?: (text: string) => void
  /** 等价 Vue `@stop` */
  onStop?: () => void
  /** 等价 Vue `@update:selectedModelId` */
  onSelectedModelIdChange?: (value: string | null) => void
  /** 等价 Vue `@update:selectedCollectionIds` */
  onSelectedCollectionIdsChange?: (value: string[]) => void
  /** 等价 Vue `@assistant-feedback` */
  onAssistantFeedback?: (payload: {
    messageId: string
    vote: CwChatAssistantMessageFeedbackVote | null
  }) => void
  /** 等价 Vue `@update:temperature` */
  onTemperatureChange?: (value: number) => void
  /** 等价 Vue `@toggle-model-tool` */
  onToggleModelTool?: (key: string) => void
  /** 等价 Vue `@fork-from-message` */
  onForkFromMessage?: (messageId: string) => void
  /** 等价 Vue `@fork-edit-cancel` */
  onForkEditCancel?: () => void
  /** 等价 Vue `@retry-outbound` */
  onRetryOutbound?: (messageId: string) => void
  /** 等价 Vue `@voice-call` */
  onVoiceCall?: () => void
  /** 等价 Vue `@choice-pick`：点选 `im.choice` 卡片后由宿主发一条文本消息 */
  onChoicePick?: (payload: import('../CwChatMessageCell/types').CwChatChoicePickPayload) => void
}

/** AI 对话主区：标题栏 + 消息列表 / 空态 + 输入区，桌面端可开右侧 HTML 预览栏 */
export default function BsAiChatMainPanel({
  deps,
  publicAssetBaseUrl,
  musicPlayerComponent,
  sessionId,
  sessionTitle,
  models,
  selectedModelId,
  knowledgeCollections = [],
  selectedCollectionIds = [],
  messages,
  messagesLoading,
  messagesLoadingOlder = false,
  messagesHasOlder = false,
  sending,
  voiceCommitting,
  bindMessageListViewport,
  onLoadOlder,
  showEmptyWelcome,
  suggestions,
  suggestionsLoading,
  focusComposerNonce,
  forkEditActive,
  forkEditPrefill,
  assistantBubbleAppearance,
  showAssistantMessageActions = true,
  temperature = 0.7,
  showTemperature = false,
  modelTools = [],
  enabledTools = [],
  voiceCallAvailable = true,
  onSubmit,
  onVoiceRecorded,
  onPickSuggestion,
  onStop,
  onSelectedModelIdChange,
  onSelectedCollectionIdsChange,
  onAssistantFeedback,
  onTemperatureChange,
  onToggleModelTool,
  onForkFromMessage,
  onForkEditCancel,
  onRetryOutbound,
  onVoiceCall,
  onChoicePick,
}: BsAiChatMainPanelProps) {
  const t = useCwText()
  const { isBelowMd } = useAppLayoutViewport()

  const resolvedAssistantBubbleAppearance =
    assistantBubbleAppearance ?? AI_CHAT_ASSISTANT_BUBBLE_APPEARANCE

  const { emptyWelcomeTitle, emptyWelcomeItems, showWelcome, imMessages, messageListRemountKey } =
    useAiChatPanelDerived({
      sessionId,
      sessionTitle,
      models,
      selectedModelId,
      messages,
      messagesLoading,
      showEmptyWelcome,
      suggestions,
    })

  const messageListAreaRef = useRef<CwChatMessageListAreaHandle | null>(null)

  const { resolveSpeechPlaying, onAssistantActionSpeech } = useAiChatMessageSpeech(
    { sessionId: () => sessionId },
    deps.messageSpeech,
  )

  const {
    resolveFeedbackVote,
    onAssistantActionCopy,
    onAssistantActionFeedback,
    onAssistantMessageShare,
    onMarkdownCodeBlockCopy,
    sharePreview,
    shareBusy,
    closeSharePreview,
    onSharePreviewActions,
  } = useAiChatMessageActions(
    {
      getMessages: () => messages,
      getSessionId: () => sessionId,
      emitFeedback: (payload) => onAssistantFeedback?.(payload),
    },
    deps.messageActions,
  )

  const shareImageDialogRef = useRef<{ close: () => void } | null>(null)
  const shareBusyRef = useRef(shareBusy)
  shareBusyRef.current = shareBusy

  /** 分享图片预览走函数式全屏浮层；sharePreview 变化即开关预览 */
  useEffect(() => {
    shareImageDialogRef.current?.close()
    shareImageDialogRef.current = null
    if (!sharePreview) return
    shareImageDialogRef.current = showAiChatShareImageDialog({
      imageUrl: sharePreview.dataUrl,
      getSharing: () => shareBusyRef.current,
      onShare: onSharePreviewActions,
      onClose: closeSharePreview,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharePreview])

  useEffect(() => {
    return () => {
      shareImageDialogRef.current?.close()
      shareImageDialogRef.current = null
    }
  }, [])

  /** 消息列表实例代理：随内部 `CwChatMessageList` 就绪而变化 */
  const messageListRef = useMemo<RefObject<ChatMessagesPanelListHandle | null>>(
    () => ({
      get current() {
        return messageListAreaRef.current?.messageListRef.current ?? null
      },
    }),
    [],
  )

  const { scheduleScrollToBottom, syncAtBottomFromUserScroll } =
    useChatMessagesPanelScroll(messageListRef)

  const autoScrollDeps = useMemo(() => {
    if (showWelcome) return ''
    const last = messages[messages.length - 1]
    return [messages.length, last?.content, last?.id, sending, messagesLoading].join('|')
  }, [showWelcome, messages, sending, messagesLoading])

  useChatMessagesThreadAutoScrollWatch({
    loading: messagesLoading,
    loadingOlder: messagesLoadingOlder,
    scheduleScrollToBottom,
    deps: autoScrollDeps,
  })

  const { htmlPreview, chatPaneSize, setChatPaneSize, onMarkdownCodeBlockPreview, closeHtmlPreview } =
    useAiChatHtmlPreviewPane({ sessionId })

  const handleKnowledgeSourceClick = useCallback(
    (source: ChatMessageKnowledgeSource) => {
      deps.openKnowledgeDocument(source)
    },
    [deps],
  )

  const handleListScroll = useCallback(() => {
    syncAtBottomFromUserScroll()
  }, [syncAtBottomFromUserScroll])

  const handleComposerSubmit = useCallback(
    (payload: { text: string; attachments?: AiChatAttachment[]; voice?: AiChatVoice }) => {
      scheduleScrollToBottom(true)
      onSubmit?.(payload)
    },
    [scheduleScrollToBottom, onSubmit],
  )

  const handlePickSuggestion = useCallback(
    (text: string) => {
      scheduleScrollToBottom(true)
      onPickSuggestion?.(text)
    },
    [scheduleScrollToBottom, onPickSuggestion],
  )

  const handleInlineAttachmentsOpen = useCallback((m: ChatMessage) => {
    const images = (m.inlineAttachments ?? [])
      .map((a) => a.url?.trim())
      .filter((u): u is string => !!u)
    if (images.length === 0) return
    openAiChatAttachmentPreview({
      items: images.map((src, i) => ({ key: i, src, alt: '' })),
      initialIndex: 0,
      chatMessageId: m.id,
    })
  }, [])

  const MusicPlayer = musicPlayerComponent

  /** 注册消息列表滚动容器（首次挂载与空态切换后） */
  useEffect(() => {
    bindMessageListViewport?.(
      () => messageListAreaRef.current?.getViewport() ?? null,
    )
  }, [bindMessageListViewport, showWelcome])

  const handleRetryOutbound = useCallback(
    (message: ChatMessage) => {
      onRetryOutbound?.(String(message.id))
    },
    [onRetryOutbound],
  )

  const handleAssistantShareClick = useCallback(
    (event: ReactMouseEvent, message: ChatMessage) => {
      event.stopPropagation()
      onAssistantMessageShare(message)
    },
    [onAssistantMessageShare],
  )

  return (
    <section
      className={[
        'ai-chat-main ai-chat-view__main flex min-h-0 min-w-0 flex-1 bg-[var(--bg-color-container)] [--ai-chat-main-column:48rem]',
        isBelowMd
          ? '[--ai-chat-main-pad-x:1rem]'
          : '[--ai-chat-main-pad-x:1.5rem]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CwSplit
        direction="horizontal"
        className="min-h-0 min-w-0 flex-1"
        firstSize={chatPaneSize}
        firstMinSize="18rem"
        secondMinSize="16rem"
        dividerClass={htmlPreview ? '' : 'hidden'}
        onFirstSizeChange={(value) => {
          if (typeof value === 'number') setChatPaneSize(value)
        }}
        firstSlot={
          <>
            <BsAiChatMainPanelHeader sessionTitle={sessionTitle} />

            {messagesLoading ? (
              <div className="flex flex-1 items-center justify-center min-h-0">
                <CwLoading type="spinner" size="small" />
              </div>
            ) : (
              <>
                <div
                  className={[
                    'flex min-h-0 flex-1 flex-col bg-[var(--bg-color-container)]',
                    showWelcome ? 'overflow-y-auto' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {showWelcome ? (
                    <BsAiChatEmptyWelcome
                      title={emptyWelcomeTitle}
                      items={emptyWelcomeItems}
                      loading={suggestionsLoading}
                      onPick={handlePickSuggestion}
                    />
                  ) : (
                    <CwChatMessageListArea
                      ref={messageListAreaRef}
                      messages={imMessages}
                      loading={false}
                      messageListRemountKey={messageListRemountKey}
                      showPeerSender={false}
                      mediaBubbleMaxSide={300}
                      narrowLayoutBreakpointPx={
                        IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX
                      }
                      alwaysFullWidthBubbles={true}
                      messageSelectionActive={false}
                      enableMessageMultiSelect={false}
                      selectedMessageIds={[]}
                      messagesClass={AI_CHAT_MESSAGES_CLASS}
                      messagesContentClass={AI_CHAT_MESSAGES_CONTENT_CLASS}
                      peerBubbleAppearance={resolvedAssistantBubbleAppearance}
                      showAssistantActions={
                        showAssistantMessageActions
                          ? isAssistantMarkdownMessage
                          : false
                      }
                      assistantActionsRevealOnHover={true}
                      assistantActionsDisabled={(m) => m.status === 'sending'}
                      assistantFeedbackVote={resolveFeedbackVote}
                      assistantSpeechPlaying={resolveSpeechPlaying}
                      hasOlder={messagesHasOlder}
                      loadingOlder={messagesLoadingOlder}
                      onLoadOlder={onLoadOlder}
                      markdownCodeBlockPreviewLanguages={codeBlockPreviewLanguages}
                      onScroll={handleListScroll}
                      onAttachmentPreviewOpen={openAiChatAttachmentPreview}
                      onMarkdownCodeBlockCopy={onMarkdownCodeBlockCopy}
                      onMarkdownCodeBlockPreview={onMarkdownCodeBlockPreview}
                      onKnowledgeSourceClick={handleKnowledgeSourceClick}
                      onInlineAttachmentsOpen={handleInlineAttachmentsOpen}
                      onAssistantActionSpeech={onAssistantActionSpeech}
                      onAssistantActionCopy={onAssistantActionCopy}
                      onAssistantActionFeedback={onAssistantActionFeedback}
                      onRetryOutbound={handleRetryOutbound}
                      onChoicePick={(payload) => onChoicePick?.(payload)}
                      ownSideActionSlot={({ message }) => (
                        <BsAiChatOwnForkAction
                          message={message}
                          onFork={() => onForkFromMessage?.(String(message.id))}
                        />
                      )}
                      assistantMessageShareSlot={({ message }) => (
                        <span
                          role="button"
                          tabIndex={0}
                          className={CW_CHAT_MESSAGE_ASSISTANT_ACTIONS_ACTION_ICON_CLASS}
                          aria-label={t('aiChatMain.main.share')}
                          title={t('aiChatMain.main.share')}
                          onClick={(event) => handleAssistantShareClick(event, message)}
                          onKeyDown={(event) => {
                            if (event.key !== 'Enter' && event.key !== ' ') return
                            event.preventDefault()
                            event.stopPropagation()
                            onAssistantMessageShare(message)
                          }}
                        >
                          <CwIcon
                            name="common--action--share-line"
                            prefix="icon"
                            size={cwChatMessageAssistantActionIconStyles.size ?? 1}
                            className={cwChatMessageAssistantActionIconStyles.class}
                          />
                        </span>
                      )}
                    />
                  )}
                </div>

                {MusicPlayer ? <MusicPlayer /> : null}

                <BsAiChatComposerArea
                  deps={deps.composer}
                  publicAssetBaseUrl={publicAssetBaseUrl}
                  sessionId={sessionId}
                  models={models}
                  selectedModelId={selectedModelId}
                  knowledgeCollections={knowledgeCollections}
                  selectedCollectionIds={selectedCollectionIds}
                  sending={sending}
                  voiceCommitting={voiceCommitting}
                  focusComposerNonce={focusComposerNonce}
                  forkEditActive={forkEditActive}
                  forkEditPrefill={forkEditPrefill}
                  temperature={temperature}
                  showTemperature={showTemperature}
                  modelTools={modelTools}
                  enabledTools={enabledTools}
                  voiceCallAvailable={voiceCallAvailable}
                  onSubmit={handleComposerSubmit}
                  onVoiceRecorded={(clip) => onVoiceRecorded?.(clip)}
                  onStop={() => onStop?.()}
                  onSelectedModelIdChange={onSelectedModelIdChange}
                  onSelectedCollectionIdsChange={onSelectedCollectionIdsChange}
                  onTemperatureChange={onTemperatureChange}
                  onToggleModelTool={onToggleModelTool}
                  onVoiceCall={() => onVoiceCall?.()}
                  onForkEditCancel={() => onForkEditCancel?.()}
                />
              </>
            )}
          </>
        }
        secondSlot={
          htmlPreview ? (
            <BsAiChatHtmlPreviewPanel
              code={htmlPreview.code}
              onClose={closeHtmlPreview}
            />
          ) : null
        }
      />
    </section>
  )
}