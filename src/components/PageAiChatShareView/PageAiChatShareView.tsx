import { useEffect, useMemo, useState } from 'react'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { mapAiChatMessagesToImChat } from '@zengchaowu/shared/functions/ai/mapAiChatMessagesToImChat'
import type { AiChatPublicSharePayload } from '@zengchaowu/shared/types/ai-chat'
import type { ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import ChatMessageListArea from '../CwChatMessageListArea/CwChatMessageListArea'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CwNavBar } from '../CwNavBar'
import { CW_AI_ASSISTANT_BUBBLE_APPEARANCE } from '../CwChatMessageCell'
import { copyTextWithChatFeedback } from '../../utils/copyTextWithChatFeedback'
import { openAiChatAttachmentPreview } from '../aiChat/openAiChatAttachmentPreview'
import { useCommonText } from '../../i18n/domains/common'
import type { AiChatSharePageDeps } from './types'

export interface PageAiChatShareViewProps {
  /** query 中的分享 token */
  shareToken: string
  /** 宿主注入：分享数据接口 + 知识库预览 */
  deps: AiChatSharePageDeps
  /** 返回 AI 对话 */
  onBack?: () => void
}

/** 公开分享页：展示单条 AI 回复，未登录也可查看检索摘录 */
export default function PageAiChatShareView({
  shareToken,
  deps,
  onBack,
}: PageAiChatShareViewProps) {
  const t = useCommonText()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [payload, setPayload] = useState<AiChatPublicSharePayload | null>(null)

  const pageTitle = useMemo(() => {
    const title = payload?.session_title?.trim()
    return title || t('common.aiChatShare.title')
  }, [payload, t])

  const displayMessages = useMemo(() => {
    const m = payload?.message
    if (!m) return []
    return mapAiChatMessagesToImChat(
      [
        {
          id: m.id,
          session_id: '',
          role: m.role,
          content: m.content,
          created_at: m.created_at,
          request_parameters: m.request_parameters ?? null,
        },
      ],
      { assistantDisplayName: t('common.aiChatShare.assistantName') },
    )
  }, [payload, t])

  const expiresHint = useMemo(() => {
    const exp = payload?.expires_at
    if (!exp) return ''
    const d = new Date(exp)
    if (!Number.isFinite(d.getTime())) return ''
    return t('common.aiChatShare.expiresAt', { time: d.toLocaleString() })
  }, [payload, t])

  /* 等价于 onMounted：分享内容和 token 绑定，只在首挂载时拉取 */
  useEffect(() => {
    async function loadShare() {
      const token = shareToken.trim()
      if (!token) {
        setError(t('common.aiChatShare.invalidLink'))
        setLoading(false)
        return
      }
      try {
        setPayload(await deps.fetchShare(token))
      } catch (e) {
        setError(apiErrorMessageFrom(e) || t('common.aiChatShare.loadFailed'))
      } finally {
        setLoading(false)
      }
    }
    void loadShare()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function copyShareContent() {
    const text = payload?.message.content?.trim()
    if (!text) return
    await copyTextWithChatFeedback(text, {
      successMessage: t('common.aiChatShare.copied'),
    })
  }

  function onKnowledgeSourceClick(source: ChatMessageKnowledgeSource) {
    // 公开分享页可能未登录，仅展示检索摘录
    deps.openKnowledgeDocument(source, { fetchFull: false })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--bg-color-container)]">
      <CwNavBar title={pageTitle} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <CwLoading className="py-16" />
        ) : error ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center text-[var(--text-color-secondary)]">
            <CwIcon
              name="common--status--info-line"
              className="text-3xl text-[var(--warning-color-6)]"
            />
            <p>{error}</p>
            <button
              type="button"
              className="text-sm text-[var(--brand-color-6)]"
              onClick={onBack}
            >
              {t('common.aiChatShare.goToChat')}
            </button>
          </div>
        ) : payload ? (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-color)] px-4 py-2">
              {expiresHint ? (
                <p className="text-xs text-[var(--text-color-placeholder)]">{expiresHint}</p>
              ) : (
                <span />
              )}
              <button
                type="button"
                className="shrink-0 text-sm text-[var(--brand-color-6)]"
                onClick={copyShareContent}
              >
                {t('common.aiChatShare.copyAll')}
              </button>
            </div>
            <ChatMessageListArea
              messages={displayMessages}
              messageListRemountKey="ai-share"
              showPeerSender
              mediaBubbleMaxSide={280}
              narrowLayoutBreakpointPx={768}
              alwaysFullWidthBubbles={false}
              messageSelectionActive={false}
              enableMessageMultiSelect={false}
              selectedMessageIds={[]}
              messagesClass="min-h-0 bg-[var(--bg-color-container)]"
              messagesContentClass="space-y-6 px-3 py-4"
              peerBubbleAppearance={CW_AI_ASSISTANT_BUBBLE_APPEARANCE}
              showAssistantActions={false}
              onAttachmentPreviewOpen={openAiChatAttachmentPreview}
              onKnowledgeSourceClick={onKnowledgeSourceClick}
            />
          </>
        ) : null}
      </div>
    </div>
  )
}