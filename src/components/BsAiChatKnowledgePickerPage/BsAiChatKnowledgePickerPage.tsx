import { CwIcon } from '../CwIcon'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import type { KnowledgeCollection } from './types'
import { BsAiChatKnowledgePickerSheetBody } from '../BsAiChatKnowledgePickerSheetBody'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatKnowledgePickerPageProps {
  close: () => void
  collections: KnowledgeCollection[]
  selectedCollectionIds: string[]
  onConfirm: (ids: string[]) => void
}

/** 知识库选择整页（窄屏走 CwNarrowStackHost push） */
export function BsAiChatKnowledgePickerPage({
  close,
  collections,
  selectedCollectionIds,
  onConfirm,
}: BsAiChatKnowledgePickerPageProps) {
  const t = useAiChatListText()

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
        title={t('aiChatList.knowledge.selectTitle')}
        titleAlign="absolute"
        className="shrink-0"
        innerClass="px-1.5"
        texts={{ ariaLabel: t('aiChatList.knowledge.selectTitle') }}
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
      <BsAiChatKnowledgePickerSheetBody
        collections={collections}
        selectedCollectionIds={selectedCollectionIds}
        close={close}
        onConfirm={onConfirm}
      />
    </div>
  )
}

export default BsAiChatKnowledgePickerPage