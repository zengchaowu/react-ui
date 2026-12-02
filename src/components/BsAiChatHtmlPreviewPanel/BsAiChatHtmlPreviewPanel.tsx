import { useRef } from 'react'
import { CwIcon } from '../CwIcon'
import BsAiChatHtmlPreview, {
  type BsAiChatHtmlPreviewHandle,
} from '../BsAiChatHtmlPreview/BsAiChatHtmlPreview'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatHtmlPreviewPanelProps {
  /** HTML 源码（打开预览时取的消息快照） */
  code: string
  /** 关闭（对应 Vue `@close`） */
  onClose: () => void
}

const previewHeaderBtnClass = [
  'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0',
  'text-[var(--text-color-secondary)] outline-none',
  'hover:text-[var(--text-color-primary)]',
  'focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)]',
].join(' ')

/** 桌面端右侧 HTML 预览栏（分栏内嵌，非浮层） */
export function BsAiChatHtmlPreviewPanel({
  code,
  onClose,
}: BsAiChatHtmlPreviewPanelProps) {
  const t = useAiChatListText()
  const previewRef = useRef<BsAiChatHtmlPreviewHandle | null>(null)

  return (
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-color-container)]">
      <header className="box-border flex shrink-0 items-center gap-2 border-b border-[var(--border-color)] px-3 py-2">
        <span className="min-w-0 truncate text-sm font-medium text-[var(--text-color-primary)]">
          {t('aiChatList.htmlPreview.title')}
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className={previewHeaderBtnClass}
            aria-label={t('aiChatList.htmlPreview.rerun')}
            title={t('aiChatList.htmlPreview.rerun')}
            onClick={() => previewRef.current?.rerun()}
          >
            <CwIcon name="common--action--refresh-line" prefix="icon" size={1} />
          </button>
          <button
            type="button"
            className={previewHeaderBtnClass}
            aria-label={t('aiChatList.htmlPreview.copyCode')}
            title={t('aiChatList.htmlPreview.copyCode')}
            onClick={() => previewRef.current?.copyCode()}
          >
            <CwIcon name="common--action--copy-line" prefix="icon" size={1} />
          </button>
          <button
            type="button"
            className={previewHeaderBtnClass}
            aria-label={t('aiChatList.htmlPreview.close')}
            title={t('aiChatList.htmlPreview.close')}
            onClick={onClose}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={1} />
          </button>
        </div>
      </header>
      <BsAiChatHtmlPreview
        ref={previewRef}
        code={code}
        fill
        className="min-h-0 flex-1"
      />
    </aside>
  )
}

export default BsAiChatHtmlPreviewPanel