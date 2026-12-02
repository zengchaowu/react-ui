import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import {
  buildChatComposerMobileMoreItems,
  buildChatComposerToolbarItems,
} from '@zengchaowu/shared/functions/chat/lib/buildChatComposerToolbarItems'
import { CHAT_COMPOSER_TOOLBAR_TEXTS } from '../../chatKit/constants/chatImComposerTexts'
import { resolveDroppedFilePathForChat } from '@zengchaowu/shared/functions/chat/lib/resolveDroppedFilePathForChat'
import { openChatAttachmentPreviewContextMenu } from '../../chatKit/lib/chatAttachmentPreviewMenu'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { CwChatMessageComposer } from '../CwChatMessageComposer'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer'
import { CwIcon } from '../CwIcon'
import type { AttachmentPreviewContextMenuEvent } from '../CwAttachmentPreview/types'
import type {
  CwChatMessageComposerAreaHandle,
  CwChatMessageComposerAreaProps,
} from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

const droppedFilePathResolver = resolveDroppedFilePathForChat as unknown as (
  file: File,
) => string

/**
 * 聊天输入区：把业务侧参数（工具栏项 / 移动端加号面板 / 根布局）装配到 `CwChatMessageComposer`。
 */
const CwChatMessageComposerArea = forwardRef<
  CwChatMessageComposerAreaHandle,
  CwChatMessageComposerAreaProps
>(function CwChatMessageComposerArea(
  {
    disabled,
    mentionItems,
    showToolbar,
    enableAttachments,
    attachmentMultiple,
    fixedTextareaRows,
    acceptTreePathDrop,
    treeDropAbsoluteRoot,
    activeAiStreamRunId,
    outboundHoldActive = false,
    placeholder,
    replyPreview,
    splitPaneComposer = false,
    composerVariant = 'default',
    composerPinTop = false,
    workspacePadding = 'default',
    stickerPacks,
    showVoiceCall = false,
    showRemoteAssist = false,
    aboveWorkspaceShellSlot,
    attachmentsAboveSlot,
    onSubmit,
    onToolbarTap,
    onToolbarFilesPicked,
    onStopAiReply,
    onCancelReply,
    onStickerPick,
    onExpressionPanelOpen,
  },
  ref,
) {
  const t = useCwText()
  const composerRef = useRef<CwChatMessageComposerHandle | null>(null)

  /** 分栏下格占满高度；workspace 透明壳 */
  const composerRootLayout = useMemo(() => {
    if (composerVariant === 'workspace') return 'transparentShell' as const
    if (splitPaneComposer) return 'fillPane' as const
    return 'default' as const
  }, [composerVariant, splitPaneComposer])

  const composerRootClass = useMemo(() => {
    if (composerVariant === 'workspace') {
      const px = workspacePadding === 'compact' ? 'px-[18px]' : 'px-5'
      if (composerPinTop) {
        return `w-full flex flex-shrink-0 flex-col ${px} pb-2 pt-3 bg-transparent`
      }
      return `mt-auto w-full flex flex-shrink-0 flex-col ${px} pb-3 pt-2 bg-transparent`
    }
    if (splitPaneComposer) {
      return imChatClass.chatComposer
    }
    return `mt-auto w-full flex flex-shrink-0 flex-col ${imChatClass.chatComposer}`
  }, [composerVariant, workspacePadding, composerPinTop, splitPaneComposer])

  /** 新会话置顶：编辑区默认更高，接近 Cursor 空会话 */
  const workspaceTextareaMinRows =
    composerVariant === 'workspace' && composerPinTop ? 4 : undefined

  const composerToolbarItems = useMemo(
    () =>
      composerVariant === 'workspace'
        ? []
        : buildChatComposerToolbarItems({
            showVoiceCall,
            showRemoteAssist,
          }),
    [composerVariant, showVoiceCall, showRemoteAssist],
  )

  const effectiveShowToolbar = Boolean(showToolbar) && composerVariant !== 'workspace'

  const mobileMorePanelItems = useMemo(
    () =>
      buildChatComposerMobileMoreItems({
        showVoiceCall,
        showRemoteAssist,
      }),
    [showVoiceCall, showRemoteAssist],
  )

  const composerPlaceholder = useMemo(() => {
    const custom = placeholder?.trim()
    if (custom) return custom
    return undefined
  }, [placeholder])

  function onAttachmentPreviewContextMenu(
    event: AttachmentPreviewContextMenuEvent,
  ) {
    openChatAttachmentPreviewContextMenu(event)
  }

  async function focusComposer() {
    composerRef.current?.getMessageInputRef()?.getEditor()?.commands.focus()
  }

  useImperativeHandle(
    ref,
    () => ({
      composerRef,
      focusComposer,
    }),
    [],
  )

  const toolbarAppendSlot =
    activeAiStreamRunId && composerVariant !== 'workspace' ? (
      <button
        type="button"
        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)] active:opacity-90"
        aria-label={t('commonChatShell.composer.stopReply')}
        onClick={() => onStopAiReply?.()}
      >
        <CwIcon name="common--status--stop-filled" prefix="icon" size={1.125} />
      </button>
    ) : undefined

  return (
    <CwChatMessageComposer
      ref={composerRef}
      disabled={disabled}
      mentionItems={mentionItems}
      mentionAvatarFallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
      showToolbar={effectiveShowToolbar}
      toolbarItems={composerToolbarItems}
      layoutVariant={composerVariant}
      stopReplyActive={Boolean(activeAiStreamRunId)}
      outboundHoldActive={Boolean(outboundHoldActive)}
      placeholder={composerPlaceholder}
      enableAttachments={enableAttachments}
      attachmentMultiple={attachmentMultiple}
      fixedTextareaRows={fixedTextareaRows}
      textareaMinRows={workspaceTextareaMinRows}
      acceptTreePathDrop={acceptTreePathDrop}
      treeDropAbsoluteRoot={treeDropAbsoluteRoot}
      rootLayout={composerRootLayout}
      rootClass={composerRootClass}
      replyPreview={replyPreview}
      stickerPacks={stickerPacks}
      chatToolbarTexts={CHAT_COMPOSER_TOOLBAR_TEXTS}
      mobileMorePanelItems={mobileMorePanelItems}
      droppedFilePathResolver={droppedFilePathResolver}
      onAttachmentPreviewContextMenu={onAttachmentPreviewContextMenu}
      aboveWorkspaceShellSlot={aboveWorkspaceShellSlot}
      attachmentsAboveSlot={attachmentsAboveSlot}
      toolbarAppendSlot={toolbarAppendSlot}
      onSubmit={(payload) => onSubmit?.(payload)}
      onCancelReply={() => onCancelReply?.()}
      onToolbarTap={(payload) => onToolbarTap?.(payload)}
      onToolbarFilesPicked={(toolKey, files) =>
        onToolbarFilesPicked?.(toolKey, files)
      }
      onStickerPick={(payload) => onStickerPick?.(payload)}
      onExpressionPanelOpen={() => onExpressionPanelOpen?.()}
      onStopAiReply={() => onStopAiReply?.()}
    />
  )
})

export default CwChatMessageComposerArea