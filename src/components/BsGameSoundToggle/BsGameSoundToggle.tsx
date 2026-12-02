import { useGameText } from '../../i18n/domains/game'
import { CwIcon } from '../CwIcon'
import { gameSoundToggleBase } from './styles'
import type { BsGameSoundToggleProps } from './types'

/**
 * 声音开关：浮动圆形按钮，静音画静音图标、有声画音量图标。
 * 定位不写死，由机台容器用 --gst-* 变量控制。
 */
export default function BsGameSoundToggle({
  muted,
  onToggle,
}: BsGameSoundToggleProps) {
  const t = useGameText()

  const label = muted ? t('game.soundToggle.on') : t('game.soundToggle.off')
  const icon = muted
    ? 'common--media--volume-mute-line'
    : 'common--media--volume-high-line'

  return (
    <button
      type="button"
      className={[gameSoundToggleBase.root, muted ? gameSoundToggleBase.off : '']
        .filter(Boolean)
        .join(' ')}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation()
        onToggle?.()
      }}
    >
      <CwIcon name={icon} size={1.08} aria-hidden="true" />
    </button>
  )
}