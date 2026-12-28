/**
 * 输入框行内 atom 的视图登记（React 端）。
 *
 * 文档树渲染只按节点类型查注册表（见 `BsDocumentEditor/nodeViews`），
 * 这里把输入框的四种 atom 一次性登记进去，宿主组件不需要再写渲染分支。
 */
import {
  DOC_COMPOSER_EMOJI_NODE,
  DOC_COMPOSER_FILE_NODE,
  DOC_COMPOSER_IMAGE_NODE,
  DOC_COMPOSER_MENTION_NODE,
} from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { registerDocAtomView } from '../../BsDocumentEditor/nodeViews'
import CwImMentionAtom from './CwImMentionAtom'
import CwImFileRefAtom from './CwImFileRefAtom'
import CwImImageClipAtom from './CwImImageClipAtom'
import CwImEmojiAtom from './CwImEmojiAtom'

/** 登记输入框 atom 视图；重复调用幂等 */
export function registerCwImComposerAtomViews(): void {
  registerDocAtomView(DOC_COMPOSER_MENTION_NODE, { component: CwImMentionAtom })
  registerDocAtomView(DOC_COMPOSER_FILE_NODE, { component: CwImFileRefAtom })
  registerDocAtomView(DOC_COMPOSER_IMAGE_NODE, { component: CwImImageClipAtom })
  registerDocAtomView(DOC_COMPOSER_EMOJI_NODE, { component: CwImEmojiAtom })
}
