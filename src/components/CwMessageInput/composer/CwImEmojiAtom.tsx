/**
 * 输入框内的图片表情 atom。
 *
 * 与 NodeView 时代一致：外层保留 `data-emoji` 与 `cw-emoji-wrap`，
 * 内层是懒加载的 EmojiOne 图片，复制粘贴出去仍是 `span[data-emoji]` 格式。
 */
import type { DocNodeViewProps } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import CwViewportImg from '../../CwViewportImg/CwViewportImg'
import { EMOJI_WRAP_CLASS } from '../chips/chipStyles'
import {
  CW_INLINE_EMOJI_IMG_CLASS,
  getEmojionePngUrl,
} from '@zengchaowu/ui-shared/utils/emojioneEmoji'
import { useCwImComposerAtomContext } from './context'

const EMOJI_NODE_IMG_CLASS = `cw-emoji shrink-0 object-contain ${CW_INLINE_EMOJI_IMG_CLASS}`

export function CwImEmojiAtom({ node }: DocNodeViewProps) {
  const ctx = useCwImComposerAtomContext()

  const glyph = String(node.attrs?.alt ?? node.attrs?.['data-emoji'] ?? '').trim()
  const fromAttr = String(node.attrs?.src ?? '').trim()
  const src = fromAttr
    ? fromAttr
    : glyph
      ? getEmojionePngUrl(glyph, ctx?.publicAssetBaseUrl || undefined) ?? ''
      : ''

  return (
    <span className={EMOJI_WRAP_CLASS}>
      <CwViewportImg
        src={src}
        alt={glyph}
        data-emoji={glyph}
        className={EMOJI_NODE_IMG_CLASS}
      />
    </span>
  )
}

export default CwImEmojiAtom
