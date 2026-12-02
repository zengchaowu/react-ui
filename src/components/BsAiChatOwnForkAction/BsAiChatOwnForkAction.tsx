import type { KeyboardEvent, MouseEvent } from 'react'
import { CwIcon } from '../CwIcon'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatOwnForkActionProps {
  message: ChatMessage
  /** 从这条消息继续（仅自己的、已落库的普通消息可触发） */
  onFork?: () => void
}

const ownForkActionClass = [
  'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0',
  'text-[var(--text-color-secondary)] outline-none',
  'hover:text-[var(--text-color-primary)]',
  'focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)]',
].join(' ')

function canForkMessage(message: ChatMessage): boolean {
  if (
    !message.isOwn ||
    message.type === 'system' ||
    message.status === 'sending' ||
    message.status === 'failed' ||
    message.mediaUploadStatus === 'failed' ||
    message.agentProxyRetryable
  ) {
    return false
  }
  const id = String(message.id ?? '')
  return (
    !!id &&
    !id.startsWith('local-') &&
    !id.startsWith('ai_stream_') &&
    !id.startsWith('asst-')
  )
}

/** 「从这里继续」消息操作：仅对已落库的自己消息渲染 */
export default function BsAiChatOwnForkAction({
  message,
  onFork,
}: BsAiChatOwnForkActionProps) {
  const t = useAiChatListText()

  if (!canForkMessage(message)) return null

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    event.stopPropagation()
    onFork?.()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    onFork?.()
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={ownForkActionClass}
      aria-label={t('aiChatList.fork.continueHere')}
      title={t('aiChatList.fork.continueHere')}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <CwIcon name="chat--msg--retry-line" prefix="icon" size={1.125} />
    </div>
  )
}