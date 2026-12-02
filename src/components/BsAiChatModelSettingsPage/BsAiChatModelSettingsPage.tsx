import { CwIcon } from '../CwIcon'
import { CW_NAV_BAR_ICON_BUTTON_CLASS, CwNavBar } from '../CwNavBar'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import BsAiChatModelSettingsSheetBody from '../BsAiChatModelSettingsSheetBody/BsAiChatModelSettingsSheetBody'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatModelSettingsPageProps {
  close: () => void
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  temperature: number
  sending?: boolean
  enabledTools?: string[]
  /** 选中模型（对应 Vue `update:selectedModelId`） */
  onSelectedModelIdChange?: (value: string | null) => void
  /** 更新采样温度（对应 Vue `update:temperature`） */
  onTemperatureChange?: (value: number) => void
  /** 切换模型工具（对应 Vue `toggle-model-tool`） */
  onToggleModelTool?: (key: string) => void
}

/** 模型设置整页（窄屏走 CwNarrowStackHost push） */
export default function BsAiChatModelSettingsPage({
  close,
  models,
  selectedModelId,
  temperature,
  sending = false,
  enabledTools = [],
  onSelectedModelIdChange,
  onTemperatureChange,
  onToggleModelTool,
}: BsAiChatModelSettingsPageProps) {
  const t = useAiChatMainText()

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
        title={t('aiChatMain.modelSettings.title')}
        titleAlign="absolute"
        className="shrink-0"
        innerClass="px-1.5"
        texts={{ ariaLabel: t('aiChatMain.modelSettings.title') }}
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
      <BsAiChatModelSettingsSheetBody
        models={models}
        selectedModelId={selectedModelId}
        temperature={temperature}
        sending={sending}
        enabledTools={enabledTools}
        onSelectedModelIdChange={onSelectedModelIdChange}
        onTemperatureChange={onTemperatureChange}
        onToggleModelTool={onToggleModelTool}
      />
    </div>
  )
}