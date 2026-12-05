import {
  CW_WORKSPACE_CHAT_RADIUS,
  CW_WORKSPACE_OWN_OUTLINED_BUBBLE,
} from './chatWorkspaceSurface'

/**
 * 己方消息（workspace 布局）的样式片段。
 * 与 vue-ui `CwChatMessageCell` 的 own 分支逐项对齐，抽出后父级只组合类名。
 */

/** 与 workspace composer 发送/停止图标同尺寸 */
export const OWN_MESSAGE_STOP_ICON_SIZE = 1.5
export const OWN_MESSAGE_RETRY_ICON_SIZE = 1.125

/** 距消息底边的 hover 热区：操作栏本身 + 正文最底部一小段 */
export const ASSISTANT_ACTIONS_BOTTOM_HOVER_PX = 80

export const workspaceOwnChromeClass = [
  'flex w-full min-w-0 items-stretch overflow-hidden',
  CW_WORKSPACE_CHAT_RADIUS,
  CW_WORKSPACE_OWN_OUTLINED_BUBBLE,
].join(' ')

export const workspaceOwnChromeBodyClass = 'min-w-0 flex-1 overflow-hidden py-2.5 pl-2.5'

export const workspaceOwnActionRailClass =
  'flex w-9 shrink-0 justify-center self-stretch pr-2.5'

/** 进行中：悬停显停止（触屏无 hover 时常显）；落在右侧操作轨内，纵向居中 */
export const ownBubbleStopActionClass = [
  'outline-none',
  'opacity-0 transition-opacity duration-150 ease-out',
  'group-hover/own-bubble:opacity-100 focus-visible:opacity-100',
  '[@media(hover:none)]:opacity-100',
  'focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)]',
  'cw-chat-message-composer-workspace__stop inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[var(--error-color-6)] transition-[color,opacity,transform] duration-200 ease-out hover:text-[var(--error-color-6)] hover:opacity-80 active:scale-95 active:text-[var(--error-color-6)] disabled:cursor-not-allowed disabled:pointer-events-none disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:pointer-events-none aria-disabled:opacity-45',
].join(' ')

/** 重试：贴气泡右下（与正文底边对齐）；非进行中常显 */
export const ownBubbleRetryActionClass = [
  'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0',
  'text-[var(--text-color-secondary)] outline-none transition-colors',
  'hover:text-[var(--text-color-primary)]',
  'focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)]',
].join(' ')

/** 失败 / 可重试：错误色强调 */
export const ownBubbleRetryUrgentClass =
  'text-[var(--error-color-6)] hover:text-[var(--error-color-hover)]'

/**
 * 与「从这里继续」同一颗 28px 按钮。
 * 失败图标若只有字形宽，右缘虽和继续按钮对齐，字形中心会更贴气泡。
 */
export const ownOutboundStatusIconButtonClass = [
  'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0',
  'text-[var(--error-color-6)] outline-none',
  'hover:text-[var(--error-color-hover)]',
  'focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-0',
].join(' ')

/** 键盘可激活包装：Enter / Space 触发动作 */
export function withKeyAction<
  E extends { key: string; preventDefault: () => void; stopPropagation: () => void },
>(action: () => void): (event: E) => void {
  return (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    action()
  }
}