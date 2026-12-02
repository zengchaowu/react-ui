import { CwIcon } from '../CwIcon'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import type { ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import { BsAiChatKnowledgeDocumentPreviewBody } from '../BsAiChatKnowledgeDocumentPreviewBody'
import type { KnowledgeDocument } from './types'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatKnowledgeDocumentPreviewPageProps {
  close: () => void
  source: ChatMessageKnowledgeSource
  fetchDocument: (documentId: string) => Promise<KnowledgeDocument>
  fetchFull?: boolean
}

/** 知识库文档预览全屏页（窄屏走 CwNarrowStackHost push） */
export function BsAiChatKnowledgeDocumentPreviewPage({
  close,
  source,
  fetchDocument,
  fetchFull,
}: BsAiChatKnowledgeDocumentPreviewPageProps) {
  const t = useAiChatListText()
  const title =
    String(source.title ?? '').trim() || t('aiChatList.knowledge.pageTitle')

  return (
    <div
      className={[
        'flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-color-container)]',
        APP_OVERLAY_SAFE_TOP_CLASS,
        APP_OVERLAY_SAFE_BOTTOM_CLASS,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CwNavBar
        appearance="full-width"
        bordered={false}
        title={title}
        titleAlign="absolute"
        className="shrink-0"
        innerClass="px-1.5"
        texts={{ ariaLabel: title }}
        leftSlot={
          <button
            type="button"
            className={CW_NAV_BAR_ICON_BUTTON_CLASS}
            aria-label={t('aiChatList.common.back')}
            onClick={close}
          >
            <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
          </button>
        }
      />
      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <BsAiChatKnowledgeDocumentPreviewBody
          fill
          source={source}
          fetchDocument={fetchDocument}
          fetchFull={fetchFull}
        />
      </div>
    </div>
  )
}

export default BsAiChatKnowledgeDocumentPreviewPage