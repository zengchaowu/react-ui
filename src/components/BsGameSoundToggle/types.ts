/** 声音开关属性 */
export interface BsGameSoundToggleProps {
  /** 是否静音 */
  muted: boolean
  /** 切换声音回调（Vue `toggle`） */
  onToggle?: () => void
}

/** 声音开关事件 */
export interface BsGameSoundToggleEmits {
  /** 切换声音 */
  onToggle?: () => void
}