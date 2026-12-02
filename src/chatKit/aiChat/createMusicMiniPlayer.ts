import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  MediaMiniPlayerBridge,
  MediaMiniPlayerState,
} from '@zengchaowu/shared/types/mediaPlayer/miniPlayer'

/** 音乐迷你播放条状态 */
export type MusicMiniPlayerState = MediaMiniPlayerState

/** 创建音乐迷你播放条控制器所需的注入 */
export interface CreateMusicMiniPlayerDeps {
  /** 当前环境是否支持迷你播放条 */
  isAvailable: boolean
  /** 原生音乐桥；为空时只保留 UI，不接任何播放器 */
  bridge: MediaMiniPlayerBridge | null
  /** 完整音乐页是否在前台 */
  isPageVisible: () => boolean
  /** 切回完整音乐页 */
  showPage: () => void
  /** 收成小窗 */
  hidePage: () => void
}

/** 迷你播放条对外句柄（React 版） */
export interface MusicMiniPlayerController {
  state: MediaMiniPlayerState
  visible: boolean
  ensureBridge: () => void
  open: () => void
  toggle: () => void
  next: () => void
  previous: () => void
  close: () => void
}

const EMPTY_MUSIC_MINI_PLAYER_STATE: MediaMiniPlayerState = {
  title: '',
  artist: '',
  coverUrl: '',
  playing: false,
  duration: 0,
  position: 0,
  syncedAt: 0,
}

/**
 * 音乐迷你播放条控制器（React 版）。
 *
 * 与 shared `createMediaMiniPlayer` 语义一致：只做状态镜像与指令转发，
 * 音频始终由原生容器持有，这里只注入环境能力。Vue 版返回 reactive / computed，
 * React 版改为「工厂返回 hook」：deps 在模块级固定，状态由 useState 驱动。
 *
 * @param deps 原生桥、可用性与页面切换方法
 */
export function createMusicMiniPlayer(deps: CreateMusicMiniPlayerDeps) {
  return function useMusicMiniPlayer(): MusicMiniPlayerController {
    const depsRef = useRef(deps)
    depsRef.current = deps

    const [state, setState] = useState<MediaMiniPlayerState>(
      EMPTY_MUSIC_MINI_PLAYER_STATE,
    )
    const stateRef = useRef(state)
    stateRef.current = state
    /** 首次挂载时只接线一次 */
    const bridgeReadyRef = useRef(false)

    const apply = useCallback(
      (next?: Partial<MediaMiniPlayerState> | null) => {
        if (!next?.title) {
          setState(EMPTY_MUSIC_MINI_PLAYER_STATE)
          return
        }
        setState({
          title: next.title,
          artist: next.artist ?? '',
          coverUrl: next.coverUrl ?? '',
          playing: !!next.playing,
          duration: Number(next.duration) || 0,
          position: Number(next.position) || 0,
          syncedAt: Date.now(),
        })
      },
      [],
    )

    /** 首次挂载时接线：监听状态推送、最小化事件，并拉一次当前状态 */
    const ensureBridge = useCallback(() => {
      const bridge = depsRef.current.bridge
      if (!bridge || bridgeReadyRef.current) return
      bridgeReadyRef.current = true
      void Promise.resolve(bridge.onStateChange((next) => apply(next))).catch(
        () => undefined,
      )
      if (bridge.onMinimized) {
        void Promise.resolve(
          bridge.onMinimized(() => depsRef.current.hidePage()),
        ).catch(() => undefined)
      }
      void Promise.resolve(bridge.getState())
        .then((next) => apply(next))
        .catch(() => undefined)
    }, [apply])

    useEffect(() => {
      ensureBridge()
    }, [ensureBridge])

    const control = useCallback(
      (action: 'play' | 'pause' | 'next' | 'previous') => {
        const bridge = depsRef.current.bridge
        if (!bridge) return
        void Promise.resolve(bridge.mediaControl(action)).catch(() => undefined)
      },
      [],
    )

    /** 点小窗：把完整播放页滑回来（不重新加载，音频不断） */
    const open = useCallback(() => {
      const bridge = depsRef.current.bridge
      if (!bridge || !stateRef.current.title) return
      depsRef.current.showPage()
      void Promise.resolve(bridge.restore()).catch(() =>
        depsRef.current.hidePage(),
      )
    }, [])

    const toggle = useCallback(() => {
      control(stateRef.current.playing ? 'pause' : 'play')
    }, [control])

    const next = useCallback(() => {
      control('next')
    }, [control])

    const previous = useCallback(() => {
      control('previous')
    }, [control])

    /** 彻底关闭：停止播放并卸载完整播放页 */
    const close = useCallback(() => {
      const bridge = depsRef.current.bridge
      if (bridge) void Promise.resolve(bridge.close()).catch(() => undefined)
      setState(EMPTY_MUSIC_MINI_PLAYER_STATE)
    }, [])

    const visible =
      deps.isAvailable && !!state.title && !deps.isPageVisible()

    return {
      state,
      visible,
      ensureBridge,
      open,
      toggle,
      next,
      previous,
      close,
    }
  }
}