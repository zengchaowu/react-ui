/**
 * 桌面顶栏工具栏项解析：需要时把「添加附件」入口插到表情按钮之后。
 */
import type { CwChatToolbarItemConfig } from '../../CwChatToolbar/types'

export interface ResolveComposerToolbarItemsOptions {
  toolbarItems: CwChatToolbarItemConfig[]
  /** 是否注入待传附件入口 */
  injectPendingAttachment: boolean
  pendingAttachmentKey: string
  pendingAttachmentLabel: string
  /** 待传附件入口的文件类型过滤 */
  attachmentAccept?: string
}

export function resolveComposerToolbarItems(
  options: ResolveComposerToolbarItemsOptions,
): CwChatToolbarItemConfig[] {
  const {
    toolbarItems,
    injectPendingAttachment,
    pendingAttachmentKey,
    pendingAttachmentLabel,
    attachmentAccept,
  } = options
  const list = [...toolbarItems]
  if (!injectPendingAttachment) return list
  if (list.some((i) => i.key === pendingAttachmentKey)) return list
  const item: CwChatToolbarItemConfig = {
    key: pendingAttachmentKey,
    label: pendingAttachmentLabel,
    icon: 'common--action--link-line',
    action: {
      type: 'open-file-picker',
      accept: attachmentAccept ?? '*/*',
    },
  }
  const emojiIdx = list.findIndex((i) => i.key === 'emoji')
  if (emojiIdx >= 0) list.splice(emojiIdx + 1, 0, item)
  else list.unshift(item)
  return list
}