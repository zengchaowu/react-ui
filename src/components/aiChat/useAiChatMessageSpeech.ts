import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { markdownToSpeechPlainText } from '@zengchaowu/shared/functions/markdown/markdownToSpeechPlainText'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { showCwToast } from '../CwToast'
import { cwMarkdownVideoContentPreprocessors } from '../CwMarkdown'
import { useCommonText } from '../../i18n/domains/common'
import type { AiChatMessageSpeechDeps } from './types'

export function isAssistantMarkdownMessage(m: ChatMessage): boolean {
  return !m.isOwn && m.type === 'markdown'
}

const STREAM_MESSAGE_PREFIXES = ['ai_stream_', 'asst-']

function isStreamMessageId(messageId: string): boolean {
  return STREAM_MESSAGE_PREFIXES.some((prefix) => messageId.startsWith(prefix))
}

export interface UseAiChatMessageSpeechOptions {
  sessionId: () => string | null | undefined
}

/** 助手消息朗读：合成、播放与切换会话时的清理。语音合成接口由 deps 注入。 */
export function useAiChatMessageSpeech(
  opts: UseAiChatMessageSpeechOptions,
  deps: AiChatMessageSpeechDeps,
) {
  const t = useCommonText()

  const [speechPlayingMessageId, setSpeechPlayingMessageId] = useState<string | null>(null)
  /** 异步链路里读当前播放中的消息（state 在闭包里会过期） */
  const speechPlayingRef = useRef<string | null>(null)
  const speechAudioRef = useRef<HTMLAudioElement | null>(null)
  const speechPlayGenRef = useRef(0)
  const speechUrlByMessageIdRef = useRef(new Map<string, { text: string; url: string }>())
  const speechRequestByMessageIdRef = useRef(new Map<string, Promise<string>>())

  const applySpeechPlaying = useCallback((messageId: string | null) => {
    speechPlayingRef.current = messageId
    setSpeechPlayingMessageId(messageId)
  }, [])

  const stopSpeechPlayback = useCallback(() => {
    speechPlayGenRef.current += 1
    applySpeechPlaying(null)
    const audio = speechAudioRef.current
    if (!audio) return
    speechAudioRef.current = null
    audio.onerror = null
    audio.onended = null
    try {
      audio.pause()
    } catch {
      /* ignore */
    }
    try {
      audio.removeAttribute('src')
      audio.src = ''
    } catch {
      /* ignore */
    }
  }, [applySpeechPlaying])

  function resolveSpeechPlaying(messageId: string) {
    return speechPlayingMessageId === messageId
  }

  function resolveAssistantSpeechText(m: ChatMessage): string {
    const raw = m.content?.trim() ?? ''
    if (!raw) return ''
    if (!isAssistantMarkdownMessage(m)) return raw
    return markdownToSpeechPlainText(raw, {
      preprocessors: cwMarkdownVideoContentPreprocessors,
    })
  }

  async function resolveSpeechAudioUrl(
    sessionId: string,
    messageId: string,
    text: string,
    allowCached: boolean,
  ): Promise<string> {
    const speechUrlByMessageId = speechUrlByMessageIdRef.current
    const speechRequestByMessageId = speechRequestByMessageIdRef.current

    const cached = speechUrlByMessageId.get(messageId)
    if (allowCached && cached?.text === text && cached.url) return cached.url

    const pending = speechRequestByMessageId.get(messageId)
    if (pending) return pending

    const request = (async () => {
      const payload = await deps.requestMessageSpeech(sessionId, messageId)
      const url = payload.url?.trim()
      if (!url) throw new Error(t('common.aiChatSpeech.synthesizeFailed'))
      speechUrlByMessageId.set(messageId, { text, url })
      return url
    })()
    speechRequestByMessageId.set(messageId, request)
    try {
      return await request
    } finally {
      speechRequestByMessageId.delete(messageId)
    }
  }

  function playSpeechUrl(
    messageId: string,
    url: string,
    playGen: number,
  ): Promise<'ok' | 'blocked' | 'media-error' | 'stopped'> {
    return new Promise((resolve) => {
      if (speechPlayGenRef.current !== playGen || speechPlayingRef.current !== messageId) {
        resolve('stopped')
        return
      }
      const audio = new Audio(url)
      speechAudioRef.current = audio
      let settled = false
      const finish = (result: 'ok' | 'blocked' | 'media-error' | 'stopped') => {
        if (settled) return
        settled = true
        resolve(result)
      }
      const isCurrentPlay = () =>
        speechPlayGenRef.current === playGen &&
        speechAudioRef.current === audio &&
        speechPlayingRef.current === messageId
      audio.onended = () => {
        if (!isCurrentPlay()) return
        stopSpeechPlayback()
      }
      audio.onerror = () => {
        if (!isCurrentPlay()) {
          finish('stopped')
          return
        }
        if (!settled) {
          finish('media-error')
          return
        }
        stopSpeechPlayback()
        showCwToast({ message: t('common.aiChatSpeech.playFailed'), type: 'text' })
      }
      void audio.play().then(
        () => finish(isCurrentPlay() ? 'ok' : 'stopped'),
        () => finish(isCurrentPlay() ? 'blocked' : 'stopped'),
      )
    })
  }

  async function onAssistantActionSpeech(m: ChatMessage) {
    const messageId = String(m.id)
    if (speechPlayingRef.current === messageId) {
      stopSpeechPlayback()
      return
    }

    const text = resolveAssistantSpeechText(m)
    if (!text) {
      showCwToast({ message: t('common.aiChatSpeech.empty'), type: 'text' })
      return
    }

    const sessionId = opts.sessionId()?.trim()
    if (!sessionId || isStreamMessageId(messageId)) {
      showCwToast({ message: t('common.aiChatSpeech.waitReply'), type: 'text' })
      return
    }

    stopSpeechPlayback()
    applySpeechPlaying(messageId)
    const playGen = speechPlayGenRef.current
    try {
      let url = await resolveSpeechAudioUrl(sessionId, messageId, text, true)
      if (speechPlayGenRef.current !== playGen || speechPlayingRef.current !== messageId)
        return
      let result = await playSpeechUrl(messageId, url, playGen)
      if (
        result === 'media-error' &&
        speechPlayGenRef.current === playGen &&
        speechPlayingRef.current === messageId &&
        speechUrlByMessageIdRef.current.get(messageId)?.url === url
      ) {
        speechUrlByMessageIdRef.current.delete(messageId)
        url = await resolveSpeechAudioUrl(sessionId, messageId, text, false)
        if (speechPlayGenRef.current !== playGen || speechPlayingRef.current !== messageId)
          return
        result = await playSpeechUrl(messageId, url, playGen)
      }
      if (speechPlayGenRef.current !== playGen || speechPlayingRef.current !== messageId) return
      if (result === 'stopped') return
      if (result === 'blocked') {
        stopSpeechPlayback()
        showCwToast({ message: t('common.aiChatSpeech.playBlocked'), type: 'text' })
        return
      }
      if (result !== 'ok') {
        stopSpeechPlayback()
        showCwToast({ message: t('common.aiChatSpeech.playFailed'), type: 'text' })
      }
    } catch (err) {
      if (speechPlayGenRef.current === playGen && speechPlayingRef.current === messageId) {
        stopSpeechPlayback()
        showCwToast({
          message: apiErrorMessageFrom(err) || t('common.aiChatSpeech.synthesizeFailed'),
          type: 'text',
        })
      }
    }
  }

  const sessionId = opts.sessionId()
  const prevSessionIdRef = useRef(sessionId)
  useEffect(() => {
    if (prevSessionIdRef.current === sessionId) return
    prevSessionIdRef.current = sessionId
    stopSpeechPlayback()
  }, [sessionId, stopSpeechPlayback])

  useEffect(() => stopSpeechPlayback, [stopSpeechPlayback])

  return {
    resolveSpeechPlaying,
    stopSpeechPlayback,
    resolveAssistantSpeechText,
    onAssistantActionSpeech,
  }
}