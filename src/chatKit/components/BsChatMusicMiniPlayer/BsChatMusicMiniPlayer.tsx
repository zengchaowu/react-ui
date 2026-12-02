import CwMediaMiniPlayer from '../../../components/CwMediaMiniPlayer/CwMediaMiniPlayer'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import type {
  BsChatMusicMiniPlayerViewActions,
  BsChatMusicMiniPlayerViewState,
} from './types'

export interface BsChatMusicMiniPlayerProps {
  state: BsChatMusicMiniPlayerViewState
  actions: BsChatMusicMiniPlayerViewActions
}

/** 音乐迷你播放条：纯视图层，播放状态与动作由宿主注入 */
export default function BsChatMusicMiniPlayer({
  state,
  actions,
}: BsChatMusicMiniPlayerProps) {
  const t = useCommonChatKitText()

  return (
    <CwMediaMiniPlayer
      visible={state.visible}
      title={state.title}
      artist={state.artist}
      coverUrl={state.coverUrl}
      playing={state.playing}
      duration={state.duration}
      position={state.position}
      syncedAt={state.syncedAt}
      openLabel={t('commonChatKit.musicMiniPlayer.openLabel')}
      onOpen={actions.open}
      onToggle={actions.toggle}
      onPrevious={actions.previous}
      onNext={actions.next}
      onClose={actions.close}
    />
  )
}