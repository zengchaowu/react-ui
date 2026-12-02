import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import type { CSSProperties } from 'react'
import CwChatMessageList from '../CwChatMessageList/CwChatMessageList'
import type { CwChatMessageListHandle } from '../CwChatMessageList/CwChatMessageList'
import {
  chatDownloadByUrl,
  resolveFileMessageDownloadProgress,
} from '../../chatKit/lib/download/chatDownloadByUrl'
import { chatRevealLocalFile } from '../../chatKit/lib/download/chatRevealLocalFile'
import type {
  CwChatViewMobileMessagesShellHandle,
  CwChatViewMobileMessagesShellProps,
} from './types'

const defaultShellStyles = {
  root: 'flex min-h-0 min-w-0 flex-1 flex-col',
}

/** 移动端消息外壳：顶栏 / 消息列表 / 底部输入区三段式，下载能力固定走 chatKit */
const CwChatViewMobileMessagesShell = forwardRef<
  CwChatViewMobileMessagesShellHandle,
  CwChatViewMobileMessagesShellProps
>(function CwChatViewMobileMessagesShell(
  {
    shellRootClass,
    shellStyles,
    messagesBackgroundLayerStyle,
    headerSlot,
    footerSlot,
    className,
    ...rest
  },
  ref,
) {
  const messageListRef = useRef<CwChatMessageListHandle | null>(null)

  const shellStylesMerged = useMemo(
    () => ({ ...defaultShellStyles, ...(shellStyles ?? {}) }),
    [shellStyles],
  )

  const rootClassMerged = useMemo(
    () =>
      [shellStylesMerged.root, shellRootClass, className]
        .filter(Boolean)
        .join(' ')
        .trim(),
    [shellStylesMerged.root, shellRootClass, className],
  )

  /** 背景层接管时列表底色透明，避免盖住壁纸 */
  const listRootClass = useMemo(() => {
    const base = rest.rootClass
    if (!messagesBackgroundLayerStyle) return base
    return `${base ?? ''} !bg-transparent`.trim()
  }, [messagesBackgroundLayerStyle, rest.rootClass])

  useImperativeHandle(
    ref,
    () => ({
      messageListRef,
      getViewport: () => messageListRef.current?.getViewport() ?? null,
    }),
    [],
  )

  return (
    <div className={rootClassMerged}>
      {headerSlot}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {messagesBackgroundLayerStyle ? (
          <div
            className="pointer-events-none absolute inset-0 z-[var(--z-index-base)]"
            style={messagesBackgroundLayerStyle as CSSProperties}
          />
        ) : null}
        <CwChatMessageList
          {...rest}
          ref={messageListRef}
          className="relative z-[var(--z-index-above)] min-h-0"
          rootClass={listRootClass}
          downloadByUrl={chatDownloadByUrl}
          fileDownloadProgressResolver={resolveFileMessageDownloadProgress}
          revealLocalFile={chatRevealLocalFile}
        />
      </div>
      {footerSlot}
    </div>
  )
})

export default CwChatViewMobileMessagesShell