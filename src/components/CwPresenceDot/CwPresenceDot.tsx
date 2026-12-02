import type { CwPresenceDotProps } from './types'
import { useCommonLayoutText } from '../../i18n/domains/commonLayout'

export function CwPresenceDot({
  online,
  size = 'sm',
  title = '',
  ringClass = 'border-[var(--bg-color-container)]',
  className,
  ...rest
}: CwPresenceDotProps) {
  const t = useCommonLayoutText()

  const statusTitle = title.trim()
    ? title.trim()
    : online
      ? t('commonLayout.presenceDot.online')
      : t('commonLayout.presenceDot.offline')

  const rootClassList = [
    'box-border block shrink-0 rounded-full border-2',
    ringClass,
    size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2',
    online ? 'bg-[var(--success-color-6)]' : 'bg-[var(--text-color-placeholder)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      {...rest}
      className={rootClassList}
      title={statusTitle}
      aria-label={statusTitle}
      role="img"
    />
  )
}

export default CwPresenceDot