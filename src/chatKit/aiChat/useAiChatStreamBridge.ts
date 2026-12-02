import { useEffect, useRef, useState } from 'react'
import type { AiChatMessage } from '@zengchaowu/shared/functions/chat/api/aiChat'

export interface AiChatPendingSessionStream {
  streamId: number
  sessionId: string | null
  assistantText: string
  messages: AiChatMessage[]
  modelId: string | null
  userContent: string
}

/**
 * 流式回复的「后台状态 × 视图绑定」桥（React 版）：
 * SSE 在后台继续落库，视图只绑定其中一个流；切换会话后可再绑回。
 *
 * Vue 侧 `sending` / `streamingAssistant` 是 `ref`，这里改为只读 getter +
 * 外部可变内核（`useSyncExternalStore` 语义），保证在回调里读到的始终是最新值。
 */
export interface AiChatStreamBridge {
  readonly sending: boolean
  readonly streamingAssistant: string
  /** 对应 Vue 的 `streamingAssistant.value = ...` */
  setStreamingAssistant: (text: string) => void
  isViewBound: (streamId: number) => boolean
  findPendingBySessionId: (
    sessionId: string,
  ) => AiChatPendingSessionStream | undefined
  getPending: (streamId: number) => AiChatPendingSessionStream | undefined
  registerPendingStream: (
    streamId: number,
    sessionId: string | null,
    snapshot: AiChatMessage[],
    modelId: string | null,
    userContent: string,
  ) => void
  bindStreamToView: (streamId: number) => void
  clearViewStreamUi: () => void
  detachStreamFromView: () => void
  finishPendingStream: (streamId: number) => void
  abortInPlaceStream: () => void
  beginStream: () => { streamId: number; signal: AbortSignal }
  endStream: (streamId: number) => void
}

interface AiChatStreamBridgeCore {
  sending: boolean
  streamingAssistant: string
  subscribe: (listener: () => void) => () => void
  emit: () => void
  isViewBound: (streamId: number) => boolean
  findPendingBySessionId: (
    sessionId: string,
  ) => AiChatPendingSessionStream | undefined
  getPending: (streamId: number) => AiChatPendingSessionStream | undefined
  registerPendingStream: (
    streamId: number,
    sessionId: string | null,
    snapshot: AiChatMessage[],
    modelId: string | null,
    userContent: string,
  ) => void
  bindStreamToView: (streamId: number) => void
  clearViewStreamUi: () => void
  detachStreamFromView: () => void
  finishPendingStream: (streamId: number) => void
  abortInPlaceStream: () => void
  beginStream: () => { streamId: number; signal: AbortSignal }
  endStream: (streamId: number) => void
}

function createAiChatStreamBridgeCore(
  getApplyModelSelection: () => (
    modelId: string | null,
    opts?: { syncTemperature?: boolean },
  ) => void,
): AiChatStreamBridgeCore {
  const listeners = new Set<() => void>()
  let streamAbortController: AbortController | null = null
  /** 与 streamAbortController 对应；仅在同一会话内重发时 abort */
  let streamAbortOwnerId = 0
  /** 递增后同会话内重发时 abort 上一条 */
  let activeStreamId = 0
  /** 当前视图绑定的流（与 activeStreamId 解耦，切换会话后可再绑回） */
  let viewBoundStreamId: number | null = null
  const pendingStreams = new Map<number, AiChatPendingSessionStream>()

  const core: AiChatStreamBridgeCore = {
    sending: false,
    streamingAssistant: '',
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    emit() {
      for (const listener of listeners) listener()
    },
    isViewBound(streamId) {
      return viewBoundStreamId === streamId
    },
    findPendingBySessionId(sessionId) {
      for (const p of pendingStreams.values()) {
        if (p.sessionId === sessionId) return p
      }
      return undefined
    },
    getPending(streamId) {
      return pendingStreams.get(streamId)
    },
    registerPendingStream(streamId, sessionId, snapshot, modelId, userContent) {
      pendingStreams.set(streamId, {
        streamId,
        sessionId,
        assistantText: '',
        messages: snapshot,
        modelId,
        userContent,
      })
    },
    bindStreamToView(streamId) {
      const pending = pendingStreams.get(streamId)
      if (!pending) return
      viewBoundStreamId = streamId
      core.sending = true
      core.streamingAssistant = pending.assistantText
      if (pending.modelId) {
        getApplyModelSelection()(pending.modelId, { syncTemperature: true })
      }
      core.emit()
    },
    clearViewStreamUi() {
      viewBoundStreamId = null
      core.sending = false
      core.streamingAssistant = ''
      core.emit()
    },
    detachStreamFromView() {
      core.clearViewStreamUi()
    },
    finishPendingStream(streamId) {
      pendingStreams.delete(streamId)
      if (viewBoundStreamId === streamId) {
        core.clearViewStreamUi()
      }
    },
    abortInPlaceStream() {
      streamAbortController?.abort()
      streamAbortController = null
    },
    beginStream() {
      const streamId = ++activeStreamId
      if (streamAbortController && streamAbortOwnerId === streamId - 1) {
        core.finishPendingStream(streamAbortOwnerId)
        core.abortInPlaceStream()
      }
      streamAbortOwnerId = streamId
      viewBoundStreamId = streamId
      streamAbortController = new AbortController()
      core.sending = true
      core.streamingAssistant = ''
      core.emit()
      return { streamId, signal: streamAbortController.signal }
    },
    /** 安全网：仅当 controller 仍归本流时复位，避免后台流结束误伤已切走的会话 */
    endStream(streamId) {
      if (streamAbortOwnerId === streamId) {
        streamAbortController = null
        if (viewBoundStreamId === streamId) {
          core.clearViewStreamUi()
        }
      }
    },
  }

  return core
}

/**
 * 对应 Vue `createUseAiChatStreamBridge`：
 * 工厂只负责把 `applyModelSelection` 以 getter 形式注入内核，站内无需额外依赖。
 */
export function createUseAiChatStreamBridge() {
  return function useAiChatStreamBridge(options: {
    applyModelSelection: (
      modelId: string | null,
      opts?: { syncTemperature?: boolean },
    ) => void
  }): AiChatStreamBridge {
    const optionsRef = useRef(options)
    optionsRef.current = options

    const coreRef = useRef<AiChatStreamBridgeCore | null>(null)
    if (!coreRef.current) {
      coreRef.current = createAiChatStreamBridgeCore(
        () => optionsRef.current.applyModelSelection,
      )
    }
    const core = coreRef.current

    const [, forceRender] = useState(0)
    useEffect(() => core.subscribe(() => forceRender((v) => v + 1)), [core])

    const bridgeRef = useRef<AiChatStreamBridge | null>(null)
    if (!bridgeRef.current) {
      bridgeRef.current = {
        get sending() {
          return core.sending
        },
        get streamingAssistant() {
          return core.streamingAssistant
        },
        setStreamingAssistant(text) {
          core.streamingAssistant = text
          core.emit()
        },
        isViewBound: (streamId) => core.isViewBound(streamId),
        findPendingBySessionId: (sessionId) =>
          core.findPendingBySessionId(sessionId),
        getPending: (streamId) => core.getPending(streamId),
        registerPendingStream: (
          streamId,
          sessionId,
          snapshot,
          modelId,
          userContent,
        ) =>
          core.registerPendingStream(
            streamId,
            sessionId,
            snapshot,
            modelId,
            userContent,
          ),
        bindStreamToView: (streamId) => core.bindStreamToView(streamId),
        clearViewStreamUi: () => core.clearViewStreamUi(),
        detachStreamFromView: () => core.detachStreamFromView(),
        finishPendingStream: (streamId) => core.finishPendingStream(streamId),
        abortInPlaceStream: () => core.abortInPlaceStream(),
        beginStream: () => core.beginStream(),
        endStream: (streamId) => core.endStream(streamId),
      }
    }
    return bridgeRef.current
  }
}