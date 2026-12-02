import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import {
  aiChatSessionTitleToDisplayHtml,
  aiChatSessionTitleToDisplayPlainText,
} from '@zengchaowu/shared/functions/im/imAiChatSessionTitle'
import type { ConversationListSummaryHtmlEnv } from '@zengchaowu/shared/functions/im/imMessageListSummaryBody'
import type {
  AiChatSearchMessageHit,
  AiChatSearchPayload,
  AiChatSearchSessionHit,
} from '@zengchaowu/shared/types/ai-chat'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSearchResultsProps {
  /** 当前是否有输入关键词 */
  hasQuery: boolean
  loading: boolean
  errorText: string
  showEmpty: boolean
  hasResults: boolean
  results: AiChatSearchPayload
  /**
   * 会话标题 HTML 渲染环境（emoji 等静态资源 origin 由宿主决定）；
   * 未传时按纯文本渲染。
   */
  titleHtmlEnv?: ConversationListSummaryHtmlEnv
  className?: string
  /** 选中一节会话 / 一条消息（对应 Vue `@select`） */
  onSelect?: (payload: { sessionId: string; messageId?: string }) => void
}

/** AI 会话 / 消息搜索结果列表（搜索弹层与整页共用） */
export function BsAiChatSearchResults({
  hasQuery,
  loading,
  errorText,
  showEmpty,
  hasResults,
  results,
  titleHtmlEnv = {},
  className,
  onSelect,
}: BsAiChatSearchResultsProps) {
  const t = useAiChatListText()

  function roleLabel(role: AiChatSearchMessageHit['role']): string {
    if (role === 'user') return t('aiChatList.search.roleUser')
    if (role === 'assistant') return t('aiChatList.brand.name')
    return t('aiChatList.search.roleSystem')
  }

  function onSelectSession(hit: AiChatSearchSessionHit) {
    onSelect?.({ sessionId: hit.id })
  }

  function onSelectMessage(hit: AiChatSearchMessageHit) {
    onSelect?.({ sessionId: hit.session_id, messageId: hit.message_id })
  }

  const hintClass =
    'mx-0 mb-8 mt-6 text-center text-sm text-[var(--text-color-secondary)]'

  return (
    <CwDiv
      className={['min-h-0 min-w-0 flex-1', className]
        .filter(Boolean)
        .join(' ')}
    >
      {!hasQuery ? (
        <p className={hintClass}>{t('aiChatList.search.hint')}</p>
      ) : loading && !hasResults ? (
        <div className="mx-0 mb-8 mt-6 flex justify-center text-center text-sm text-[var(--text-color-secondary)]">
          <CwLoading type="spinner" size="small" />
        </div>
      ) : errorText ? (
        <p className={hintClass}>{errorText}</p>
      ) : showEmpty ? (
        <p className={hintClass}>{t('aiChatList.search.noResults')}</p>
      ) : (
        <div className="flex flex-col gap-3 pb-2">
          {results.sessions.length > 0 ? (
            <section>
              <h3 className="m-0 px-2 pt-1 pb-[0.35rem] text-xs font-medium leading-tight text-[var(--text-color-placeholder)]">
                {t('aiChatList.search.sessionsSection')}
              </h3>
              <ul className="m-0 list-none p-0">
                {results.sessions.map((hit) => (
                  <li key={`s-${hit.id}`}>
                    <CwButton
                      appearance="list-item"
                      variant="text"
                      texts={{
                        label: t('aiChatList.search.sessionItemLabel', {
                          title: aiChatSessionTitleToDisplayPlainText(hit.title),
                        }),
                      }}
                      onClick={() => onSelectSession(hit)}
                    >
                      <span
                        className="pointer-events-none inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[0.35rem] bg-[color-mix(in_srgb,var(--bg-color-secondarycontainer)_80%,transparent)]"
                        aria-hidden="true"
                      >
                        <CwIcon
                          name="chat--session--chat-bubble-line"
                          prefix="icon"
                          size={1.125}
                          className="text-[var(--text-color-secondary)]"
                        />
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span
                          className="truncate text-sm leading-tight text-[var(--text-color-primary)]"
                          dangerouslySetInnerHTML={{
                            __html: aiChatSessionTitleToDisplayHtml(
                              hit.title,
                              titleHtmlEnv,
                            ),
                          }}
                        />
                        <span className="truncate text-xs leading-tight text-[var(--text-color-secondary)]">
                          {t('aiChatList.search.sessionsSection')}
                        </span>
                      </span>
                    </CwButton>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {results.messages.length > 0 ? (
            <section>
              <h3 className="m-0 px-2 pt-1 pb-[0.35rem] text-xs font-medium leading-tight text-[var(--text-color-placeholder)]">
                {t('aiChatList.search.messagesSection')}
              </h3>
              <ul className="m-0 list-none p-0">
                {results.messages.map((hit) => (
                  <li key={`m-${hit.message_id}`}>
                    <CwButton
                      appearance="list-item"
                      variant="text"
                      texts={{
                        label: t('aiChatList.search.messageItemLabel', {
                          role: roleLabel(hit.role),
                          session: aiChatSessionTitleToDisplayPlainText(
                            hit.session_title,
                          ),
                          snippet: hit.snippet,
                        }),
                      }}
                      onClick={() => onSelectMessage(hit)}
                    >
                      <span
                        className="pointer-events-none inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[0.35rem] bg-[color-mix(in_srgb,var(--bg-color-secondarycontainer)_80%,transparent)]"
                        aria-hidden="true"
                      >
                        <CwIcon
                          name="chat--msg--chat-line"
                          prefix="icon"
                          size={1.125}
                          className="text-[var(--text-color-secondary)]"
                        />
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-sm leading-tight text-[var(--text-color-primary)]">
                          {hit.snippet}
                        </span>
                        <span className="truncate text-xs leading-tight text-[var(--text-color-secondary)]">
                          {roleLabel(hit.role)} ·{' '}
                          {aiChatSessionTitleToDisplayPlainText(
                            hit.session_title,
                          ) || t('aiChatList.search.untitledSession')}
                        </span>
                      </span>
                    </CwButton>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </CwDiv>
  )
}

export default BsAiChatSearchResults