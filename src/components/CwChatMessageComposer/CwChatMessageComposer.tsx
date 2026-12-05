import './cw-chat-message-composer.css'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
} from 'react'
import CwChatToolbar from '../CwChatToolbar/CwChatToolbar'
import CwMessageInput from '../CwMessageInput/CwMessageInput'
import { chatCardBubbleWrapperMaxWidthStyle } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleLayout'
import { defaultCwChatToolbarTexts } from '@zengchaowu/ui-shared/components/CwChatToolbar/texts'
import { defaultCwMessageInputTexts } from '@zengchaowu/ui-shared/components/CwMessageInput/texts'
import { useCommonChatShellText } from '../../i18n/domains/commonChatShell'
import type {
  CwMessageInputFileRef,
  CwMessageInputFileRefInput,
} from '@zengchaowu/ui-shared/components/CwMessageInput/types'
import type { CwChatToolbarItemConfig } from '../CwChatToolbar/types'
import type { CwChatToolbarActionPayload } from '@zengchaowu/ui-shared/components/CwChatToolbar/types'
import type { CwMessageInputExpose, CwMessageInputInlineImagePreviewPayload } from '../CwMessageInput/types'
import type {
  CwChatMessageComposerEmits,
  CwChatMessageComposerHandle,
  CwChatMessageComposerMobileShellHandle,
  CwChatMessageComposerProps,
} from './types'
import CwChatMessageComposerMobileShell from './CwChatMessageComposerMobileShell'
import CwChatMessageComposerWorkspaceFooter from './CwChatMessageComposerWorkspaceFooter'
import type {
  CwPendingAttachmentPreviewRequest,
  CwPendingComposerAttachmentsHandle,
} from '../CwPendingComposerAttachments/types'
import type { AttachmentPreviewContextMenuEvent } from '../CwAttachmentPreview/types'
import { composerBase, resolveComposerRootClass } from './styles'
import { defaultCwChatMessageComposerTexts } from '@zengchaowu/ui-shared/components/CwChatMessageComposer/texts'
import { useChatToolbarFilePick } from './functions/useChatToolbarFilePick'
import { resolveComposerToolbarItems } from './functions/resolveComposerToolbarItems'
import {
  openInlineImageAttachmentPreview,
  openPendingAttachmentPreview,
} from './functions/composerAttachmentPreview'
import {
  CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY,
  useComposerMobileShell,
} from './useComposerMobileShell'
import { useComposerTreeDrop } from './useComposerTreeDrop'
import { resolveComposerLayout } from './functions/resolveComposerLayout'
import ComposerPendingAttachmentsRow from './ComposerPendingAttachmentsRow'
import ComposerReplyPreview from './ComposerReplyPreview'
import ComposerMobileAccessoryDock from './ComposerMobileAccessoryDock'
import {
  CwPublicAssetBaseUrlContext,
  resolveDefaultPublicAssetBaseUrl,
} from '../../utils/publicAssetBaseUrl'

export interface CwChatMessageComposerComponentProps
  extends CwChatMessageComposerProps,
    CwChatMessageComposerEmits,
    Omit<
      HTMLAttributes<HTMLDivElement>,
      | 'children'
      | 'className'
      | 'onSubmit'
      | 'onChange'
      | 'onInput'
      | 'onDrop'
      | 'onDragOver'
      | 'onClick'
    > {
  className?: string
}

/**
 * 消息输入框 Composer。
 *
 * 只做编排：布局判定、待传附件与发送态、以及装配下列子模块。
 * - 移动端底栏状态机（辅助面板 / 键盘 inset / 语音互斥）→ `useComposerMobileShell`
 * - 拖入摄入（外部文件 + 树节点）→ `useComposerTreeDrop`
 * - 附件预览与工具栏项解析 → `functions/composerAttachmentPreview` / `functions/resolveComposerToolbarItems`
 * - 待传附件栏 / 引用预览 / 移动端面板容器 → 同目录子组件
 */
export const CwChatMessageComposer = forwardRef<
  CwChatMessageComposerHandle,
  CwChatMessageComposerComponentProps
>(function CwChatMessageComposer(props, ref) {
  const {
    disabled = false,
    mentionAvatarFallbackSrc,
    mentionItems,
    enableAttachments = false,
    fileDropMode = 'inline',
    onDroppedFiles,
    attachmentMultiple = true,
    attachmentAccept,
    fixedTextareaRows,
    textareaMinRows,
    textareaMaxRows,
    textareaFieldPadYRem,
    externalAttachmentUi,
    placeholder,
    maxLength,
    showToolbar = true,
    toolbarItems = [],
    rootLayout = 'default',
    rootClass = '',
    acceptTreePathDrop = false,
    treeDropAbsoluteRoot = null,
    replyPreview,
    texts: textsProp,
    chatToolbarTexts: chatToolbarTextsProp,
    messageInputTexts: messageInputTextsProp,
    droppedFilePathResolver,
    onAttachmentPreviewContextMenu,
    mobileCompactLayout = false,
    mobileCompactKeepToolbar,
    mobileMinRows,
    mobileMaxRows,
    mobileShellTexts: mobileShellTextsProp,
    mobileShowVoice,
    mobileShowEmoji,
    mobileShowMore,
    stickerPacks,
    voiceWaveformLevels,
    mobileMorePanelItems = [],
    mobileMorePanelExtraItems,
    layoutVariant = 'default',
    stopReplyActive = false,
    outboundHoldActive = false,
    workspaceShowAttachButton = true,
    publicAssetBaseUrl: publicAssetBaseUrlProp,
    mobileAccessoryPanel: mobileAccessoryPanelProp,
    toolbarAppendSlot,
    attachmentsAboveSlot,
    aboveWorkspaceShellSlot,
    workspaceFooterLeftSlot,
    className,
  } = props

  const composerReplyQuoteWrapperMaxWidthStyle = chatCardBubbleWrapperMaxWidthStyle()

  const publicAssetBaseUrl =
    publicAssetBaseUrlProp?.trim() || resolveDefaultPublicAssetBaseUrl()

  const shellStyles = composerBase

  const t = useCommonChatShellText()

  const texts = useMemo(
    () => ({
      ...defaultCwChatMessageComposerTexts,
      ...(textsProp ?? {}),
    }),
    [textsProp],
  )

  const chatToolbarTexts = useMemo(
    () => ({
      ...defaultCwChatToolbarTexts,
      ...(chatToolbarTextsProp ?? {}),
    }),
    [chatToolbarTextsProp],
  )

  const layout = resolveComposerLayout({
    layoutVariant,
    showToolbar,
    mobileCompactLayout,
    mobileCompactKeepToolbar,
    mobileMinRows,
    mobileMaxRows,
    fixedTextareaRows,
    textareaMinRows,
    textareaMaxRows,
    textareaFieldPadYRem,
    mobileShowVoice,
    mobileShowEmoji,
    mobileShowMore,
    placeholder,
  })

  const isWorkspaceLayout = layout.isWorkspaceLayout
  const isMobileShell = layout.isMobileShell

  const {
    showDesktopToolbar,
    mobileShellShowVoice,
    mobileShellShowEmoji,
    mobileShellShowMore,
    messageInputFieldLayout,
    messageInputFixedTextareaRows,
    messageInputTextareaMinRows,
    messageInputTextareaMaxRows,
    messageInputTextareaFieldPadYRem,
    messageInputPlaceholder,
    messageInputMentionPanelVariant,
  } = layout

  const messageInputRef = useRef<CwMessageInputExpose | null>(null)
  const mobileShellRef = useRef<CwChatMessageComposerMobileShellHandle | null>(
    null,
  )
  const pendingAttachmentsRef =
    useRef<CwPendingComposerAttachmentsHandle | null>(null)

  const [pendingCount, setPendingCount] = useState(0)
  const pendingCountRef = useRef(0)

  const [editorPlainText, setEditorPlainText] = useState('')

  const [workspaceCanSend, setWorkspaceCanSend] = useState(false)

  const messageInputTexts = useMemo(
    () => ({
      ...defaultCwMessageInputTexts,
      addAttachmentAriaLabel: t('commonChatShell.composer.addAttachment'),
      ...(messageInputTextsProp ?? {}),
    }),
    [messageInputTextsProp, t],
  )

  const injectPendingAttachmentToolbar =
    (showToolbar || isWorkspaceLayout) &&
    enableAttachments &&
    !externalAttachmentUi

  /** 「更多」面板里待传附件项的文案 */
  const mobilePendingAttachmentLabel =
    messageInputTexts.addAttachmentAriaLabel?.trim() ||
    t('commonChatShell.composer.attachment')

  /** 桌面顶栏待传附件项的文案 */
  const toolbarPendingAttachmentLabel =
    messageInputTexts.addAttachmentAriaLabel?.trim() ||
    t('commonChatShell.composer.addAttachment')

  function forwardToolbarTap(payload: CwChatToolbarActionPayload) {
    props.onToolbarTap?.(payload)
  }

  function addPendingFiles(files: File[] | FileList) {
    pendingAttachmentsRef.current?.addFiles(files)
  }

  function clearPendingFiles() {
    pendingAttachmentsRef.current?.clearPendingFiles()
  }

  const mobile = useComposerMobileShell({
    isMobileShell,
    disabled,
    stopReplyActive,
    panelProp: mobileAccessoryPanelProp,
    onPanelChange: (panel) => props.onMobileAccessoryPanelChange?.(panel),
    pendingAttachmentVisible: injectPendingAttachmentToolbar,
    pendingAttachmentLabel: mobilePendingAttachmentLabel,
    morePanelItems: mobileMorePanelItems,
    morePanelExtraItems: mobileMorePanelExtraItems,
    hasFilePickerTool: (toolKey) =>
      toolbarItems.some(
        (i) => i.key === toolKey && i.action?.type === 'open-file-picker',
      ),
    messageInputRef,
    mobileShellRef,
    onExpressionPanelOpen: () => props.onExpressionPanelOpen?.(),
    onVoiceModeChange: (active) => props.onVoiceModeChange?.(active),
    onToolbarTap: (key) => forwardToolbarTap({ kind: 'tap', key }),
    openAttachmentPicker: () => openAttachmentPicker(),
    openToolbarFilePicker: (toolKey) => openToolbarFilePicker(toolKey),
  })

  const toolbarItemsResolved = useMemo(
    (): CwChatToolbarItemConfig[] =>
      resolveComposerToolbarItems({
        toolbarItems,
        injectPendingAttachment: injectPendingAttachmentToolbar,
        pendingAttachmentKey: CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY,
        pendingAttachmentLabel: toolbarPendingAttachmentLabel,
        attachmentAccept,
      }),
    [
      toolbarItems,
      injectPendingAttachmentToolbar,
      toolbarPendingAttachmentLabel,
      attachmentAccept,
    ],
  )

  const {
    chatToolbarFileInputRef,
    onChatToolbarItemClick,
    onChatToolbarFileChange,
    openFilePickerForKey,
  } = useChatToolbarFilePick({
    onToolbarTap: forwardToolbarTap,
    defaultFilePickerMultiple: () => attachmentMultiple,
    onToolbarFilesPicked(toolKey, files) {
      if (toolKey === CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY) {
        addPendingFiles(files)
        return
      }
      props.onToolbarFilesPicked?.(toolKey, files)
    },
  })

  const drop = useComposerTreeDrop({
    enableAttachments,
    externalAttachmentUi: Boolean(externalAttachmentUi),
    acceptTreePathDrop,
    treeDropAbsoluteRoot,
    onDroppedFiles,
    fileDropMode,
    messageInputRef,
    addPendingFiles,
  })

  const submitSuspended = Boolean(stopReplyActive || outboundHoldActive)

  function onPendingAttachmentsChange(files: File[]) {
    pendingCountRef.current = files.length
    setPendingCount(files.length)
    syncWorkspaceCanSend()
  }

  function onMessageSubmit(payload: { html: string; files: File[] }) {
    if (submitSuspended) return
    const html = payload.html.trim()
    const pending = pendingAttachmentsRef.current?.pendingFiles
    const merged = pending ? [...pending] : []
    if (!html && merged.length === 0) return
    const refs = messageInputRef.current?.getFileRefs?.() ?? []
    props.onSubmit?.({ html: payload.html, files: merged, refs })
    clearPendingFiles()
    pendingCountRef.current = 0
    setPendingCount(0)
    syncWorkspaceCanSend()
    if (isMobileShell) mobile.closeMobileAccessoryPanel()
  }

  function onEmojiPick(emoji: string) {
    mobileShellRef.current?.exitVoiceMode()
    messageInputRef.current?.insertText(emoji)
  }

  function onStickerPick(
    payload: import('../CwChatToolbar/types').CwChatStickerPickPayload,
  ) {
    mobile.closeMobileAccessoryPanel()
    props.onStickerPick?.(payload)
  }

  function openAttachmentPicker() {
    if (!injectPendingAttachmentToolbar) return
    openFilePickerForKey(
      CW_CHAT_COMPOSER_PENDING_ATTACHMENT_TOOLBAR_KEY,
      attachmentAccept ?? '*/*',
    )
  }

  function openToolbarFilePicker(toolKey: string) {
    const item = toolbarItemsResolved.find((i) => i.key === toolKey)
    if (!item) {
      forwardToolbarTap({ kind: 'tap', key: toolKey })
      return
    }
    const action = item.action ?? { type: 'emit' }
    if (action.type === 'open-file-picker') {
      openFilePickerForKey(toolKey, action.accept, action.multiple)
      return
    }
    forwardToolbarTap({ kind: 'tap', key: toolKey })
  }

  function syncWorkspaceCanSend() {
    if (!isWorkspaceLayout) return
    const canInput = messageInputRef.current?.canSubmit() ?? false
    setWorkspaceCanSend(canInput || pendingCountRef.current > 0)
  }

  function onWorkspaceMessageInput() {
    syncWorkspaceCanSend()
  }

  useEffect(() => {
    syncWorkspaceCanSend()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitSuspended])

  function onWorkspaceSendClick() {
    if (disabled || submitSuspended) return
    messageInputRef.current?.submit()
  }

  function onWorkspaceAttachClick() {
    if (injectPendingAttachmentToolbar) {
      openAttachmentPicker()
      return
    }
    openToolbarFilePicker('image')
  }

  function onWorkspaceStopClick() {
    props.onStopAiReply?.()
  }

  function onEditorInput() {
    setEditorPlainText(messageInputRef.current?.getPlainText?.() ?? '')
  }

  function onWorkspaceEditorInput() {
    onEditorInput()
    onWorkspaceMessageInput()
  }

  function openPendingPreview(request: CwPendingAttachmentPreviewRequest) {
    openPendingAttachmentPreview(request, publicAssetBaseUrl)
  }

  useImperativeHandle(
    ref,
    (): CwChatMessageComposerHandle => ({
      insertText: (t: string) => messageInputRef.current?.insertText(t),
      addFiles: addPendingFiles,
      clearPendingFiles,
      getPendingFiles: () => [
        ...(pendingAttachmentsRef.current?.pendingFiles ?? []),
      ],
      ingestDroppedFiles: (files: File[]) =>
        messageInputRef.current?.ingestDroppedFiles(files),
      insertFileRef: (ref: CwMessageInputFileRefInput) =>
        messageInputRef.current?.insertFileRef(ref),
      getFileRefs: (): CwMessageInputFileRef[] =>
        messageInputRef.current?.getFileRefs?.() ?? [],
      openAttachmentPicker,
      openToolbarFilePicker,
      getMessageInputRef: () => messageInputRef.current,
      closeMobileAccessoryPanel: mobile.closeMobileAccessoryPanel,
      exitMobileVoiceMode: () => mobileShellRef.current?.exitVoiceMode(),
      get mobileAccessoryPanel() {
        return mobile.mobileAccessoryPanelRef.current
      },
    }),
    [],
  )

  const messageInputCommonProps = {
    disabled,
    suspendSubmit: submitSuspended,
    mentionItems,
    mentionAvatarFallbackSrc,
    mentionPanelVariant: messageInputMentionPanelVariant,
    allowComposerAttachmentPipeline: injectPendingAttachmentToolbar,
    fileDropMode,
    onDroppedFiles: drop.composerDroppedFiles,
    droppedFilePathResolver,
    onAttachmentPreviewContextMenu,
    pendingAttachmentCount: pendingCount,
    placeholder: messageInputPlaceholder,
    maxLength,
    fieldLayout: messageInputFieldLayout,
    texts: messageInputTexts,
    onSubmit: onMessageSubmit,
    onInlineImagePreview: (payload: CwMessageInputInlineImagePreviewPayload) =>
      openInlineImageAttachmentPreview(payload, publicAssetBaseUrl),
  } as const

  const rootClassMerged = [
    resolveComposerRootClass(rootLayout),
    rootClass,
    className,
  ]
    .filter(Boolean)
    .join(' ')
    .trim()

  const pendingAttachmentsRow = injectPendingAttachmentToolbar ? (
    <ComposerPendingAttachmentsRow
      attachmentsRef={pendingAttachmentsRef}
      disabled={disabled}
      closeLabel={messageInputTexts.fileRefDeleteTitle}
      onAttachmentPreviewContextMenu={onAttachmentPreviewContextMenu}
      onPreviewOpen={openPendingPreview}
      onChange={onPendingAttachmentsChange}
    />
  ) : null

  const replyPreviewRow = replyPreview ? (
    <ComposerReplyPreview
      preview={replyPreview}
      wrapClassName={shellStyles.replyPreviewWrap}
      style={composerReplyQuoteWrapperMaxWidthStyle}
      onDismiss={() => props.onCancelReply?.()}
    />
  ) : null

  return (
    <CwPublicAssetBaseUrlContext.Provider value={publicAssetBaseUrl}>
      <div
        className={rootClassMerged}
        role="region"
        aria-label={texts.regionLabel?.trim() || undefined}
        onDragOver={drop.onComposerDragOver}
        onDrop={drop.onComposerDrop}
      >
        {showDesktopToolbar ? (
          <CwChatToolbar
            disabled={disabled}
            items={toolbarItemsResolved}
            texts={chatToolbarTexts}
            onItemClick={onChatToolbarItemClick}
            stickerPacks={stickerPacks}
            onEmojiPick={onEmojiPick}
            onStickerPick={onStickerPick}
            onExpressionPanelOpen={() => props.onExpressionPanelOpen?.()}
            appendSlot={toolbarAppendSlot}
          />
        ) : null}
        {showDesktopToolbar || isMobileShell || isWorkspaceLayout ? (
          <input
            ref={chatToolbarFileInputRef}
            type="file"
            multiple={attachmentMultiple}
            className={shellStyles.toolbarFileInput}
            tabIndex={-1}
            aria-hidden="true"
            onChange={onChatToolbarFileChange}
          />
        ) : null}
        {isWorkspaceLayout ? (
          <>
            {aboveWorkspaceShellSlot}
            <div className={shellStyles.workspaceShell}>
              {replyPreviewRow}
              {attachmentsAboveSlot}
              {pendingAttachmentsRow}
              <CwMessageInput
                {...messageInputCommonProps}
                ref={messageInputRef}
                fixedTextareaRows={messageInputFixedTextareaRows}
                textareaMinRows={messageInputTextareaMinRows}
                textareaMaxRows={messageInputTextareaMaxRows}
                textareaFieldPadYRem={messageInputTextareaFieldPadYRem}
                onInput={onWorkspaceEditorInput}
              />
              <CwChatMessageComposerWorkspaceFooter
                disabled={disabled}
                canSend={workspaceCanSend}
                showStop={Boolean(outboundHoldActive)}
                showAttachButton={workspaceShowAttachButton}
                leftSlot={workspaceFooterLeftSlot}
                onAttach={onWorkspaceAttachClick}
                onSend={onWorkspaceSendClick}
                onStop={onWorkspaceStopClick}
              />
            </div>
          </>
        ) : (
          <>
            {pendingAttachmentsRow}
            {replyPreviewRow}
            {isMobileShell ? (
              <>
                <CwChatMessageComposerMobileShell
                  ref={mobileShellRef}
                  disabled={disabled}
                  minRows={mobileMinRows ?? 1}
                  maxRows={mobileMaxRows ?? 4}
                  messageInputRef={messageInputRef}
                  showVoice={mobileShellShowVoice}
                  showEmoji={mobileShellShowEmoji}
                  showMore={mobileShellShowMore}
                  stopReplyActive={Boolean(stopReplyActive)}
                  outboundHoldActive={Boolean(outboundHoldActive)}
                  emojiActive={mobile.mobileEmojiActive}
                  moreActive={mobile.mobileMoreActive}
                  insetSafeAreaBottom={mobile.mobileAccessoryPanel === 'none'}
                  texts={mobileShellTextsProp ?? {}}
                  voiceWaveformLevels={voiceWaveformLevels}
                  editorPlainText={editorPlainText}
                  pendingAttachmentCount={pendingCount}
                  onVoiceToggle={() => props.onVoiceToggle?.()}
                  onVoiceModeChange={mobile.onMobileVoiceModeChange}
                  onVoiceRecordStart={() => props.onVoiceRecordStart?.()}
                  onVoiceRecordEnd={(payload) => props.onVoiceRecordEnd?.(payload)}
                  onEmojiToggle={mobile.toggleMobileEmojiPanel}
                  onMoreToggle={mobile.toggleMobileMorePanel}
                  onSend={mobile.onMobileSendClick}
                  onStopAiReply={onWorkspaceStopClick}
                >
                  <CwMessageInput
                    {...messageInputCommonProps}
                    ref={messageInputRef}
                    suppressVirtualKeyboard={mobile.mobileEmojiActive}
                    onInput={onEditorInput}
                    onEditorFocus={mobile.onMobileEditorFocus}
                    onEditorBlur={mobile.onMobileEditorBlur}
                    onEditorPointerDown={mobile.onMobileEditorPointerDown}
                  />
                </CwChatMessageComposerMobileShell>
                <ComposerMobileAccessoryDock
                  panel={mobile.mobileAccessoryPanel}
                  dockClassName={shellStyles.mobileAccessoryDock}
                  dockInnerClassName={shellStyles.mobileAccessoryDockInner}
                  stickerPacks={stickerPacks}
                  texts={chatToolbarTexts}
                  moreItems={mobile.mobileMorePanelItemsResolved}
                  onEmojiPick={onEmojiPick}
                  onStickerPick={onStickerPick}
                  onMoreSelect={mobile.onMobileMorePanelSelect}
                />
              </>
            ) : (
              <CwMessageInput
                {...messageInputCommonProps}
                ref={messageInputRef}
                fixedTextareaRows={messageInputFixedTextareaRows}
                textareaMinRows={messageInputTextareaMinRows}
                textareaMaxRows={messageInputTextareaMaxRows}
                textareaFieldPadYRem={messageInputTextareaFieldPadYRem}
                onInput={onEditorInput}
              />
            )}
          </>
        )}
      </div>
    </CwPublicAssetBaseUrlContext.Provider>
  )
})

export default CwChatMessageComposer