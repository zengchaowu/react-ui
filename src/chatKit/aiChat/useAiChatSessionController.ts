import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { showCwToast } from '../../components/CwToast/showCwToast'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import type {
  AiChatMessage,
  AiChatSession,
} from '@zengchaowu/shared/functions/chat/api/aiChat'
import type { createAiChatApi } from '@zengchaowu/shared/functions/chat/api/aiChat'
import {
  isPlaceholderAiChatSessionTitle,
  titleFromAiChatFirstMessage,
} from '@zengchaowu/shared/functions/ai/aiChatSessionOps'
import {
  useAiChatSessionListActions,
  type AiChatSessionListActionsDeps,
} from '../../hooks/useAiChatSessionListActions'
import type { AiChatStreamBridge } from './useAiChatStreamBridge'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'

type AiChatApi = ReturnType<typeof createAiChatApi>

type AiChatSessionListActions = ReturnType<
  typeof useAiChatSessionListActions<AiChatSession>
>

export interface UseAiChatSessionControllerOptions {
  api: AiChatApi
  getMessages: () => AiChatMessage[]
  setMessages: (next: AiChatMessage[]) => void
  resetMessages: () => void
  loadMessages: (sessionId: string) => Promise<void>
  bumpComposerFocusNonce: () => void
  getSelectedModelId: () => string | null
  applyModelSelection: (
    modelId: string | null,
    opts?: { syncTemperature?: boolean },
  ) => void
  syncSessionRoute: (sessionId: string | null) => void
  stream: AiChatStreamBridge
}

/** 站点注入：会话列表 hook 的右键菜单 / 重命名 / 弹窗能力 */
export interface CreateUseAiChatSessionControllerDeps {
  sessionListActions: AiChatSessionListActionsDeps<AiChatSession>
}

/**
 * 会话列表 / 当前会话 / 草稿态（React 版）：
 * 增删会话、选择会话（含流绑定回放）、流式会话落库后的接管。
 * 对应 Vue `createUseAiChatSessionController`，Vue 的 Ref 改为 getter / setter。
 */
export function createUseAiChatSessionController(
  deps: CreateUseAiChatSessionControllerDeps,
) {
  return function useAiChatSessionController(
    options: UseAiChatSessionControllerOptions,
  ): AiChatSessionController {
    const t = useCommonChatKitText()
    const optionsRef = useRef(options)
    optionsRef.current = options

    const [sessions, setSessions] = useState<AiChatSession[]>([])
    const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
    /** 未落库的临时空对话（新建会话或删除当前会话后） */
    const [isDraftSession, setIsDraftSession] = useState(true)
    /** 切换会话时同步 model_id，避免误触发 PATCH */
    const [modelSyncPaused, setModelSyncPaused] = useState(false)

    const sessionsRef = useRef(sessions)
    sessionsRef.current = sessions
    const activeSessionIdRef = useRef(activeSessionId)
    activeSessionIdRef.current = activeSessionId
    const isDraftSessionRef = useRef(isDraftSession)
    isDraftSessionRef.current = isDraftSession

    const activeSession = useMemo(
      () => sessions.find((s) => s.id === activeSessionId) ?? null,
      [sessions, activeSessionId],
    )

    function dropSessionsFromList(ids: Iterable<string>) {
      const dropped = new Set(ids)
      if (dropped.size === 0) return
      setSessions((prev) => prev.filter((s) => !dropped.has(s.id)))
      const currentActive = activeSessionIdRef.current
      if (currentActive && dropped.has(currentActive)) {
        startDraftSession()
      }
    }

    async function removeSession(id: string): Promise<boolean> {
      try {
        await optionsRef.current.api.deleteSession(id)
        dropSessionsFromList([id])
        return true
      } catch (e) {
        const msg = apiErrorMessageFrom(e)
        if (msg) showCwToast({ message: msg, type: 'text' })
        return false
      }
    }

    async function removeSessions(ids: string[]): Promise<string[]> {
      const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))]
      if (unique.length === 0) return []
      const deleted: string[] = []
      const allowed = new Set(unique)
      let failed = false
      try {
        for (let i = 0; i < unique.length; i += 200) {
          const result = await optionsRef.current.api.batchDeleteSessions(
            unique.slice(i, i + 200),
          )
          for (const id of result.ids) {
            if (allowed.has(id)) deleted.push(id)
          }
        }
      } catch (e) {
        failed = true
        const msg = apiErrorMessageFrom(e)
        if (msg) showCwToast({ message: msg, type: 'text' })
      }
      if (deleted.length > 0) {
        dropSessionsFromList(deleted)
        return deleted
      }
      if (!failed) {
        showCwToast({
          message: t('commonChatKit.session.emptyDelete'),
          type: 'text',
        })
      }
      return []
    }

    const sessionListActions = useAiChatSessionListActions(
      {
        sessions,
        activeSessionId,
        onSessionsChange: setSessions,
        onRemoveSession: removeSession,
        onRemoveSessions: removeSessions,
      },
      deps.sessionListActions,
    )

    const sortSessions = sessionListActions.sortSessions

    function upsertSessionInList(session: AiChatSession) {
      setSessions((prev) =>
        sortSessions([session, ...prev.filter((s) => s.id !== session.id)]),
      )
    }

    function bumpSessionAfterMessage(sessionId: string, userContent: string) {
      const now = new Date().toISOString()
      const current = sessionsRef.current
      const idx = current.findIndex((s) => s.id === sessionId)
      if (idx < 0) return
      const prev = current[idx]!
      const title = isPlaceholderAiChatSessionTitle(prev.title)
        ? titleFromAiChatFirstMessage(userContent)
        : prev.title
      const next: AiChatSession = {
        ...prev,
        title,
        last_message_at: now,
        updated_at: now,
      }
      const rest = current.filter((s) => s.id !== sessionId)
      setSessions(sortSessions([next, ...rest]))
    }

    /**
     * 语音通话需要一个已落库会话才能保存通话记录：
     * 草稿态时先建会话并接管为当前会话。
     */
    async function ensureSessionForVoiceCall(): Promise<string | null> {
      const current = activeSessionIdRef.current
      if (current && !isDraftSessionRef.current) return current
      const modelId = optionsRef.current.getSelectedModelId()
      try {
        const session = await optionsRef.current.api.createSession(
          modelId ? { modelId } : {},
        )
        upsertSessionInList(session)
        activeSessionIdRef.current = session.id
        setActiveSessionId(session.id)
        isDraftSessionRef.current = false
        setIsDraftSession(false)
        optionsRef.current.syncSessionRoute(session.id)
        return session.id
      } catch {
        return null
      }
    }

    /** 等一帧后再解除暂停：让「模型变更」副作用先按暂停态跳过 */
    function resumeModelSyncNextTick() {
      setTimeout(() => setModelSyncPaused(false), 0)
    }

    /** 对应 Vue 的 `isDraftSession.value = ...`（首条消息落库后转为真实会话） */
    function setDraftSession(value: boolean) {
      isDraftSessionRef.current = value
      setIsDraftSession(value)
    }

    async function selectSession(id: string) {
      if (sessionListActions.sessionSelectionActive) return
      const { stream } = optionsRef.current
      if (stream.sending) stream.detachStreamFromView()
      isDraftSessionRef.current = false
      setIsDraftSession(false)
      setModelSyncPaused(true)
      activeSessionIdRef.current = id
      setActiveSessionId(id)
      optionsRef.current.syncSessionRoute(id)
      const session = sessionsRef.current.find((s) => s.id === id)
      if (session?.model_id) {
        optionsRef.current.applyModelSelection(session.model_id, {
          syncTemperature: true,
        })
      }
      stream.clearViewStreamUi()
      await optionsRef.current.loadMessages(id)
      const pending = stream.findPendingBySessionId(id)
      if (pending) {
        optionsRef.current.setMessages(pending.messages)
        stream.bindStreamToView(pending.streamId)
      }
      resumeModelSyncNextTick()
    }

    function adoptStreamedSession(session: AiChatSession, streamId: number) {
      upsertSessionInList(session)
      const { stream } = optionsRef.current
      const pending = stream.getPending(streamId)
      if (pending) {
        pending.sessionId = session.id
      }
      if (!stream.isViewBound(streamId)) return
      activeSessionIdRef.current = session.id
      setActiveSessionId(session.id)
      isDraftSessionRef.current = false
      setIsDraftSession(false)
      optionsRef.current.syncSessionRoute(session.id)
      setModelSyncPaused(true)
      if (session.model_id) {
        optionsRef.current.applyModelSelection(session.model_id, {
          syncTemperature: true,
        })
      }
      resumeModelSyncNextTick()
    }

    function startDraftSession() {
      isDraftSessionRef.current = true
      setIsDraftSession(true)
      activeSessionIdRef.current = null
      setActiveSessionId(null)
      optionsRef.current.resetMessages()
      optionsRef.current.stream.setStreamingAssistant('')
      setModelSyncPaused(false)
      optionsRef.current.syncSessionRoute(null)
    }

    function createSession() {
      const { stream } = optionsRef.current
      if (stream.sending) stream.detachStreamFromView()
      startDraftSession()
      optionsRef.current.bumpComposerFocusNonce()
    }

    return {
      sessions,
      setSessions,
      activeSessionId,
      isDraftSession,
      modelSyncPaused,
      activeSession,
      sessionListActions,
      bumpSessionAfterMessage,
      upsertSessionInList,
      ensureSessionForVoiceCall,
      selectSession,
      adoptStreamedSession,
      startDraftSession,
      setDraftSession,
      createSession,
    }
  }
}

export interface AiChatSessionController {
  sessions: AiChatSession[]
  setSessions: (sessions: AiChatSession[]) => void
  activeSessionId: string | null
  isDraftSession: boolean
  modelSyncPaused: boolean
  activeSession: AiChatSession | null
  sessionListActions: AiChatSessionListActions
  bumpSessionAfterMessage: (sessionId: string, userContent: string) => void
  upsertSessionInList: (session: AiChatSession) => void
  ensureSessionForVoiceCall: () => Promise<string | null>
  selectSession: (id: string) => Promise<void>
  adoptStreamedSession: (session: AiChatSession, streamId: number) => void
  startDraftSession: () => void
  setDraftSession: (value: boolean) => void
  createSession: () => void
}