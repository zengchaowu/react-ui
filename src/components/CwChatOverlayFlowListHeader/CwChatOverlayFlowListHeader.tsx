import {
  CW_OVERLAY_ELECTRON_NO_DRAG_CLASS,
  CW_OVERLAY_HEADER_BAR_CLASS,
} from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import { chatDialogSectionTitleClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { chatOverlayDialogSurfaceClass } from '@zengchaowu/ui-shared/constants/chat/chatOverlayDialog'
import {
  CW_OVERLAY_ICON_CLOSE_ICON_CLASS,
  CW_OVERLAY_ICON_CLOSE_SIZE,
  overlayDialogCloseButtonClass,
} from '../../utils/overlayIconCloseButton'
import CwButton from '../CwButton/CwButton'
import CwIcon from '../CwIcon/CwIcon'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import type { CwChatOverlayFlowListHeaderProps } from './types'

const headerBarClass = [
  CW_OVERLAY_HEADER_BAR_CLASS,
  CW_OVERLAY_ELECTRON_NO_DRAG_CLASS,
  chatOverlayDialogSurfaceClass,
].join(' ')

const closeButtonClass = overlayDialogCloseButtonClass()

/** overlay 二级流程列表页顶栏：标题 + 右上角关闭 */
export default function CwChatOverlayFlowListHeader({
  title,
  onClose,
}: CwChatOverlayFlowListHeaderProps) {
  const t = useCwText()

  return (
    <div className={headerBarClass}>
      <div className={chatDialogSectionTitleClass}>{title}</div>
      <CwButton
        shape="circle"
        variant="text"
        appearance="overlay-icon"
        className={closeButtonClass}
        texts={{ label: t('commonChatShell.common.close') }}
        onClick={() => onClose?.()}
      >
        <CwIcon
          name="common--status--close-line"
          size={CW_OVERLAY_ICON_CLOSE_SIZE}
          className={CW_OVERLAY_ICON_CLOSE_ICON_CLASS}
        />
      </CwButton>
    </div>
  )
}