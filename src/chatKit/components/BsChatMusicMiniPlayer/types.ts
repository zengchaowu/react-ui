/**
 * BsChatMusicMiniPlayer 的视图状态契约（与 vue-ui 同名类型逐字段对齐）。
 */
export interface BsChatMusicMiniPlayerViewState {
  /** 是否展示迷你播放条 */
  visible: boolean
  title: string
  artist: string
  coverUrl: string
  playing: boolean
  /** 秒 */
  duration: number
  /** 秒 */
  position: number
  /** 状态到达时间（ms），用于两次上报之间插值进度 */
  syncedAt: number
}

/**
 * BsChatMusicMiniPlayer 的视图动作契约。
 */
export interface BsChatMusicMiniPlayerViewActions {
  /** 打开完整音乐页 */
  open: () => void
  /** 播放 / 暂停 */
  toggle: () => void
  /** 上一首 */
  previous: () => void
  /** 下一首 */
  next: () => void
  /** 彻底关闭 */
  close: () => void
}