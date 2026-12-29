import { useMemo, type ComponentType } from 'react'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_LEFT_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
  APP_PAGE_CHROME_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import brandLogoUrl from '../../../../shared/assets/logo-colorful.svg'
import { CwIcon } from '../CwIcon'
import { CwInAppWebLayer } from '../CwInAppWeb'
import { CwLoading } from '../CwLoading'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import { CwNarrowStackHost } from '../CwNarrowStackHost'
import { CwPushAside } from '../CwPushAside'
import { CwSplit } from '../CwSplit'
import BsAiChatVoiceCallOverlay from '../BsAiChatVoiceCallOverlay/BsAiChatVoiceCallOverlay'
import { useAiChatViewSidebar } from '../../hooks/useAiChatViewSidebar'
import { useCommonText } from '../../i18n/domains/common'
import type { AiChatPageActions, AiChatPageState } from './types'

/**
 * 宿主注入的面板组件：props 由宿主决定，等价于 Vue 的 `<component :is>`。
 * 用 `any` 是因为注入的组件各自带有必填 props（deps / publicAssetBaseUrl 等），
 * 用具体 Record 类型会反过来拒绝这些组件。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AiChatPagePanelComponent = ComponentType<any>

export interface PageAiChatViewProps {
  /** 宿主传入的会话列表 / 主区适配组件 */
  sessionListPanel: AiChatPagePanelComponent
  mainPanel: AiChatPagePanelComponent
  /** 页面状态聚合 */
  state: AiChatPageState
  /** 页面动作聚合（宿主注入路由 / composable 能力） */
  actions: AiChatPageActions
}

const AI_CHAT_NARROW_NAV_BAR_CLASS =
  'relative flex w-full shrink-0 items-center bg-[var(--bg-color-container)] py-1.5'

/**
 * 窄屏侧栏宽度：与 shared 的 `BROWSER_NARROW_SIDEBAR_SIZE` 保持一致。
 * 该常量所在模块会在运行时 import vue，React 侧不引用，故此处单独声明。
 */
const AI_CHAT_NARROW_SIDEBAR_SIZE = '17.5rem'

/** 只在程序化收起/展开时给侧栏加宽度过渡，拖拽分割线时不加，避免跟手延迟 */
const SIDEBAR_PANE_ANIMATING_CLASS =
  'transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] will-change-[width]'

/** AI 对话页：桌面端左右分栏 / 窄屏推入式会话侧栏 + 语音通话浮层 */
export default function PageAiChatView({
  sessionListPanel: SessionListPanel,
  mainPanel: MainPanel,
  state,
  actions,
}: PageAiChatViewProps) {
  const t = useCommonText()

  const {
    panelSize,
    setPanelSize,
    sidebarCollapsed,
    sidebarFirstMinSize,
    sidebarFirstMaxSize,
    collapseSidebar,
    expandSidebar,
    sidebarPaneClass,
    sidebarWidthAnimating,
  } = useAiChatViewSidebar()

  const sidebarPaneFirstClass = useMemo(
    () =>
      [
        sidebarPaneClass,
        sidebarWidthAnimating ? SIDEBAR_PANE_ANIMATING_CLASS : '',
      ]
        .filter(Boolean)
        .join(' '),
    [sidebarPaneClass, sidebarWidthAnimating],
  )

  const sessionListBind = useMemo(
    () => ({
      sessions: state.sessions,
      activeSessionId: state.activeSessionId,
      listLoading: state.listLoading,
      sessionListActions: state.sessionListActions,
    }),
    [
      state.sessions,
      state.activeSessionId,
      state.listLoading,
      state.sessionListActions,
    ],
  )

  const mainPanelBind = useMemo(
    () => ({
      sessionId: state.activeSessionId,
      sessionTitle: state.displaySessionTitle,
      models: state.models,
      selectedModelId: state.selectedModelId,
      knowledgeCollections: state.knowledgeCollections,
      selectedCollectionIds: state.selectedCollectionIds,
      temperature: state.temperature,
      showTemperature: state.showTemperature,
      modelTools: state.modelTools,
      enabledTools: state.enabledTools,
      voiceCallAvailable: state.voiceCallAvailable,
      messages: state.displayMessages,
      messagesLoading: state.messagesLoading,
      messagesLoadingOlder: state.messagesLoadingOlder,
      messagesHasOlder: state.messagesHasOlder,
      bindMessageListViewport: state.bindMessageListViewport,
      onLoadOlder: state.onLoadOlderMessages,
      sending: state.sending,
      voiceCommitting: state.voiceCommitting,
      showEmptyWelcome: state.showEmptyWelcome,
      suggestions: state.suggestions,
      suggestionsLoading: state.suggestionsLoading,
      focusComposerNonce: state.composerFocusNonce,
      forkEditActive: state.forkEditActive,
      forkEditPrefill: state.forkEditPrefill,
    }),
    [
      state.activeSessionId,
      state.displaySessionTitle,
      state.models,
      state.selectedModelId,
      state.knowledgeCollections,
      state.selectedCollectionIds,
      state.temperature,
      state.showTemperature,
      state.modelTools,
      state.enabledTools,
      state.voiceCallAvailable,
      state.displayMessages,
      state.messagesLoading,
      state.messagesLoadingOlder,
      state.messagesHasOlder,
      state.bindMessageListViewport,
      state.onLoadOlderMessages,
      state.sending,
      state.voiceCommitting,
      state.showEmptyWelcome,
      state.suggestions,
      state.suggestionsLoading,
      state.composerFocusNonce,
      state.forkEditActive,
      state.forkEditPrefill,
    ],
  )

  function renderMainPanel(className: string) {
    return (
      <MainPanel
        className={className}
        {...mainPanelBind}
        onTemperatureChange={actions.updateTemperature}
        onToggleModelTool={actions.toggleModelTool}
        onForkEditCancel={actions.forkEditCancel}
        onSubmit={actions.submit}
        onVoiceRecorded={actions.voiceRecorded}
        onPickSuggestion={actions.pickSuggestion}
        onStop={actions.stop}
        onSelectedModelIdChange={actions.updateSelectedModelId}
        onSelectedCollectionIdsChange={actions.updateSelectedCollectionIds}
        onAssistantFeedback={actions.assistantFeedback}
        onForkFromMessage={actions.forkFromMessage}
        onRetryOutbound={actions.retryOutbound}
        onVoiceCall={actions.voiceCall}
        onChoicePick={actions.choicePick}
      />
    )
  }

  return (
    <div className="flex h-full max-h-full min-h-0 flex-1 flex-col bg-[var(--bg-color-page)]">
      <div className="flex h-full min-h-0 min-w-0 flex-1">
        {!state.isBelowMd ? (
          <CwSplit
            firstSize={panelSize}
            onFirstSizeChange={setPanelSize}
            direction="horizontal"
            firstMinSize={sidebarFirstMinSize}
            firstMaxSize={sidebarFirstMaxSize}
            secondMinSize="17.5rem"
            className="min-h-0 min-w-0 flex-1"
            firstClass={sidebarPaneFirstClass}
            dividerClass={
              sidebarCollapsed
                ? 'pointer-events-none opacity-0 transition-opacity duration-200'
                : 'transition-opacity duration-200'
            }
            dividerHitPx={sidebarCollapsed ? 0 : 5}
            firstSlot={
              <aside className="relative h-full min-h-0 overflow-hidden bg-[var(--bg-color-secondarycontainer)]">
                <div
                  className={[
                    'absolute inset-0 flex min-h-0 flex-col transition-opacity duration-200 ease-out',
                    sidebarCollapsed
                      ? 'pointer-events-none opacity-0'
                      : 'opacity-100',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    transitionDelay: sidebarCollapsed ? '0ms' : '90ms',
                  }}
                >
                  <SessionListPanel
                    className="h-full"
                    style={{ minWidth: '13.75rem' }}
                    {...sessionListBind}
                    onSelect={actions.selectSession}
                    onCreate={actions.createSession}
                    onCollapse={collapseSidebar}
                  />
                </div>
              </aside>
            }
            secondSlot={
              <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <div
                  className="absolute left-3 top-3 z-[var(--z-index-above)] flex items-center gap-2.5"
                  style={sidebarCollapsed ? undefined : { display: 'none' }}
                >
                  <img
                    src={brandLogoUrl}
                    alt=""
                    width="28"
                    height="28"
                    className="block h-7 w-7 shrink-0 object-contain"
                  />
                  <div
                    className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] p-[0.2rem]"
                    role="group"
                    aria-label={t('common.aiChatView.sidebarActions')}
                  >
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                      aria-label={t('common.aiChatView.expandSidebar')}
                      onClick={expandSidebar}
                    >
                      <CwIcon
                        name="common--layout--left-line"
                        prefix="icon"
                        mode="symbol"
                        size={1.125}
                      />
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]"
                      aria-label={t('common.aiChatView.newConversation')}
                      onClick={actions.createSession}
                    >
                      <CwIcon name="common--action--circle-add-line" prefix="icon" size={1.25} />
                    </button>
                  </div>
                </div>
                {renderMainPanel('min-h-0 min-w-0 flex-1')}
              </div>
            }
          />
        ) : (
          /* 窄视口：会话为 CwStack 根；设置 / 充值 push 从右侧滑入 */
          <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[var(--bg-color-container)]">
            <CwNarrowStackHost className="h-full min-h-0">
              <CwPushAside
                open={state.narrowSidebarOpen}
                width={AI_CHAT_NARROW_SIDEBAR_SIZE}
                onClose={actions.closeNarrowSidebar}
                main={
                  <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    <div
                      className={[
                        'shrink-0 bg-[var(--bg-color-container)]',
                        APP_PAGE_CHROME_SAFE_TOP_CLASS,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <CwNavBar
                        appearance="full-width"
                        bordered={false}
                        titleAlign="absolute"
                        title={state.displaySessionTitle}
                        className={AI_CHAT_NARROW_NAV_BAR_CLASS}
                        innerClass="w-full min-w-0 flex-1 px-1.5"
                        texts={{ ariaLabel: t('common.aiChatView.conversationAriaLabel') }}
                        leftSlot={
                          <button
                            type="button"
                            className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                            aria-label={t('common.aiChatView.openConversationList')}
                            onClick={actions.openNarrowSidebar}
                          >
                            <CwIcon
                              name="common--layout--left-line"
                              prefix="icon"
                              mode="symbol"
                              size={1.25}
                            />
                          </button>
                        }
                        rightSlot={
                          <>
                            {state.showClientDownload ? (
                              <button
                                type="button"
                                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                                aria-label={state.clientDownloadAriaLabel}
                                disabled={state.clientDownloadBusy}
                                onClick={actions.clientDownload}
                              >
                                {state.clientDownloadBusy ? (
                                  <CwLoading type="spinner" size="small" />
                                ) : (
                                  <CwIcon
                                    name="common--action--download-line"
                                    prefix="icon"
                                    size={1.25}
                                  />
                                )}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className={[
                                CW_NAV_BAR_ICON_BUTTON_CLASS,
                                state.models.length === 0
                                  ? 'invisible pointer-events-none'
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                              aria-label={t('common.aiChatView.modelSettings')}
                              tabIndex={state.models.length === 0 ? -1 : undefined}
                              aria-hidden={state.models.length === 0 ? true : undefined}
                              onClick={actions.openModelSettings}
                            >
                              <CwIcon
                                name="common--action--more-line"
                                prefix="icon"
                                size={1.25}
                              />
                            </button>
                          </>
                        }
                      />
                    </div>
                    {renderMainPanel('min-h-0 flex-1')}
                  </div>
                }
              >
                <aside
                  ref={actions.setNarrowAsideElement}
                  className={[
                    'relative h-full w-full min-h-0 overflow-hidden bg-[var(--bg-color-secondarycontainer)]',
                    APP_OVERLAY_SAFE_LEFT_CLASS,
                    APP_OVERLAY_SAFE_TOP_CLASS,
                    APP_OVERLAY_SAFE_BOTTOM_CLASS,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-modal={state.narrowSidebarOpen ? true : undefined}
                >
                  <SessionListPanel
                    className="h-full"
                    {...sessionListBind}
                    onSelect={actions.narrowSelectSession}
                    onCreate={actions.narrowCreateSession}
                    onCollapse={actions.closeNarrowSidebar}
                  />
                </aside>
              </CwPushAside>
            </CwNarrowStackHost>
          </div>
        )}
      </div>

      {state.voiceCallOpen ? (
        <BsAiChatVoiceCallOverlay
          applySystemBars={actions.applySystemBars}
          status={state.voiceCallStatus}
          errorMessage={state.voiceCallError}
          muted={state.voiceCallMuted}
          levels={state.voiceCallLevels}
          turns={state.voiceCallTurns}
          partialAssistant={state.voiceCallPartialAssistant}
          durationLabel={state.voiceCallDurationLabel}
          title={state.displaySessionTitle}
          onHangup={actions.voiceHangup}
          onToggleMute={actions.voiceToggleMute}
          onClose={actions.voiceClose}
        />
      ) : null}
      <CwInAppWebLayer />
    </div>
  )
}