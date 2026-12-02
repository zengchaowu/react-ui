import { useCallback, useEffect, useRef, useState } from 'react'
import type { AiChatAttachment } from '@zengchaowu/shared/functions/ai/normalizeAiChatAttachments'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import type { HoldToRecordClip } from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import type { AiChatComposerDeps, KnowledgeCollection } from './types'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { useAiChatComposerVoice } from '../../hooks/useAiChatComposerVoice'
import { useAiChatAttachSheet } from '../../hooks/useAiChatAttachSheet'
import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import {
  buildAiChatAttachSheetConfig,
  modelAcceptAllowsImages,
  modelAcceptAllowsNonImages,
} from '../aiChat/attachSheetConfig'
import { openAiChatKnowledgePickerSheet } from '../aiChat/openAiChatKnowledgePickerSheet'
import { useAiChatComposerAttachments } from '../aiChat/useAiChatComposerAttachments'
import CwAiChatComposer from '../CwAiChatComposer/CwAiChatComposer'
import type { CwAiChatComposerHandle } from '../CwAiChatComposer/types'
import CwChatMessageComposer from '../CwChatMessageComposer/CwChatMessageComposer'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer/types'
import CwPendingComposerAttachments from '../CwPendingComposerAttachments/CwPendingComposerAttachments'
import type { CwPendingComposerAttachmentsHandle } from '../CwPendingComposerAttachments/types'
import BsAiChatComposerToolbar from '../BsAiChatComposerToolbar/BsAiChatComposerToolbar'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatComposerAreaProps {
  /** 宿主注入：壳选择器 / 权限 / 上传 / 语音录音实现 */
  deps: AiChatComposerDeps
  /** 公共资源根（由宿主按部署方式解析后传入） */
  publicAssetBaseUrl: string
  mentionAvatarFallbackSrc?: string
  sessionId?: string | null
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  knowledgeCollections?: KnowledgeCollection[]
  selectedCollectionIds?: string[]
  sending: boolean
  /** 语音已显示，转写上传还没结束 */
  voiceCommitting?: boolean
  /** 递增时聚焦输入框（新建会话等） */
  focusComposerNonce?: number
  /** 「编辑后继续」态：输入框上方提示条 */
  forkEditActive?: boolean
  /** 「编辑后继续」预填：nonce 变化时输入框写入 text */
  forkEditPrefill?: { nonce: number; text: string }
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
  /** 等价 Vue `@stop` */
  onStop?: () => void
  /** 等价 Vue `@update:selectedModelId` */
  onSelectedModelIdChange?: (value: string | null) => void
  /** 等价 Vue `@update:selectedCollectionIds` */
  onSelectedCollectionIdsChange?: (value: string[]) => void
  /** 等价 Vue `@update:temperature` */
  onTemperatureChange?: (value: number) => void
  /** 等价 Vue `@toggle-model-tool` */
  onToggleModelTool?: (key: string) => void
  /** 等价 Vue `@voice-call` */
  onVoiceCall?: () => void
  /** 等价 Vue `@fork-edit-cancel` */
  onForkEditCancel?: () => void
}

/** 输入区外壳：桌面 workspace 输入条 / 窄屏 IM 输入条 + 附件 / 语音 / 知识库编排 */
export default function BsAiChatComposerArea({
  deps,
  publicAssetBaseUrl,
  mentionAvatarFallbackSrc = BS_AI_CHAT_DEFAULT_AVATAR_SRC,
  sessionId,
  models,
  selectedModelId,
  knowledgeCollections = [],
  selectedCollectionIds = [],
  sending,
  voiceCommitting = false,
  focusComposerNonce,
  forkEditActive = false,
  forkEditPrefill,
  temperature = 0.7,
  showTemperature = false,
  modelTools = [],
  enabledTools = [],
  voiceCallAvailable = true,
  onSubmit,
  onVoiceRecorded,
  onStop,
  onSelectedModelIdChange,
  onSelectedCollectionIdsChange,
  onTemperatureChange,
  onToggleModelTool,
  onVoiceCall,
  onForkEditCancel,
}: BsAiChatComposerAreaProps) {
  const t = useAiChatMainText()
  const { isBelowMd } = useAppLayoutViewport()

  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const narrowPendingRef = useRef<CwPendingComposerAttachmentsHandle | null>(null)
  const narrowComposerRef = useRef<CwAiChatComposerHandle | null>(null)
  const desktopComposerRef = useRef<CwChatMessageComposerHandle | null>(null)

  const [draft, setDraft] = useState('')

  const focusActiveComposer = useCallback(() => {
    if (isBelowMd) {
      narrowComposerRef.current?.focus()
      return
    }
    desktopComposerRef.current?.getMessageInputRef()?.focus()
  }, [isBelowMd])

  const {
    uploadingAttachments,
    narrowPendingCount,
    enableAttachments,
    attachmentAccept,
    photoAttachmentAccept,
    cameraAttachmentAccept,
    onNarrowPendingChange,
    onAttachFilesSelected,
    onAttachAction,
    onDesktopDroppedFiles,
    onDesktopComposerSubmit,
    submitText,
    notifyUnsupportedAction,
  } = useAiChatComposerAttachments(
    {
      models,
      selectedModelId,
      sessionId: sessionId ?? null,
      isBelowMd,
      narrowPendingRef,
      desktopComposerRef,
      photoInputRef,
      cameraInputRef,
      fileInputRef,
      onFocusComposer: focusActiveComposer,
      onSubmit: (payload) => onSubmit?.(payload),
    },
    deps,
  )

  const {
    voiceBusy,
    onVoiceRecordStart,
    onVoiceModeChange,
    onVoiceRecordEnd,
  } = useAiChatComposerVoice<HoldToRecordClip>(
    {
      sending,
      voiceCommitting,
      onVoiceRecorded: (clip) => onVoiceRecorded?.(clip),
    },
    {
      ...deps.voice,
      showPermissionGuide: (kind: 'microphone') => deps.showPermissionGuide?.(kind),
    },
  )

  const { openAttachSheet } = useAiChatAttachSheet(
    {
      config: () =>
        buildAiChatAttachSheetConfig({
          showAttachments: enableAttachments,
          showFiles:
            enableAttachments && modelAcceptAllowsNonImages(attachmentAccept),
          showCamera: enableAttachments && modelAcceptAllowsImages(attachmentAccept),
          showKnowledge: knowledgeCollections.length > 0,
          showVoiceCall: voiceCallAvailable !== false,
          knowledgeSelectedCount: selectedCollectionIds.length,
        }),
      onSelect(action) {
        if (action === 'voice-call') {
          onVoiceCall?.()
          return
        }
        if (action === 'knowledge') {
          openAiChatKnowledgePickerSheet({
            collections: knowledgeCollections,
            selectedCollectionIds: [...selectedCollectionIds],
            onConfirm: (ids) => onSelectedCollectionIdsChange?.(ids),
          })
          return
        }
        if (action === 'camera' || action === 'photo' || action === 'local-file') {
          void onAttachAction(action)
          return
        }
        notifyUnsupportedAction(action)
      },
    },
    {
      preflightPermission: async (kind) => {
        await deps.checkCameraPermission?.().catch(() => null)
        void kind
      },
    },
  )

  useEffect(() => {
    if (focusComposerNonce == null || focusComposerNonce <= 0) return
    focusActiveComposer()
  }, [focusComposerNonce, focusActiveComposer])

  /** 预填纯文本 → 编辑器纯文本（React 输入区以 insertText 写入，避免 HTML 解析） */
  useEffect(() => {
    const nonce = forkEditPrefill?.nonce
    if (!nonce) return
    const text = forkEditPrefill?.text ?? ''
    if (isBelowMd) {
      setDraft(text)
      return
    }
    const input = desktopComposerRef.current?.getMessageInputRef()
    if (!input) return
    input.clear()
    input.insertText(text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forkEditPrefill?.nonce])

  const handleAiSubmit = useCallback(() => {
    void submitText(draft).then((ok) => {
      if (ok) setDraft('')
    })
  }, [submitText, draft])

  const handleAttachClick = useCallback(() => {
    openAttachSheet()
  }, [openAttachSheet])

  return (
    <footer
      className={[
        'box-border w-full max-w-[var(--ai-chat-main-column)] mx-auto flex-shrink-0 pt-[0.375rem] pb-[calc(0.75rem+var(--app-page-chrome-safe-bottom))] [html[data-virtual-keyboard-open]_&]:pb-3',
        isBelowMd ? 'px-4' : 'px-6',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <input
        ref={cameraInputRef}
        type="file"
        className="hidden"
        accept={cameraAttachmentAccept}
        capture="environment"
        onChange={onAttachFilesSelected}
      />
      <input
        ref={photoInputRef}
        type="file"
        className="hidden"
        accept={photoAttachmentAccept}
        multiple
        onChange={onAttachFilesSelected}
      />
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={attachmentAccept}
        multiple
        onChange={onAttachFilesSelected}
      />
      {forkEditActive ? (
        <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-color-secondarycontainer)] px-2.5 py-1.5 text-xs leading-5 text-[var(--text-color-secondary)]">
          <span className="min-w-0 truncate">
            {t('aiChatMain.composer.forkEditHint')}
          </span>
          <button
            type="button"
            className="shrink-0 cursor-pointer border-0 bg-transparent px-1 text-xs leading-5 text-[var(--text-color-primary)]"
            aria-label={t('aiChatMain.composer.cancelEditAria')}
            onClick={() => onForkEditCancel?.()}
          >
            {t('aiChatMain.common.cancel')}
          </button>
        </div>
      ) : null}
      {!isBelowMd ? (
        <CwChatMessageComposer
          ref={desktopComposerRef}
          layoutVariant="workspace"
          rootLayout="transparentShell"
          mentionAvatarFallbackSrc={mentionAvatarFallbackSrc}
          publicAssetBaseUrl={publicAssetBaseUrl}
          showToolbar={false}
          enableAttachments={enableAttachments}
          onDroppedFiles={enableAttachments ? onDesktopDroppedFiles : undefined}
          workspaceShowAttachButton={enableAttachments}
          attachmentAccept={attachmentAccept}
          stopReplyActive={sending || uploadingAttachments}
          outboundHoldActive={sending || uploadingAttachments || voiceBusy}
          placeholder={t('aiChatMain.composer.placeholder')}
          onSubmit={onDesktopComposerSubmit}
          onStopAiReply={() => onStop?.()}
          workspaceFooterLeftSlot={
            <BsAiChatComposerToolbar
              models={models}
              selectedModelId={selectedModelId}
              knowledgeCollections={knowledgeCollections}
              selectedCollectionIds={selectedCollectionIds}
              sending={sending}
              temperature={temperature}
              showTemperature={showTemperature}
              modelTools={modelTools}
              enabledTools={enabledTools}
              onSelectedModelIdChange={onSelectedModelIdChange}
              onSelectedCollectionIdsChange={onSelectedCollectionIdsChange}
              onTemperatureChange={onTemperatureChange}
              onToggleModelTool={onToggleModelTool}
            />
          }
        />
      ) : (
        <>
          <CwPendingComposerAttachments
            ref={narrowPendingRef}
            density="compact"
            disabled={sending || uploadingAttachments || voiceBusy}
            closeLabel={t('aiChatMain.composer.remove')}
            onChange={onNarrowPendingChange}
          />
          <CwAiChatComposer
            ref={narrowComposerRef}
            value={draft}
            onChange={setDraft}
            disabled={voiceBusy}
            sending={sending || uploadingAttachments}
            layout="narrow"
            showAttach
            pendingAttachmentCount={narrowPendingCount}
            onSubmit={handleAiSubmit}
            onStop={() => onStop?.()}
            onAttachClick={handleAttachClick}
            onVoiceModeChange={onVoiceModeChange}
            onVoiceRecordStart={onVoiceRecordStart}
            onVoiceRecordEnd={onVoiceRecordEnd}
          />
        </>
      )}
    </footer>
  )
}