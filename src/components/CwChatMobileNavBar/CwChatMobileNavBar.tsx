import CwIcon from '../CwIcon/CwIcon'
import CwNavBar from '../CwNavBar/CwNavBar'
import { CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS } from '../CwNavBar'
import { chatNavBackIconName } from '@zengchaowu/shared/constants/chat/chatNavIcons'
import {
  chatMobileNavBarClass,
  chatWalletMobileNavBarClass,
} from '@zengchaowu/ui-shared/constants/chat/chatMobileNavBarStyles'
import { chatNavBarActionIconStyles } from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import type { CwChatMobileNavBarProps } from './types'

/** 移动端二级页顶栏：左侧返回 / 占位，右侧关闭或自定义操作 */
export default function CwChatMobileNavBar({
  title = '',
  backAriaLabel = '',
  leadingNav = 'back',
  surface = 'default',
  rightSlot,
  onBack,
}: CwChatMobileNavBarProps) {
  const t = useCwText()

  const leadingAriaLabel =
    backAriaLabel ||
    (leadingNav === 'close'
      ? t('commonChatShell.common.close')
      : t('commonChatShell.common.back'))

  const navBarClass =
    surface === 'container' ? chatWalletMobileNavBarClass : chatMobileNavBarClass

  return (
    <CwNavBar
      appearance="emphasized"
      titleAlign="absolute"
      bordered={false}
      title={title}
      className={navBarClass}
      leftSlot={
        leadingNav === 'back' ? (
          <button
            type="button"
            className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS}
            aria-label={leadingAriaLabel}
            onClick={() => onBack?.()}
          >
            <CwIcon
              name={chatNavBackIconName}
              prefix="icon"
              size={chatNavBarActionIconStyles.size}
              className={chatNavBarActionIconStyles.class}
            />
          </button>
        ) : (
          <span className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS} aria-hidden="true" />
        )
      }
      rightSlot={
        rightSlot != null
          ? rightSlot
          : leadingNav === 'close'
            ? (
              <button
                type="button"
                className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS}
                aria-label={t('commonChatShell.common.close')}
                onClick={() => onBack?.()}
              >
                <CwIcon
                  name="common--status--close-line"
                  prefix="icon"
                  size={chatNavBarActionIconStyles.size}
                  className={chatNavBarActionIconStyles.class}
                />
              </button>
            )
            : null
      }
    />
  )
}