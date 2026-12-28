/**
 * 输入框内的 @ 提及 chip。
 *
 * 渲染规则与消息气泡一致：保留 `data-cw-mention` / `data-user-id` / `data-label`
 * 这几个 wire 属性，复制粘贴出去仍是同一种格式。
 */
import {
  IM_RICH_LABEL_ATTR,
  IM_RICH_MENTION_ATTR,
  IM_RICH_USER_ID_ATTR,
} from '@zengchaowu/shared/functions/im/imRichContentHtml'
import type { DocNodeViewProps } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import CwMessageInputInlineChip from '../chips/CwMessageInputInlineChip'
import {
  INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS,
  USER_MENTION_INNER_CLASS,
  USER_MENTION_WRAP_CLASS,
} from '../chips/chipStyles'
import { useCwImComposerAtomContext } from './context'

export function CwImMentionAtom({ node }: DocNodeViewProps) {
  const ctx = useCwImComposerAtomContext()

  const uid = String(node.attrs?.uid ?? '').trim()
  const label = String(node.attrs?.label ?? '').trim() || uid
  const inScope = ctx ? ctx.isMentionInScope(uid) : false
  const profile = ctx?.resolveMentionProfile(uid) ?? { label }
  const body = (inScope ? profile.label : label).trim()
  const displayText = body ? `@${body}` : '@'

  /** 已不在成员池里的 @ 只留文字，避免看起来仍然有效 */
  if (!inScope) return <span className="inline">{displayText}</span>

  return (
    <span
      className={USER_MENTION_WRAP_CLASS}
      data-cw-mention-wrap=""
      data-user-id={uid}
      data-label={label}
    >
      <span className={INLINE_CHIP_EDITOR_TRIGGER_WRAP_CLASS}>
        <CwMessageInputInlineChip
          innerClass={USER_MENTION_INNER_CLASS}
          text={displayText}
          innerAttrs={{
            spellCheck: 'false',
            [IM_RICH_MENTION_ATTR]: '',
            [IM_RICH_USER_ID_ATTR]: uid,
            [IM_RICH_LABEL_ATTR]: label,
          }}
        />
      </span>
    </span>
  )
}

export default CwImMentionAtom
