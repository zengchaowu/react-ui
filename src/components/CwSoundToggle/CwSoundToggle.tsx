import { useMemo } from 'react'
import type { FocusEvent } from 'react'
import { CwIcon } from '../CwIcon'
import type { CwSoundToggleProps } from './types'
import { soundToggleBase } from './styles'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwSoundToggle/texts'
import { useBrowserFocusVisible } from '../../hooks/useBrowserFocusVisible'

const ICON_ON = 'common--media--volume-high-line'
const ICON_MUTED = 'common--media--volume-mute-line'

export function CwSoundToggle({
  value = false,
  disabled = false,
  size = 'medium',
  texts: textsProp,
  className,
  onChange,
  onFocus,
  onBlur,
  ...rest
}: CwSoundToggleProps) {
  const styles = soundToggleBase
  const texts = useMemo(() => ({ ...defaultTexts, ...(textsProp ?? {}) }), [textsProp])

  const muted = !!value
  const label = muted ? texts.unmuteLabel : texts.muteLabel

  const sizeClassMap = {
    small: styles.sizeSmall,
    medium: styles.sizeMedium,
    large: styles.sizeLarge,
  }
  const sizeClass = sizeClassMap[size ?? 'medium']

  const iconSizeMap = { small: 1, medium: 1.25, large: 1.5 } as const
  const iconSize = iconSizeMap[size ?? 'medium']

  const {
    isFocusVisible,
    handleFocus: handleFocusVisibleFocus,
    handleBlur: handleFocusVisibleBlur,
  } = useBrowserFocusVisible()

  const rootClassList = [
    styles.root,
    sizeClass,
    disabled
      ? styles.rootDisabled
      : muted
        ? styles.rootMuted
        : styles.rootNormal,
    isFocusVisible && !disabled ? styles.rootFocused : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  function handleFocus(event: FocusEvent<HTMLButtonElement>) {
    if (disabled) return
    handleFocusVisibleFocus()
    onFocus?.(event)
  }

  function handleBlur(event: FocusEvent<HTMLButtonElement>) {
    handleFocusVisibleBlur()
    onBlur?.(event)
  }

  function handleClick() {
    if (disabled) return
    const next = !muted
    onChange?.(next)
  }

  return (
    <button
      {...rest}
      type="button"
      className={rootClassList}
      aria-label={label}
      title={label}
      aria-pressed={muted}
      disabled={disabled}
      onClick={handleClick}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <CwIcon
        name={muted ? ICON_MUTED : ICON_ON}
        size={iconSize}
        className={styles.icon}
        aria-hidden="true"
      />
    </button>
  )
}

export default CwSoundToggle