import { useEffect, useMemo, useRef, useState } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'
import { CW_AI_ASSISTANT_BUBBLE_APPEARANCE } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleSurface'
import CwAttachmentPreview from '../CwAttachmentPreview/CwAttachmentPreview'
import type { CwAttachmentGalleryItem } from '../CwAttachmentGallery/types'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import CwChatMessageComposer from '../CwChatMessageComposer/CwChatMessageComposer'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer/types'
import CwChatMessageList, {
  type CwChatMessageListHandle,
} from '../CwChatMessageList/CwChatMessageList'
import CwLoading from '../CwLoading/CwLoading'
import { cwWorkbenchAiPanelStyles } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/styles'
import { defaultCwWorkbenchAiPanelTexts } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/texts'
import type { CwWorkbenchAiPanelProps } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/types'
import type { CwMessageInputFileRef } from '@zengchaowu/ui-shared/components/CwMessageInput/types'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { useCommonLayoutText } from '../../i18n/domains/commonLayout'

export interface CwWorkbenchAiPanelComponentProps
  extends CwWorkbenchAiPanelProps,
    Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className' | 'onSubmit'> {
  /** 等价 Vue 具名插槽 `banner` */
  bannerSlot?: ReactNode
  /** 等价 Vue 具名插槽 `status` */
  statusSlot?: ReactNode
  /** 等价 Vue 具名插槽 `composer-attachments` */
  composerAttachmentsSlot?: ReactNode
  /** 等价 Vue 作用域插槽 `message-extra`：渲染在单条消息 cell 正下方 */
  messageExtraSlot?: (scope: { message: ChatMessage }) => ReactNode
  /** 等价 Vue `close` */
  onClose?: () => void
  /** 等价 Vue `clear` */
  onClear?: () => void
  /** 等价 Vue `stop` */
  onStop?: () => void
  /** 等价 Vue `retry`：点自家消息右侧的重试图标 */
  onRetry?: (message: ChatMessage) => void
  /** 等价 Vue `submit` */
  onSubmit?: (payload: {
    html: string
    files: File[]
    refs: CwMessageInputFileRef[]
  }) => void
  className?: string
}

function noopDownload() {
  /* workbench sidebar has no file messages by default */
}

export function CwWorkbenchAiPanel({
  title,
  subtitle = '',
  messages = [],
  busy = false,
  ready = true,
  loading = false,
  errorMessage = '',
  avatarFallbackSrc,
  publicAssetBaseUrl,
  hasSelectionContext = false,
  acceptTreePathDrop = false,
  enableAttachments = false,
  welcomeFeatures: welcomeFeaturesProp,
  texts: textsProp,
  bannerSlot,
  statusSlot,
  composerAttachmentsSlot,
  messageExtraSlot,
  onStop,
  onRetry,
  onSubmit,
  className,
  ...rest
}: CwWorkbenchAiPanelComponentProps) {
  const styles = cwWorkbenchAiPanelStyles

  const t = useCommonLayoutText()

  const mergedTexts = useMemo(
    () => ({ ...defaultCwWorkbenchAiPanelTexts, ...textsProp }),
    [textsProp],
  )

  const avatarSrc = String(avatarFallbackSrc ?? '').trim()

  const publicAssetBase = String(publicAssetBaseUrl ?? '').trim()

  /** 空会话欢迎区：没有消息且没有在生成时展示 */
  const welcomeVisible = !loading && messages.length === 0 && !busy

  const welcomeTitle = String(title ?? '').trim() || mergedTexts.title || ''

  const welcomeSubtitle = String(subtitle ?? '').trim() || mergedTexts.welcomeSubtitle || ''

  const welcomeInitial = Array.from(welcomeTitle)[0] ?? ''

  /** 能力清单：宿主传了就完全覆盖（含空数组），否则用组件库默认三条 */
  const welcomeFeatureList = welcomeFeaturesProp
    ? welcomeFeaturesProp.map((item) => item.trim()).filter(Boolean)
    : [
        t('commonLayout.workbenchAiPanel.welcomeFeature1'),
        t('commonLayout.workbenchAiPanel.welcomeFeature2'),
        t('commonLayout.workbenchAiPanel.welcomeFeature3'),
      ].filter(Boolean)

  const composerPlaceholder = hasSelectionContext
    ? mergedTexts.composerPlaceholderWithContext
    : mergedTexts.composerPlaceholder

  const listRef = useRef<CwChatMessageListHandle | null>(null)
  const composerRef = useRef<CwChatMessageComposerHandle | null>(null)

  /** 点能力标签：直接把这句话发出去（等价于用户手输后回车） */
  const onWelcomeFeaturePick = (feature: string) => {
    const text = feature.trim()
    if (!text) return
    onSubmit?.({ html: text, files: [], refs: [] })
  }

  /** 用户消息内上下文图标缩略图的全屏预览 */
  const [previewState, setPreviewState] = useState<{
    items: CwAttachmentGalleryItem[]
    initialIndex: number
  } | null>(null)

  const handleAttachmentPreviewOpen = (
    payload: CwChatAttachmentPreviewOpenPayload,
  ) => {
    setPreviewState({
      items: payload.items.map((item) => ({
        key: item.key,
        kind: 'image' as const,
        src: item.src,
      })),
      initialIndex: payload.initialIndex ?? 0,
    })
  }

  /** 发送新消息 / 进入或结束生成时贴底，保证最新气泡可见 */
  useEffect(() => {
    listRef.current?.scrollToBottom()
  }, [messages.length, busy])

  return (
    <div
      {...rest}
      className={[styles.root, className].filter(Boolean).join(' ')}
    >
      {bannerSlot}
      {statusSlot}

      {errorMessage ? (
        <p className={styles.errorBanner}>{errorMessage}</p>
      ) : null}

      <div className={styles.listWrap}>
        <CwChatMessageList
          ref={listRef}
          className="min-h-0 flex-1"
          messages={messages}
          layoutVariant="workspace"
          peerAvatarFallbackSrc={avatarSrc}
          mentionAvatarFallbackSrc={avatarSrc}
          downloadByUrl={noopDownload}
          alwaysFullWidthBubbles={true}
          showPeerSenderInMultiParty={false}
          peerBubbleAppearance={CW_AI_ASSISTANT_BUBBLE_APPEARANCE}
          publicAssetBaseUrl={publicAssetBase}
          texts={{ empty: welcomeVisible || loading ? '' : mergedTexts.emptyMessages }}
          rootClass="h-full min-h-0"
          contentClass="px-2 py-2"
          onAttachmentPreviewOpen={handleAttachmentPreviewOpen}
          onRetryAgentProxy={onRetry}
          renderMessageExtra={
            messageExtraSlot
              ? (message) => messageExtraSlot({ message })
              : undefined
          }
        />
        {loading ? (
          <div className={styles.loadingOverlay} role="status" aria-live="polite">
            <CwLoading type="spinner" size="small" />
          </div>
        ) : null}
        {welcomeVisible ? (
          <div className={styles.welcome}>
            {avatarSrc ? (
              <img src={avatarSrc} alt="" className={styles.welcomeAvatar} />
            ) : welcomeInitial ? (
              <span className={styles.welcomeAvatarFallback} aria-hidden="true">
                {welcomeInitial}
              </span>
            ) : null}
            <h2 className={styles.welcomeTitle}>{welcomeTitle}</h2>
            {welcomeSubtitle ? (
              <p className={styles.welcomeSubtitle}>{welcomeSubtitle}</p>
            ) : null}
            {welcomeFeatureList.length > 0 ? (
              <ul className={styles.welcomeFeatures}>
                {welcomeFeatureList.map((feature) => (
                  <li key={feature} className="m-0 max-w-full">
                    <button
                      type="button"
                      className={styles.welcomeFeatureItem}
                      onClick={() => onWelcomeFeaturePick(feature)}
                    >
                      {feature}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={styles.composerWrap}>
        <CwChatMessageComposer
          ref={composerRef}
          layoutVariant="workspace"
          fileDropMode="attach"
          mentionAvatarFallbackSrc={avatarSrc}
          publicAssetBaseUrl={publicAssetBase}
          disabled={!ready}
          enableAttachments={enableAttachments}
          acceptTreePathDrop={acceptTreePathDrop}
          showToolbar={false}
          stopReplyActive={busy}
          workspaceShowAttachButton={enableAttachments}
          placeholder={composerPlaceholder}
          onSubmit={onSubmit}
          onStopAiReply={onStop}
          attachmentsAboveSlot={composerAttachmentsSlot}
        />
      </div>

      {previewState ? (
        <CwAttachmentPreview
          visible
          items={previewState.items}
          initialIndex={previewState.initialIndex}
          onClose={() => setPreviewState(null)}
          onVisibleChange={(visible) => {
            if (!visible) setPreviewState(null)
          }}
        />
      ) : null}
    </div>
  )
}

export default CwWorkbenchAiPanel
