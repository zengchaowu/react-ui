import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, RefObject } from 'react'
import { filterFilesByHtmlAccept, imageOnlyHtmlAccept } from '@zengchaowu/shared/functions/file/fileMatchesHtmlAccept'
import {
  modelSupportsAttachments,
  resolveModelAttachmentAccept,
} from '@zengchaowu/shared/functions/ai/aiLlmModelCapabilities'
import { materializeImRichHtmlToPlainText } from '@zengchaowu/shared/functions/im/imRichContentHtml'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import type { AiChatAttachment } from '@zengchaowu/shared/functions/ai/normalizeAiChatAttachments'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer/types'
import type { CwPendingComposerAttachmentsHandle } from '../CwPendingComposerAttachments/types'
import { showCwToast } from '../CwToast/showCwToast'
import { useCommonText as useCwText } from '../../i18n/domains/common'
import {
  getAiChatAttachActionLabels,
  modelAcceptAllowsImages,
  type AiChatAttachSheetAction,
} from './attachSheetConfig'
import type { AiChatComposerDeps } from './types'

export interface UseAiChatComposerAttachmentsOptions {
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  sessionId: string | null
  isBelowMd: boolean
  narrowPendingRef: RefObject<CwPendingComposerAttachmentsHandle | null>
  desktopComposerRef: RefObject<CwChatMessageComposerHandle | null>
  photoInputRef: RefObject<HTMLInputElement | null>
  cameraInputRef: RefObject<HTMLInputElement | null>
  fileInputRef: RefObject<HTMLInputElement | null>
  onFocusComposer: () => void
  onSubmit: (payload: { text: string; attachments?: AiChatAttachment[] }) => void
}

/**
 * 输入区附件域：模型能力决定的可上传类型、附件选择（壳原生选择器 / input）、
 * 待发附件清理与上传后提交。壳选择器、权限与上传实现由 deps 注入。
 */
export function useAiChatComposerAttachments(
  options: UseAiChatComposerAttachmentsOptions,
  deps: AiChatComposerDeps,
) {
  const t = useCwText()
  const [uploadingAttachments, setUploadingAttachments] = useState(false)
  const [narrowPendingCount, setNarrowPendingCount] = useState(0)

  const { models, selectedModelId, sessionId, isBelowMd } = options

  const selectedModelCapabilities = useMemo(
    () => models.find((m) => m.id === selectedModelId)?.capabilities ?? null,
    [models, selectedModelId],
  )

  /** 由 Admin 模型 capabilities.attachmentAccept 决定是否可上传 */
  const enableAttachments = useMemo(
    () => modelSupportsAttachments(selectedModelCapabilities),
    [selectedModelCapabilities],
  )

  const attachmentAccept = useMemo(
    () => resolveModelAttachmentAccept(selectedModelCapabilities) ?? '',
    [selectedModelCapabilities],
  )

  /** 「照片」入口：在模型 accept 内再收窄到图片类型 */
  const photoAttachmentAccept = useMemo(
    () => imageOnlyHtmlAccept(attachmentAccept),
    [attachmentAccept],
  )

  /** 拍摄只出图片；模型允许任意类型时仍用 image/* */
  const cameraAttachmentAccept = useMemo(
    () => (modelAcceptAllowsImages(attachmentAccept) ? 'image/*' : ''),
    [attachmentAccept],
  )

  /** 异步流程里读取最新能力 / 宿主回调，避免闭包取到旧值 */
  const latestRef = useRef({
    enableAttachments,
    attachmentAccept,
    isBelowMd,
    onFocusComposer: options.onFocusComposer,
    onSubmit: options.onSubmit,
    deps,
    options,
  })
  latestRef.current = {
    enableAttachments,
    attachmentAccept,
    isBelowMd,
    onFocusComposer: options.onFocusComposer,
    onSubmit: options.onSubmit,
    deps,
    options,
  }

  const clearNarrowPendingFiles = useCallback(() => {
    latestRef.current.options.narrowPendingRef.current?.clear()
  }, [])

  const addNarrowPendingFiles = useCallback((files: File[]) => {
    if (files.length === 0) return
    latestRef.current.options.narrowPendingRef.current?.addFiles(files)
  }, [])

  const ingestAttachmentFiles = useCallback(
    (files: File[]) => {
      const { enableAttachments: enable, attachmentAccept: accept, ...latest } =
        latestRef.current
      if (files.length === 0) return
      if (!enable) {
        showCwToast({ message: t('common.aiChatAttach.modelUnsupported'), type: 'text' })
        return
      }
      const { accepted, rejected } = filterFilesByHtmlAccept(files, accept)
      if (rejected.length > 0) {
        showCwToast({
          message:
            accepted.length === 0
              ? t('common.aiChatAttach.onlyAccepts', { accept })
              : t('common.aiChatAttach.skipped', { count: rejected.length }),
          type: 'text',
        })
      }
      if (accepted.length === 0) return
      if (latest.isBelowMd) {
        addNarrowPendingFiles(accepted)
        latest.onFocusComposer()
        return
      }
      latest.options.desktopComposerRef.current?.addFiles(accepted)
    },
    [addNarrowPendingFiles, t],
  )

  const onAttachFilesSelected = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.target
      const files = Array.from(input.files ?? [])
      input.value = ''
      ingestAttachmentFiles(files)
    },
    [ingestAttachmentFiles],
  )

  const onAttachAction = useCallback(
    async (action: 'camera' | 'photo' | 'local-file') => {
      const {
        attachmentAccept: accept,
        deps: latestDeps,
        options: latestOptions,
      } = latestRef.current
      // Cap：隐藏 <input type=file> → WebChromeClient.onShowFileChooser
      // 壳若提供原生选择器（uni 子 web-view 的 input 不可靠），走壳能力
      if (latestDeps.pickShellFiles) {
        try {
          const files = await latestDeps.pickShellFiles(
            action,
            action === 'local-file'
              ? accept
              : action === 'camera'
                ? cameraAttachmentAccept || 'image/*'
                : photoAttachmentAccept || 'image/*',
          )
          if (files.length > 0) ingestAttachmentFiles(files)
          return
        } catch (error) {
          showCwToast({
            message:
              error instanceof Error && error.message.trim()
                ? error.message
                : t('common.aiChatAttach.pickFailed'),
            type: 'text',
          })
          return
        }
      }
      if (action === 'camera') {
        // Capacitor 的 <input capture> 会先检查 CAMERA；没授权时文件选择回调拿空值，
        // 表现为「点了拍摄没反应」。这里在点击前兜底引导，避免静默失败。
        if (latestDeps.checkCameraPermission) {
          try {
            const state = await latestDeps.checkCameraPermission()
            if (state !== 'granted') {
              await latestDeps.showPermissionGuide?.('camera')
              return
            }
          } catch {
            // 查询失败就按原流程点开
          }
        }
        latestOptions.cameraInputRef.current?.click()
        return
      }
      if (action === 'photo') {
        latestOptions.photoInputRef.current?.click()
        return
      }
      latestOptions.fileInputRef.current?.click()
    },
    [cameraAttachmentAccept, ingestAttachmentFiles, photoAttachmentAccept, t],
  )

  const onNarrowPendingChange = useCallback((files: File[]) => {
    setNarrowPendingCount(files.length)
  }, [])

  const onDesktopDroppedFiles = useCallback(
    (files: File[]) => {
      ingestAttachmentFiles(files)
    },
    [ingestAttachmentFiles],
  )

  /** 切换会话：清空窄屏待发附件 */
  const prevSessionIdRef = useRef(sessionId)
  useEffect(() => {
    if (prevSessionIdRef.current === sessionId) return
    prevSessionIdRef.current = sessionId
    clearNarrowPendingFiles()
  }, [sessionId, clearNarrowPendingFiles])

  /** 换模型后按新 attachmentAccept 丢掉不兼容待发附件 */
  const prevSelectedModelIdRef = useRef(selectedModelId)
  useEffect(() => {
    if (prevSelectedModelIdRef.current === selectedModelId) return
    prevSelectedModelIdRef.current = selectedModelId

    const accept = attachmentAccept
    const enable = enableAttachments

    function prunePending(
      files: File[],
      clear: () => void,
      restore: (kept: File[]) => void,
    ) {
      if (files.length === 0) return
      if (!enable) {
        clear()
        showCwToast({
          message: t('common.aiChatAttach.clearedUnsupported'),
          type: 'text',
        })
        return
      }
      const { accepted, rejected } = filterFilesByHtmlAccept(files, accept)
      if (rejected.length === 0) return
      clear()
      if (accepted.length > 0) restore(accepted)
      showCwToast({
        message: t('common.aiChatAttach.removed', { count: rejected.length }),
        type: 'text',
      })
    }

    prunePending(
      [...(latestRef.current.options.narrowPendingRef.current?.pendingFiles ?? [])],
      clearNarrowPendingFiles,
      addNarrowPendingFiles,
    )
    const desktop = latestRef.current.options.desktopComposerRef.current
    if (desktop) {
      prunePending(
        desktop.getPendingFiles?.() ?? [],
        () => desktop.clearPendingFiles?.(),
        (kept) => desktop.addFiles?.(kept),
      )
    }
  }, [
    selectedModelId,
    attachmentAccept,
    enableAttachments,
    clearNarrowPendingFiles,
    addNarrowPendingFiles,
    t,
  ])

  const submitWithOptionalFiles = useCallback(
    async (textRaw: string, files: File[]): Promise<boolean> => {
      const {
        enableAttachments: enable,
        attachmentAccept: accept,
        deps: latestDeps,
        onSubmit,
      } = latestRef.current
      const text = textRaw.trim()
      const acceptForFilter = enable ? accept : ''
      const { accepted: allowedFiles, rejected } = enable
        ? filterFilesByHtmlAccept(files, acceptForFilter)
        : { accepted: [] as File[], rejected: files }
      if (rejected.length > 0 && allowedFiles.length === 0 && !text) {
        showCwToast({
          message: acceptForFilter
            ? t('common.aiChatAttach.onlyAccepts', { accept: acceptForFilter })
            : t('common.aiChatAttach.modelUnsupported'),
          type: 'text',
        })
        return false
      }
      if (rejected.length > 0) {
        showCwToast({
          message: t('common.aiChatAttach.skipped', { count: rejected.length }),
          type: 'text',
        })
      }
      if (!text && allowedFiles.length === 0) return false
      if (allowedFiles.length > 0 && !enable) {
        showCwToast({ message: t('common.aiChatAttach.modelUnsupported'), type: 'text' })
        return false
      }

      let attachments: AiChatAttachment[] | undefined
      if (allowedFiles.length > 0) {
        setUploadingAttachments(true)
        try {
          attachments = await latestDeps.uploadFiles(allowedFiles)
        } catch (err) {
          showCwToast({
            message: apiErrorMessageFrom(err) || t('common.aiChatAttach.uploadFailed'),
            type: 'text',
          })
          return false
        } finally {
          setUploadingAttachments(false)
        }
      }

      onSubmit({
        text,
        ...(attachments && attachments.length > 0 ? { attachments } : {}),
      })
      return true
    },
    [t],
  )

  /** 窄屏：输入框正文 + 待发附件一起提交 */
  const submitText = useCallback(
    async (text: string): Promise<boolean> => {
      const pending = [...(latestRef.current.options.narrowPendingRef.current?.pendingFiles ?? [])]
      const ok = await submitWithOptionalFiles(text, pending)
      if (ok) clearNarrowPendingFiles()
      return ok
    },
    [submitWithOptionalFiles, clearNarrowPendingFiles],
  )

  const onDesktopComposerSubmit = useCallback(
    async (payload: { html: string; files: File[] }) => {
      // emoji 在编辑器里是 <span data-emoji> 原子节点，直接读 textContent 会丢字形
      const text = materializeImRichHtmlToPlainText(payload.html)
      await submitWithOptionalFiles(text, payload.files)
    },
    [submitWithOptionalFiles],
  )

  /** attach sheet 中「即将支持」类动作的提示文案 */
  const notifyUnsupportedAction = useCallback(
    (action: AiChatAttachSheetAction) => {
      showCwToast({
        message: t('common.aiChatAttach.unsupportedComingSoon', {
          label: getAiChatAttachActionLabels(t)[action],
        }),
        type: 'text',
      })
    },
    [t],
  )

  return {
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
  }
}