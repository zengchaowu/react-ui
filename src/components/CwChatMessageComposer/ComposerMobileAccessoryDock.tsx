import CwChatToolbarExpressionPanel from '../CwChatToolbar/CwChatToolbarExpressionPanel'
import CwChatToolbarEmojiPanel from '../CwChatToolbar/CwChatToolbarEmojiPanel'
import CwChatMessageComposerMobileMorePanel from './CwChatMessageComposerMobileMorePanel'
import type { CwChatStickerPackItem } from '../CwChatToolbar/types'
import type { CwChatToolbarTexts } from '@zengchaowu/ui-shared/components/CwChatToolbar/types'
import type {
  CwChatMessageComposerMobileAccessoryPanel,
  CwChatMessageComposerMobileMoreItem,
} from '@zengchaowu/ui-shared/components/CwChatMessageComposer/types'

export interface ComposerMobileAccessoryDockProps {
  /** `none` 时不挂载任何面板 */
  panel: CwChatMessageComposerMobileAccessoryPanel
  dockClassName?: string
  dockInnerClassName?: string
  stickerPacks?: CwChatStickerPackItem[]
  texts: Partial<CwChatToolbarTexts>
  moreItems: CwChatMessageComposerMobileMoreItem[]
  onEmojiPick: (emoji: string) => void
  onStickerPick: (payload: import('../CwChatToolbar/types').CwChatStickerPickPayload) => void
  onMoreSelect: (toolKey: string) => void
}

/**
 * 移动端底栏下方的表情 / 更多面板容器。
 * 有表情包时优先给「表情包」面板，否则退回系统 emoji 面板。
 */
export function ComposerMobileAccessoryDock({
  panel,
  dockClassName,
  dockInnerClassName,
  stickerPacks,
  texts,
  moreItems,
  onEmojiPick,
  onStickerPick,
  onMoreSelect,
}: ComposerMobileAccessoryDockProps) {
  if (panel === 'none') return null
  return (
    <div className={dockClassName}>
      <div className={dockInnerClassName}>
        {panel === 'emoji' && (stickerPacks?.length ?? 0) > 0 ? (
          <CwChatToolbarExpressionPanel
            variant="mobileDock"
            stickerPacks={stickerPacks}
            texts={texts}
            onEmojiPick={onEmojiPick}
            onStickerPick={onStickerPick}
          />
        ) : panel === 'emoji' ? (
          <CwChatToolbarEmojiPanel
            variant="mobileDock"
            showCategories={false}
            texts={texts}
            onPick={onEmojiPick}
          />
        ) : (
          <CwChatMessageComposerMobileMorePanel items={moreItems} onSelect={onMoreSelect} />
        )}
      </div>
    </div>
  )
}

export default ComposerMobileAccessoryDock