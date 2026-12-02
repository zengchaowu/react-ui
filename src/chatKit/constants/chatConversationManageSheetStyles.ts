import { APP_OVERLAY_SAFE_RIGHT_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CW_OVERLAY_RIGHT_PANEL_SHEET_BODY_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import type { CwDynamicSheetConfig } from '../../components/CwDynamicSheet/types'

const overlayElectronNoDragClass =
  '[-webkit-app-region:no-drag] [app-region:no-drag]'

/** PC 会话设置右滑面板宽度（默认 overlay-panel 为 375px，此处略窄） */
const chatConversationManageSheetWidthClass =
  'w-[min(20rem,90vw)] max-w-[min(20rem,90vw)]'

/** PC / Electron 打开会话设置时传给 showDynamicSheet 的 config */
export const chatConversationManageSheetConfig: CwDynamicSheetConfig = {
  direction: 'right',
  closeOnClickOutside: true,
  bodyPadding: false,
  contentShell: 'rightPanel',
  content: {
    class: [
      chatConversationManageSheetWidthClass,
      APP_OVERLAY_SAFE_RIGHT_CLASS,
      overlayElectronNoDragClass,
    ].join(' '),
  },
  body: { class: CW_OVERLAY_RIGHT_PANEL_SHEET_BODY_CLASS },
}