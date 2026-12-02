import { createElement } from 'react'
import {
  CW_OVERLAY_HEADER_TITLE_CLASS,
  CW_OVERLAY_RIGHT_PANEL_SHEET_BODY_CLASS,
} from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import BsAiChatModelSettingsPage from '../BsAiChatModelSettingsPage/BsAiChatModelSettingsPage'
import BsAiChatModelSettingsSheetBody from '../BsAiChatModelSettingsSheetBody/BsAiChatModelSettingsSheetBody'
import { showDynamicSheet } from '../CwDynamicSheet/showDynamicSheet'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 aiChatMain 文案，translateCwText 才能取到
import '../../i18n/domains/aiChatMain'

/** 打开模型设置：窄屏推站内页，宽屏右侧面板 sheet */
export function openAiChatModelSettingsSheet(opts: {
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  temperature: number
  sending: boolean
  enabledTools: string[]
  onSelectModel: (id: string | null) => void
  onUpdateTemperature: (value: number) => void
  onToggleTool: (key: string) => void
}): { promise: Promise<'close' | 'cancel'>; close: () => void } {
  const stacked = tryPushCwNarrowStackPage(
    BsAiChatModelSettingsPage as unknown as Parameters<
      typeof tryPushCwNarrowStackPage
    >[0],
    {
      models: opts.models,
      selectedModelId: opts.selectedModelId,
      temperature: opts.temperature,
      sending: opts.sending,
      enabledTools: opts.enabledTools,
      onSelectedModelIdChange: opts.onSelectModel,
      onTemperatureChange: opts.onUpdateTemperature,
      onToggleModelTool: opts.onToggleTool,
    },
  )
  if (stacked) return { promise: stacked.promise, close: stacked.close }

  let activeClose: (() => void) | null = null

  function closeSheet() {
    activeClose?.()
    activeClose = null
  }

  const { promise, close } = showDynamicSheet({
    component: createElement(BsAiChatModelSettingsSheetBody, {
      models: opts.models,
      selectedModelId: opts.selectedModelId,
      temperature: opts.temperature,
      sending: opts.sending,
      enabledTools: opts.enabledTools,
      onSelectedModelIdChange: opts.onSelectModel,
      onTemperatureChange: opts.onUpdateTemperature,
      onToggleModelTool: opts.onToggleTool,
    }),
    config: {
      direction: 'right',
      contentShell: 'rightPanel',
      closeOnClickOutside: true,
      bodyPadding: false,
      header: createElement(
        'div',
        { className: CW_OVERLAY_HEADER_TITLE_CLASS },
        translateCwText('aiChatMain.modelSettings.title'),
      ),
      content: {
        class: 'w-full max-w-full',
      },
      body: {
        class: CW_OVERLAY_RIGHT_PANEL_SHEET_BODY_CLASS,
      },
    },
  })

  activeClose = close
  return { promise, close: closeSheet }
}