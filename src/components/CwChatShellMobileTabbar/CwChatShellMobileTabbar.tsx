import type { HTMLAttributes } from 'react'
import CwTabbar from '../CwTabbar/CwTabbar'
import CwChatShellTabIcon from '../CwChatShellTabIcon/CwChatShellTabIcon'
import type { CwChatShellMobileTabbarProps, CwChatShellTabItem } from './types'
import { chatShellMobileTabbarBase } from '@zengchaowu/ui-shared/components/CwChatShell/styles'
import { defaultCwChatShellMobileTabbarTexts } from '@zengchaowu/ui-shared/components/CwChatShell/texts'
import {
  CW_CHAT_SHELL_MINE_AVATAR_SIZE,
  CW_CHAT_SHELL_MOBILE_TABBAR_TOOLTIP_OFFSET,
  CW_CHAT_SHELL_TOOLTIP_SHOW_DELAY_MS,
} from '@zengchaowu/ui-shared/components/CwChatShell/constants'
import { useSharedUiText as useCwText } from '../../i18n/domains/sharedUi'

export interface CwChatShellMobileTabbarComponentProps
  extends CwChatShellMobileTabbarProps,
    Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children' | 'onChange'> {}

/** 窄屏壳层底部 Tabbar：CwTabbar（横向 bottom-bar）+ 「我的」头像项 */
export default function CwChatShellMobileTabbar({
  value,
  items,
  disabled = false,
  readonly = false,
  tooltipShowDelay = CW_CHAT_SHELL_TOOLTIP_SHOW_DELAY_MS,
  tooltipOffset = CW_CHAT_SHELL_MOBILE_TABBAR_TOOLTIP_OFFSET,
  texts: textsProp,
  className,
  itemIconSlot,
  onUpdateModelValue,
  onChange,
  ...rest
}: CwChatShellMobileTabbarComponentProps) {
  const t = useCwText()

  const texts = {
    ...defaultCwChatShellMobileTabbarTexts,
    tabbarLabel: t('sharedUi.chatShell.tabbarLabel'),
    ...(textsProp ?? {}),
  }

  function onTabbarUpdate(key: string) {
    onUpdateModelValue?.(key)
  }

  function onTabbarChange(key: string, item: CwChatShellTabItem) {
    onChange?.(key, item)
  }

  return (
    <div
      {...rest}
      className={[chatShellMobileTabbarBase.root, className].filter(Boolean).join(' ')}
    >
      <CwTabbar
        value={value}
        appearance="bottom-bar"
        showTopDivider={false}
        size="md"
        items={items}
        disabled={disabled}
        readonly={readonly}
        tooltipShowDelay={tooltipShowDelay}
        tooltipOffset={tooltipOffset}
        texts={{ tabbarLabel: texts.tabbarLabel }}
        onUpdateModelValue={onTabbarUpdate}
        onChange={onTabbarChange}
        itemIconSlot={(slotProps) =>
          itemIconSlot ? (
            itemIconSlot({
              ...slotProps,
              item: slotProps.item as CwChatShellTabItem,
            })
          ) : (
            <CwChatShellTabIcon
              item={slotProps.item as CwChatShellTabItem}
              active={slotProps.active}
              iconStyles={slotProps.iconStyles}
              mineAvatarSize={CW_CHAT_SHELL_MINE_AVATAR_SIZE}
            />
          )
        }
      />
    </div>
  )
}