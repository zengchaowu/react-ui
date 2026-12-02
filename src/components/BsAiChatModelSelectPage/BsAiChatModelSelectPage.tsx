import { CwCell, CwCellGroup } from '../CwCell'
import { CwDiv } from '../CwDiv'
import { CwIcon } from '../CwIcon'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatModelSelectPageProps {
  close: () => void
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  sending?: boolean
  /** 选中模型（对应 Vue `update:selectedModelId`） */
  onSelectedModelIdChange?: (value: string | null) => void
}

/** 模型选择整页（窄屏走 CwNarrowStackHost push） */
export default function BsAiChatModelSelectPage({
  close,
  models,
  selectedModelId,
  sending = false,
  onSelectedModelIdChange,
}: BsAiChatModelSelectPageProps) {
  const t = useAiChatMainText()

  function isSelected(id: string) {
    return selectedModelId === id
  }

  function onPick(id: string) {
    if (sending) return
    if (id !== selectedModelId) {
      onSelectedModelIdChange?.(id)
    }
    close()
  }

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
        title={t('aiChatMain.modelSelect.title')}
        titleAlign="absolute"
        className="shrink-0"
        innerClass="px-1.5"
        texts={{ ariaLabel: t('aiChatMain.modelSelect.title') }}
        leftSlot={
          <button
            type="button"
            className={CW_NAV_BAR_ICON_BUTTON_CLASS}
            aria-label={t('aiChatMain.common.back')}
            onClick={close}
          >
            <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
          </button>
        }
      />
      <CwDiv className="min-h-0 w-full flex-1">
        <CwCellGroup
          appearance="fullWidth"
          className="[&_.cw-cell]:[font-size:var(--font-size-body)]"
        >
          {models.map((model) => (
            <CwCell
              key={model.id}
              title={model.display_name}
              clickable={!sending}
              showArrow={false}
              onClick={() => onPick(model.id)}
              rightSlot={
                isSelected(model.id) ? (
                  <CwIcon
                    name="common--status--select-line"
                    prefix="icon"
                    className="shrink-0 text-[var(--brand-color-6)]"
                    size={1.125}
                  />
                ) : null
              }
            />
          ))}
        </CwCellGroup>
      </CwDiv>
    </div>
  )
}