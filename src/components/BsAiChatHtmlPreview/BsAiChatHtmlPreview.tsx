import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { showCwToast } from '../CwToast'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

/** 命令式句柄：由宿主（分栏标题 / 导航栏）触发 */
export interface BsAiChatHtmlPreviewHandle {
  rerun: () => void
  copyCode: () => void
}

export interface BsAiChatHtmlPreviewProps {
  /** HTML 源码（打开预览时取的消息快照，不再跟随流式 token 更新） */
  code: string
  /** 铺满父容器；否则给一个可读的默认高度 */
  fill?: boolean
  className?: string
}

/** HTML 代码块预览：sandbox iframe 渲染源码 */
const BsAiChatHtmlPreview = forwardRef<BsAiChatHtmlPreviewHandle, BsAiChatHtmlPreviewProps>(
  function BsAiChatHtmlPreview({ code, fill = false, className }, ref) {
    const t = useAiChatListText()
    /** 递增后重建 iframe，用于「重新运行」 */
    const [runKey, setRunKey] = useState(0)
    const doc = code ?? ''
    const docRef = useRef(doc)
    docRef.current = doc

    const rerun = useCallback(() => {
      if (!docRef.current.trim()) return
      setRunKey((key) => key + 1)
    }, [])

    const copyCode = useCallback(async () => {
      try {
        const ok = await copyTextToClipboard(docRef.current)
        showCwToast({
          message: ok
            ? t('aiChatList.htmlPreview.copied')
            : t('aiChatList.htmlPreview.copyFailed'),
          type: ok ? 'success' : 'text',
        })
      } catch {
        showCwToast({ message: t('aiChatList.htmlPreview.copyFailed'), type: 'text' })
      }
    }, [t])

    useImperativeHandle(ref, () => ({ rerun, copyCode }), [rerun, copyCode])

    const rootClass = [
      'flex min-h-0 min-w-0 flex-col overflow-hidden',
      fill ? 'h-full flex-1' : 'h-[min(70vh,36rem)]',
      className,
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <div className={rootClass}>
        <iframe
          key={runKey}
          className="min-h-0 w-full flex-1 border-0 bg-white"
          srcDoc={doc}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          title={t('aiChatList.htmlPreview.title')}
        />
      </div>
    )
  },
)

export default BsAiChatHtmlPreview