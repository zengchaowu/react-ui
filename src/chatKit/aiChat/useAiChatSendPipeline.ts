import { useEffect, useRef, useState } from 'react'
import { showCwToast } from '../../components/CwToast/showCwToast'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import {
  transcribeAiChatSpeech,
  type AiChatMessage,
} from '@zengchaowu/shared/functions/chat/api/aiChat'
import type { createAiChatApi } from '@zengchaowu/shared/functions/chat/api/aiChat'
import { isAbortError } from '@zengchaowu/shared/functions/sse/namedSseStream'
import type { AiChatAttachment } from '@zengchaowu/shared/functions/ai/normalizeAiChatAttachments'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import { normalizeAiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import {
  AI_INSUFFICIENT_POINTS_HINT,
  isAiInsufficientPointsError,
} from '@zengchaowu/shared/functions/ai/aiInsufficientPoints'
import type { HoldToRecordClip } from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import { finalizeAiChatStoppedStream } from '@zengchaowu/shared/functions/ai/aiChatStoppedMessageReconcile'
import type { AiChatStreamBridge } from './useAiChatStreamBridge'
import type { AiChatSessionController } from './useAiChatSessionController'
import type { AiChatVoicePreview } from '../hooks/aiChat/useAiChatVoicePreview'
import {
  createAiChatSendStreamHandlers,
  type AiChatLocalUserMessagePatch,
} from './aiChatSendStreamHandlers'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'

type AiChatApi = ReturnType<typeof createAiChatApi>

export interface UseAiChatSendPipelineOptions {
  api: AiChatApi
  getMessages: () => AiChatMessage[]
  setMessages: (updater: (prev: AiChatMessage[]) => AiChatMessage[]) => void
  getDraft: () => string
  setDraft: (text: string) => void
  getSelectedCollectionIds: () => string[]
  getSelectedModelId: () => string | null
  getShowTemperature: () => boolean
  getTemperature: () => number
  getEnabledTools: () => string[]
  session: AiChatSessionController
  stream: AiChatStreamBridge
  voice: AiChatVoicePreview
  ensureLoggedIn: () => Promise<boolean>
  loadMessages: (sessionId: string) => Promise<void>
  refreshPointsBalance: () => void | Promise<unknown>
  openPointsRecharge: () => void | Promise<unknown>
  uploadVoiceFile: (
    blob: Blob,
    opts: { durationMs: number },
  ) => Promise<AiChatVoice | null | undefined>
}

/** 发送链路：流式请求、停止/重试/分叉、语音转写后发送（对应 Vue `createUseAiChatSendPipeline`） */
export function createUseAiChatSendPipeline() {
  return function useAiChatSendPipeline(
    options: UseAiChatSendPipelineOptions,
  ): AiChatSendPipeline {
    const t = useCommonChatKitText()
    const optionsRef = useRef(options)
    optionsRef.current = options

    /** 「从这里继续」编辑态：命中的用户消息内容预填进输入框，发送时截断重发 */
    const [pendingForkEdit, setPendingForkEdit] = useState<{
      messageId: string
      messageIndex: number
    } | null>(null)
    const pendingForkEditRef = useRef(pendingForkEdit)
    pendingForkEditRef.current = pendingForkEdit

    const activeSessionId = options.session.activeSessionId
    useEffect(() => {
      setPendingForkEdit(null)
    }, [activeSessionId])

    function finalizeStoppedStream(sessionId: string, userContent: string) {
      const { session } = optionsRef.current
      finalizeAiChatStoppedStream({
        deps: {
          listRecentMessages: async (sid, limit) => {
            const page = await optionsRef.current.api.listMessages(sid, {
              limit,
            })
            return Array.isArray(page.items) ? page.items : []
          },
          schedule: (cb, ms) => setTimeout(cb, ms),
        },
        state: {
          messages: {
            get value() {
              return optionsRef.current.getMessages()
            },
            set value(next: AiChatMessage[]) {
              optionsRef.current.setMessages(() => next)
            },
          },
          streamingAssistant: {
            get value() {
              return optionsRef.current.stream.streamingAssistant
            },
            set value(next: string) {
              optionsRef.current.stream.setStreamingAssistant(next)
            },
          },
          activeSessionId: {
            get value() {
              return optionsRef.current.session.activeSessionId
            },
            set value(_next: string | null) {
              /* 只读：停止流程不会切换会话 */
            },
          },
          bumpSessionAfterMessage: (sid, content) =>
            session.bumpSessionAfterMessage(sid, content),
        },
        selectedModelId: {
          get value() {
            return optionsRef.current.getSelectedModelId()
          },
          set value(_next: string | null) {
            /* 只读：停止流程不切换模型 */
          },
        },
        sessionId,
        userContent,
      })
    }

    /** 松手后立刻出语音条；转写完成再把文字补上并请求模型。 */
    async function sendRecordedVoice(clip: HoldToRecordClip) {
      const o = optionsRef.current
      if (o.stream.sending || o.voice.voiceCommitting) return
      const id = `local-${Date.now()}`
      // shared 的 HoldToRecordClip 使用自有 Blob 类型，运行时同一对象
      const blob = clip.blob as unknown as Blob
      const localUrl = URL.createObjectURL(blob)
      o.voice.appendVoicePreview({ id, localUrl, durationMs: clip.durationMs })
      o.voice.setVoiceCommitting(true)
      try {
        const [stt, uploadedVoice] = await Promise.all([
          transcribeAiChatSpeech(blob),
          o.uploadVoiceFile(blob, { durationMs: clip.durationMs }),
        ])
        const text = stt.text.trim()
        if (!text) {
          o.voice.discardVoicePreview(id)
          showCwToast({
            message: t('commonChatKit.send.voiceEmpty'),
            type: 'text',
          })
          return
        }
        await sendMessage(text, undefined, {
          voice: uploadedVoice,
          pendingVoiceId: id,
        })
      } catch (error) {
        if (optionsRef.current.getMessages().some((m) => m.id === id)) {
          o.voice.discardVoicePreview(id)
        }
        showCwToast({
          message:
            error instanceof Error
              ? error.message
              : t('commonChatKit.send.voiceRecognizeFailed'),
          type: 'text',
        })
      } finally {
        o.voice.setVoiceCommitting(false)
      }
    }

    async function sendMessage(
      overrideText?: string,
      attachments?: AiChatAttachment[],
      opts?: {
        messageId?: string
        messageIndex?: number
        voice?: AiChatVoice | null
        /** 已在列表里的本地语音条，转写完成后改这一条，不再追加 */
        pendingVoiceId?: string
      },
    ) {
      const o = optionsRef.current
      // 输入框提交时若处于「编辑后继续」：消费待 fork 状态，改走截断重发
      if (!opts?.messageId && !opts?.pendingVoiceId && pendingForkEditRef.current) {
        opts = { ...opts, ...pendingForkEditRef.current }
        pendingForkEditRef.current = null
        setPendingForkEdit(null)
      }
      const text = (overrideText ?? o.getDraft()).trim()
      const imgs = attachments?.length ? attachments : []
      const voicePayload = opts?.voice ? normalizeAiChatVoice(opts.voice) : null
      const pendingVoiceId = opts?.pendingVoiceId?.trim() ?? ''
      const dropPending = () => {
        if (pendingVoiceId) o.voice.discardVoicePreview(pendingVoiceId)
      }
      if (
        pendingVoiceId &&
        !o.getMessages().some((m) => m.id === pendingVoiceId)
      ) {
        return
      }
      if (pendingVoiceId && !voicePayload) {
        dropPending()
        showCwToast({
          message: t('commonChatKit.send.voiceUploadFailed'),
          type: 'text',
        })
        return
      }
      if (o.stream.sending) {
        if (pendingVoiceId && text && voicePayload) {
          o.voice.settlePendingVoice(pendingVoiceId, text, voicePayload, {
            send_status: 'failed',
            send_error: t('commonChatKit.send.waitReplyFinished'),
          })
        } else {
          dropPending()
        }
        return
      }
      if ((!text && imgs.length === 0) || (voicePayload && !text)) {
        dropPending()
        return
      }
      if (!(await o.ensureLoggedIn())) {
        dropPending()
        return
      }
      const selectedModelId = o.getSelectedModelId()
      if (!selectedModelId) {
        showCwToast({
          message: t('commonChatKit.send.selectModel'),
          type: 'text',
        })
        if (pendingVoiceId && text && voicePayload) {
          o.voice.settlePendingVoice(pendingVoiceId, text, voicePayload, {
            send_status: 'failed',
            send_error: t('commonChatKit.send.selectModel'),
          })
        } else {
          dropPending()
        }
        return
      }

      const replaying = Boolean(opts?.messageId)
      let replayRestore: AiChatMessage[] | null = null
      if (replaying && opts?.messageId != null && opts.messageIndex != null) {
        const messageIndex = opts.messageIndex
        replayRestore = o.getMessages()
        const forkTargetId = opts.messageId
        // 编辑后重发：截断的同时把目标消息内容更新为编辑后文本
        o.setMessages(() =>
          (replayRestore as AiChatMessage[])
            .slice(0, messageIndex + 1)
            .map((m) => (m.id === forkTargetId ? { ...m, content: text } : m)),
        )
      }

      const { session, stream } = o
      const isFirstMessageInDraft = !replaying && session.isDraftSession
      let sessionId =
        !isFirstMessageInDraft && session.activeSessionId
          ? session.activeSessionId
          : null

      if (isFirstMessageInDraft) {
        session.setDraftSession(false)
      }

      const { streamId: myStreamId, signal } = stream.beginStream()
      o.voice.setVoiceCommitting(false)
      const userMsgId = opts?.messageId ?? (pendingVoiceId || `local-${Date.now()}`)
      if (pendingVoiceId && voicePayload) {
        o.voice.settlePendingVoice(pendingVoiceId, text, voicePayload)
        o.setDraft('')
      } else if (!replaying) {
        const userMsg: AiChatMessage = {
          id: userMsgId,
          session_id: sessionId ?? '',
          role: 'user',
          content: text,
          model_id: o.getSelectedModelId(),
          created_at: new Date().toISOString(),
          ...(imgs.length > 0 ? { attachments: imgs } : {}),
          ...(voicePayload ? { voice: voicePayload } : {}),
        }
        o.setMessages((prev) => [...prev, userMsg])
        o.setDraft('')
      }
      stream.registerPendingStream(
        myStreamId,
        sessionId,
        [...o.getMessages()],
        o.getSelectedModelId(),
        text || (imgs.length > 0 ? t('commonChatKit.send.imageOnly') : ''),
      )

      // 温度：仅当模型 capabilities 允许且前端有调节 UI 时才传，后端仍会按 min/max 钳制；
      // 切勿在无 UI 时硬传本地 0.7（会击穿 Kimi 等仅允许 temperature=1 的模型）。
      const collectionIds = o.getSelectedCollectionIds()
      const enabledTools = o.getEnabledTools()
      const streamBody = {
        content: text,
        modelId: o.getSelectedModelId() ?? undefined,
        ...(imgs.length > 0 ? { attachments: imgs } : {}),
        ...(voicePayload ? { voice: voicePayload } : {}),
        ...(collectionIds.length > 0 ? { collectionIds: [...collectionIds] } : {}),
        ...(o.getShowTemperature() ? { temperature: o.getTemperature() } : {}),
        ...(enabledTools.length > 0 ? { enabledTools: [...enabledTools] } : {}),
      }

      let streamOpened = false
      let localUserMessageId = userMsgId
      function patchLocalUserMessage(patch: AiChatLocalUserMessagePatch) {
        const rewrite = (rows: AiChatMessage[]) =>
          rows.map((m) => (m.id === localUserMessageId ? { ...m, ...patch } : m))
        const pending = stream.getPending(myStreamId)
        if (pending) pending.messages = rewrite(pending.messages)
        if (stream.isViewBound(myStreamId)) {
          o.setMessages((prev) => rewrite(prev))
        }
        if (patch.id) localUserMessageId = patch.id
      }

      const streamHandlers = createAiChatSendStreamHandlers({
        myStreamId,
        text,
        stream,
        session,
        getMessages: () => optionsRef.current.getMessages(),
        setMessages: optionsRef.current.setMessages,
        getSelectedModelId: () => optionsRef.current.getSelectedModelId(),
        loadMessages: (sid) => optionsRef.current.loadMessages(sid),
        getSessionId: () => sessionId,
        setSessionId: (id) => {
          sessionId = id
        },
        markStreamOpened: () => {
          streamOpened = true
        },
        patchLocalUserMessage,
        refreshPointsBalance: () =>
          optionsRef.current.refreshPointsBalance(),
        openPointsRecharge: () => optionsRef.current.openPointsRecharge(),
      })

      try {
        if (replaying && opts?.messageId) {
          await o.api.streamFork(
            sessionId!,
            {
              messageId: opts.messageId,
              content: text,
              modelId: streamBody.modelId,
              ...(streamBody.collectionIds
                ? { collectionIds: streamBody.collectionIds }
                : {}),
              ...(streamBody.temperature != null
                ? { temperature: streamBody.temperature }
                : {}),
              ...(streamBody.enabledTools
                ? { enabledTools: streamBody.enabledTools }
                : {}),
            },
            streamHandlers,
            signal,
          )
        } else if (isFirstMessageInDraft) {
          await o.api.streamFirstMessage(streamBody, streamHandlers, signal)
        } else {
          await o.api.streamMessage(sessionId!, streamBody, streamHandlers, signal)
        }
      } catch (e) {
        const sid = sessionId ?? session.activeSessionId
        if (
          replayRestore &&
          !streamOpened &&
          !(isAbortError(e) || signal.aborted) &&
          stream.isViewBound(myStreamId)
        ) {
          const restore = replayRestore as AiChatMessage[]
          o.setMessages(() => restore)
        }
        if (
          (isAbortError(e) || signal.aborted) &&
          sid &&
          stream.isViewBound(myStreamId)
        ) {
          finalizeStoppedStream(sid, text)
          stream.finishPendingStream(myStreamId)
        } else if (!isAbortError(e) && !signal.aborted) {
          const wasViewBound = stream.isViewBound(myStreamId)
          const message = apiErrorMessageFrom(e) || t('commonChatKit.send.failed')
          const reason = isAiInsufficientPointsError(e)
            ? AI_INSUFFICIENT_POINTS_HINT
            : message
          if (wasViewBound && !replaying) {
            patchLocalUserMessage({
              send_status: 'failed',
              send_error: reason,
            })
          }
          stream.finishPendingStream(myStreamId)
          if (wasViewBound) {
            stream.clearViewStreamUi()
            if (isAiInsufficientPointsError(e)) {
              void optionsRef.current.refreshPointsBalance()
              void optionsRef.current.openPointsRecharge()
            }
          }
        }
      } finally {
        stream.endStream(myStreamId)
      }
    }

    function retryFailedMessage(messageId: string) {
      const id = messageId.trim()
      if (!id || optionsRef.current.stream.sending) return
      const row = optionsRef.current.getMessages().find((m) => m.id === id) as
        | (AiChatMessage & { send_status?: 'failed' })
        | undefined
      if (!row || row.send_status !== 'failed') return
      const attachments = Array.isArray(row.attachments)
        ? row.attachments
        : undefined
      const failedVoice = normalizeAiChatVoice(row.voice)
      optionsRef.current.setMessages((prev) => prev.filter((m) => m.id !== id))
      void sendMessage(
        row.content ?? '',
        attachments,
        failedVoice ? { voice: failedVoice } : {},
      )
    }

    /**
     * 点「从这里继续」：进入编辑态并把原内容交给页面预填输入框；
     * 返回 null 表示当前不可 fork（发送中 / 非用户消息等）。
     */
    function beginForkEdit(messageId: string): string | null {
      const o = optionsRef.current
      const id = messageId.trim()
      if (!o.session.activeSessionId || !id || o.stream.sending) return null
      const index = o.getMessages().findIndex((m) => m.id === id)
      if (index < 0) return null
      const target = o.getMessages()[index]
      if (target?.role !== 'user') return null
      const next = { messageId: id, messageIndex: index }
      pendingForkEditRef.current = next
      setPendingForkEdit(next)
      return target.content ?? ''
    }

    function cancelForkEdit() {
      pendingForkEditRef.current = null
      setPendingForkEdit(null)
    }

    function stopGenerating() {
      optionsRef.current.stream.abortInPlaceStream()
    }

    return {
      sendMessage,
      sendRecordedVoice,
      retryFailedMessage,
      pendingForkEdit,
      beginForkEdit,
      cancelForkEdit,
      stopGenerating,
    }
  }
}

export interface AiChatSendPipeline {
  sendMessage: (
    overrideText?: string,
    attachments?: AiChatAttachment[],
    opts?: {
      messageId?: string
      messageIndex?: number
      voice?: AiChatVoice | null
      pendingVoiceId?: string
    },
  ) => Promise<void>
  sendRecordedVoice: (clip: HoldToRecordClip) => Promise<void>
  retryFailedMessage: (messageId: string) => void
  pendingForkEdit: { messageId: string; messageIndex: number } | null
  beginForkEdit: (messageId: string) => string | null
  cancelForkEdit: () => void
  stopGenerating: () => void
}