import { useCallback, useEffect, useState } from 'react'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { markdownToSpeechPlainText } from '@zengchaowu/shared/functions/markdown/markdownToSpeechPlainText'
import type {
  CwChatAssistantMessageFeedbackVote,
  CwChatMessageMarkdownCodeBlockCopyPayload,
} from '../CwChatMessageCell'
import { cwMarkdownVideoContentPreprocessors } from '../CwMarkdown'
import { showCwToast } from '../CwToast'
import { showShareSheet, type CwShareSheetOption } from '../CwShareSheet'
import { copyTextWithChatFeedback } from '../../utils/copyTextWithChatFeedback'
import { useCommonText } from '../../i18n/domains/common'
import type { AiChatMessageActionsDeps } from './types'

/**
 * 原生分享插件在用户取消时 reject 的文案（协议值，不翻译）：
 * 命中表示用户主动取消，不弹错误 Toast。
 */
const SHARE_CANCELLED_MESSAGE = '已取消分享' // i18n-ignore: 原生插件 reject 文案

/** 助手消息行：只依赖复制 / 分享所需字段，便于不同消息结构复用 */
type AiChatMessageRow = {
  id: string
  role?: string
  content?: string | null
  feedback_vote?: CwChatAssistantMessageFeedbackVote | null
}

/** 分享图片预览（截图 / 分享卡片） */
export interface AiChatSharePreview {
  dataUrl: string
  fileName: string
}

function resolveCopyText(row: AiChatMessageRow): string {
  const raw = String(row.content ?? '').trim()
  if (!raw) return ''
  if (row.role !== 'assistant') return raw
  return markdownToSpeechPlainText(raw, {
    preprocessors: cwMarkdownVideoContentPreprocessors,
  })
}

/** 我的邀请码缓存：分享链接携带 inv 参数用于邀请裂变归因；失败静默不影响分享 */
let cachedInviteCode: string | null | undefined

function appendInviteParam(url: string, code: string | null): string {
  if (!code) return url
  return `${url}${url.includes('?') ? '&' : '?'}inv=${encodeURIComponent(code)}`
}

function isSameVoteMap(
  prev: Record<string, CwChatAssistantMessageFeedbackVote>,
  next: Record<string, CwChatAssistantMessageFeedbackVote>,
): boolean {
  const prevKeys = Object.keys(prev)
  if (prevKeys.length !== Object.keys(next).length) return false
  return prevKeys.every((key) => prev[key] === next[key])
}

export interface UseAiChatMessageActionsOptions {
  getMessages: () => AiChatMessageRow[]
  getSessionId: () => string | null | undefined
  emitFeedback: (payload: {
    messageId: string
    vote: CwChatAssistantMessageFeedbackVote | null
  }) => void
}

/** 助手消息操作：赞踩、复制、分享、代码块复制。接口与分享素材由 deps 注入。 */
export function useAiChatMessageActions(
  options: UseAiChatMessageActionsOptions,
  deps: AiChatMessageActionsDeps,
) {
  const { shareIcons } = deps
  const t = useCommonText()

  const [feedbackByMessageId, setFeedbackByMessageId] = useState<
    Record<string, CwChatAssistantMessageFeedbackVote>
  >({})
  const [sharePreview, setSharePreview] = useState<AiChatSharePreview | null>(null)
  const [shareBusy, setShareBusy] = useState(false)

  /** 服务端反馈同步：保留仍存在的本地乐观状态，服务端有值时以服务端为准 */
  const rows = options.getMessages()
  useEffect(() => {
    setFeedbackByMessageId((prev) => {
      const ids = new Set(rows.map((row) => row.id))
      const fromServer: Record<string, CwChatAssistantMessageFeedbackVote> = {}
      for (const row of rows) {
        if (row.role !== 'assistant' || !row.feedback_vote) continue
        fromServer[row.id] = row.feedback_vote
      }
      const next: Record<string, CwChatAssistantMessageFeedbackVote> = {}
      for (const [id, vote] of Object.entries(prev)) {
        if (ids.has(id) && !(id in fromServer)) next[id] = vote
      }
      Object.assign(next, fromServer)
      return isSameVoteMap(prev, next) ? prev : next
    })
  }, [rows])

  /** 用 useCallback 包一层，保证反馈变化时子组件能收到新 resolver */
  const resolveFeedbackVote = useCallback(
    (messageId: string) => feedbackByMessageId[messageId] ?? null,
    [feedbackByMessageId],
  )

  function applyFeedbackVote(
    messageId: string,
    vote: CwChatAssistantMessageFeedbackVote | null,
  ): void {
    setFeedbackByMessageId((prev) => {
      if (vote) return { ...prev, [messageId]: vote }
      const next = { ...prev }
      delete next[messageId]
      return next
    })
  }

  async function resolveMyInviteCode(): Promise<string | null> {
    if (cachedInviteCode !== undefined) return cachedInviteCode
    try {
      cachedInviteCode = (await deps.resolveInviteCode())?.trim() || null
    } catch {
      cachedInviteCode = null
    }
    return cachedInviteCode
  }

  async function onAssistantActionCopy(m: AiChatMessageRow | undefined) {
    if (!m) return
    const text = resolveCopyText(m)
    if (!text) {
      showCwToast({ message: t('common.aiChatMessage.emptyCopy'), type: 'text' })
      return
    }
    try {
      const ok = await copyTextWithChatFeedback(text, { silent: true })
      showCwToast({
        message: ok ? t('common.aiChatMessage.copied') : t('common.aiChatMessage.copyFailed'),
        type: ok ? 'success' : 'text',
      })
    } catch {
      showCwToast({ message: t('common.aiChatMessage.copyFailed'), type: 'text' })
    }
  }

  async function onAssistantActionFeedback(
    m: AiChatMessageRow,
    vote: CwChatAssistantMessageFeedbackVote | null,
  ) {
    const messageId = String(m.id)
    if (messageId.startsWith('ai_stream_') || messageId.startsWith('asst-')) {
      showCwToast({ message: t('common.aiChatMessage.waitSavedForFeedback'), type: 'text' })
      return
    }

    const prev = feedbackByMessageId[messageId] ?? null
    applyFeedbackVote(messageId, vote)

    const sessionId = options.getSessionId()?.trim()
    if (!sessionId) {
      // 回滚乐观状态
      applyFeedbackVote(messageId, prev)
      showCwToast({ message: t('common.aiChatMessage.loginToFeedback'), type: 'text' })
      return
    }

    try {
      const data = await deps.setMessageFeedback(sessionId, messageId, vote)
      const nextVote = data.vote ?? null
      applyFeedbackVote(messageId, nextVote)
      options.emitFeedback({ messageId, vote: nextVote })
    } catch (err) {
      applyFeedbackVote(messageId, prev)
      showCwToast({
        message: apiErrorMessageFrom(err) || t('common.aiChatMessage.feedbackFailed'),
        type: 'text',
      })
    }
  }

  const closeSharePreview = useCallback(() => {
    setSharePreview(null)
  }, [])

  async function shareLinkForMessage(sessionId: string, messageId: string) {
    const payload = await deps.createMessageShareLink(sessionId, messageId)
    const url = payload.share_url?.trim()
    if (!url) throw new Error(t('common.aiChatMessage.shareLinkFailed'))
    const inviteCode = await resolveMyInviteCode()
    return appendInviteParam(url, inviteCode)
  }

  async function onAssistantMessageShare(m: AiChatMessageRow) {
    const messageId = String(m.id)
    const sessionId = options.getSessionId()?.trim()
    if (!sessionId || messageId.startsWith('ai_stream_')) {
      showCwToast({ message: t('common.aiChatMessage.waitReplyBeforeShare'), type: 'text' })
      return
    }

    const shareLinkLabel = t('common.aiChatMessage.shareLink')
    const screenshotLabel = t('common.aiChatMessage.screenshot')
    const optionsList: CwShareSheetOption[] = [
      { text: shareLinkLabel, icon: shareIcons.link },
      { text: screenshotLabel, icon: shareIcons.screenshot },
      { text: t('common.aiChatMessage.card'), icon: shareIcons.card },
    ]
    const picked = await showShareSheet({
      title: t('common.aiChatMessage.shareReplyTitle'),
      options: optionsList,
    })
    if (picked.type !== 'option') return

    if (picked.option.text === shareLinkLabel) {
      try {
        const url = await shareLinkForMessage(sessionId, messageId)
        const ok = await copyTextWithChatFeedback(url, { silent: true })
        showCwToast({
          message: ok
            ? t('common.aiChatMessage.shareLinkCopied')
            : t('common.aiChatMessage.shareLinkCopyFailed'),
          type: ok ? 'success' : 'text',
        })
      } catch (err) {
        showCwToast({
          message: apiErrorMessageFrom(err) || t('common.aiChatMessage.shareFailed'),
          type: 'text',
        })
      }
      return
    }

    if (picked.option.text === screenshotLabel) {
      try {
        const dataUrl = await deps.captureMessageImage(messageId)
        setSharePreview({ dataUrl, fileName: `ai-chat-${Date.now()}.png` })
      } catch (err) {
        showCwToast({
          message: (err as Error)?.message || t('common.aiChatMessage.screenshotFailed'),
          type: 'text',
        })
      }
      return
    }

    try {
      const shareUrl = await shareLinkForMessage(sessionId, messageId)
      const messageRows = options.getMessages()
      const index = messageRows.findIndex((row) => String(row.id) === messageId)
      let question = ''
      for (let i = index - 1; i >= 0; i -= 1) {
        const row = messageRows[i]
        if (!row || row.role !== 'user') continue
        question = String(row.content ?? '')
        break
      }
      const dataUrl = await deps.renderShareCard({
        question,
        answer: String(m.content ?? ''),
        shareUrl,
        appName: deps.productName || t('common.aiChatShare.assistantName'),
      })
      setSharePreview({ dataUrl, fileName: `ai-chat-card-${Date.now()}.png` })
    } catch (err) {
      showCwToast({
        message:
          apiErrorMessageFrom(err) ||
          (err as Error)?.message ||
          t('common.aiChatMessage.shareCardFailed'),
        type: 'text',
      })
    }
  }

  async function saveShareImage(preview: AiChatSharePreview) {
    if (!deps.shareImage.saveImage)
      throw new Error(t('common.aiChatMessage.saveImageUnsupported'))
    await deps.shareImage.saveImage({
      dataUrl: preview.dataUrl,
      fileName: preview.fileName,
      title: t('common.aiChatMessage.shareImageTitle', {
        appName: deps.productName || t('common.aiChatShare.assistantName'),
      }),
    })
    showCwToast({ message: t('common.aiChatMessage.imageSaved'), type: 'success' })
  }

  async function shareImageToSystem(preview: AiChatSharePreview) {
    if (!deps.shareImage.shareImage)
      throw new Error(t('common.aiChatMessage.shareImageUnsupported'))
    await deps.shareImage.shareImage({
      dataUrl: preview.dataUrl,
      fileName: preview.fileName,
      title: t('common.aiChatMessage.shareImageTitle', {
        appName: deps.productName || t('common.aiChatShare.assistantName'),
      }),
    })
  }

  async function shareImageToWechat(
    preview: { dataUrl: string },
    scene: 'session' | 'timeline',
  ) {
    if (!deps.shareImage.shareImageToWechat) {
      throw new Error(t('common.aiChatMessage.wechatShareUnsupported'))
    }
    await deps.shareImage.shareImageToWechat({ dataUrl: preview.dataUrl }, scene)
  }

  /** 预览层「分享」：统一走 CwShareSheet 的标准分享项 */
  async function onSharePreviewActions() {
    const preview = sharePreview
    if (!preview || shareBusy) return
    const wechatEnabled = Boolean(deps.shareImage.shareImageToWechat)

    const wechatFriend = {
      text: t('common.aiChatMessage.wechatFriend'),
      icon: shareIcons.wechat,
    }
    const wechatTimeline = {
      text: t('common.aiChatMessage.wechatTimeline'),
      icon: shareIcons.moments,
    }
    const saveAlbum = {
      text: t('common.aiChatMessage.saveToAlbum'),
      icon: shareIcons.saveAlbum,
    }
    const othersApp = { text: t('common.aiChatMessage.otherApps'), icon: shareIcons.more }
    const optionList: CwShareSheetOption[] = [
      ...(wechatEnabled ? [wechatFriend, wechatTimeline] : []),
      saveAlbum,
      othersApp,
    ]

    const picked = await showShareSheet({
      title: t('common.aiChatMessage.shareTo'),
      options: optionList,
    })
    if (picked.type !== 'option') return

    setShareBusy(true)
    try {
      if (picked.option === wechatFriend) {
        await shareImageToWechat(preview, 'session')
      } else if (picked.option === wechatTimeline) {
        await shareImageToWechat(preview, 'timeline')
      } else if (picked.option === saveAlbum) {
        await saveShareImage(preview)
      } else {
        await shareImageToSystem(preview)
      }
    } catch (err) {
      const msg = (err as Error)?.message || t('common.aiChatMessage.shareFailed')
      if (msg !== SHARE_CANCELLED_MESSAGE) {
        showCwToast({ message: msg, type: 'text' })
      }
    } finally {
      setShareBusy(false)
    }
  }

  async function onMarkdownCodeBlockCopy(p: CwChatMessageMarkdownCodeBlockCopyPayload) {
    const text = String(p?.code ?? '').trim()
    if (!text) {
      showCwToast({ message: t('common.aiChatMessage.emptyCopy'), type: 'text' })
      return
    }
    try {
      const ok = await copyTextWithChatFeedback(text, { silent: true })
      showCwToast({
        message: ok ? t('common.aiChatMessage.copied') : t('common.aiChatMessage.copyFailed'),
        type: ok ? 'success' : 'text',
      })
    } catch {
      showCwToast({ message: t('common.aiChatMessage.copyFailed'), type: 'text' })
    }
  }

  return {
    resolveFeedbackVote,
    onAssistantActionCopy,
    onAssistantActionFeedback,
    onAssistantMessageShare,
    onMarkdownCodeBlockCopy,
    sharePreview,
    shareBusy,
    closeSharePreview,
    onSharePreviewActions,
  }
}