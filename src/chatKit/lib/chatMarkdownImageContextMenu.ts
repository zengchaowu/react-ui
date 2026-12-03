import type { CwChatMessageMarkdownImageContextMenuPayload } from '../../components/CwChatMessageCell/types'
import { showCwContextMenu, type CwContextMenuItem } from '../../components/CwContextMenu'
import { translateCwText } from '../../i18n'
// 副作用：注册 common / commonDisplay 域文案（本模块不在组件内，只能走 translateCwText）
import '../../i18n/domains/common'
import '../../i18n/domains/commonDisplay'
import { showMessage } from '../../utils/appMessage'
import { buildImMarkdownImageContextMenuItems } from '@zengchaowu/shared/functions/ui/imAttachmentPreviewContextMenuMaterialize'
import { isMarkdownImageContextMenuVideoPayload } from '@zengchaowu/shared/functions/im/imInlineMediaUrlVideo'
import { invokeChatAttachmentPreviewMenuAction } from '@zengchaowu/shared/functions/im/executeChatAttachmentPreviewMenuAction'
import { resolveMarkdownAttachmentPreviewFilenameHint } from '@zengchaowu/shared/functions/ui/imMarkdownAttachmentPreview'
import { resolveChatAttachmentPreviewMenuActionFeedback } from '@zengchaowu/shared/functions/ui/resolveChatAttachmentPreviewMenuActionFeedback'
import { readChatInlineAttachmentRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/chatInlineAttachmentRuntimeConfig'
import { chatAttachmentPreviewMenuHostDeps } from './chatAttachmentPreviewMenuHostDeps'

/** 对应 Vue `buildChatMarkdownImageContextMenuItems` */
export function buildChatMarkdownImageContextMenuItems(
  payload: Pick<CwChatMessageMarkdownImageContextMenuPayload, 'src' | 'alt' | 'title'>,
): CwContextMenuItem[] {
  return buildImMarkdownImageContextMenuItems(
    payload,
    isMarkdownImageContextMenuVideoPayload(payload),
  ) as CwContextMenuItem[]
}

/** 对应 Vue `handleChatMarkdownImageContextMenuSelect` */
export async function handleChatMarkdownImageContextMenuSelect(
  key: string,
  payload: Pick<
    CwChatMessageMarkdownImageContextMenuPayload,
    'src' | 'alt' | 'title' | 'message' | 'event'
  >,
): Promise<{ action: 'copy' | 'download'; ok: boolean; copyLabel?: string } | null> {
  const src = payload.src?.trim()
  if (!src) return null

  if (key === 'copy-image' || key === 'download-image' || key === 'download-video') {
    const result = await invokeChatAttachmentPreviewMenuAction(chatAttachmentPreviewMenuHostDeps, {
      key,
      src,
      filenameHint: resolveMarkdownAttachmentPreviewFilenameHint({
        alt: payload.alt,
        title: payload.title,
        key,
      }),
      contextMenuEvent: payload.event,
      chatMessageId: String(payload.message.id),
    })
    if (!result) return null
    const feedback = resolveChatAttachmentPreviewMenuActionFeedback(result, {
      copySuccessLabel: translateCwText('common.aiChatMessage.copied'),
    })
    return {
      ...result,
      copyLabel:
        result.action === 'copy' && result.ok && feedback
          ? feedback.message
          : undefined,
    }
  }

  return null
}

/** Markdown 内联图/视频右键：弹出复制/下载菜单（对应 Vue `openChatMarkdownImageContextMenu`） */
export function openChatMarkdownImageContextMenu(
  payload: CwChatMessageMarkdownImageContextMenuPayload,
): void {
  const src = payload.src?.trim()
  if (!src) return
  payload.event.preventDefault()
  payload.event.stopPropagation()

  const items = buildChatMarkdownImageContextMenuItems(payload)
  showCwContextMenu({
    x: payload.event.clientX,
    y: payload.event.clientY,
    items,
    appearance: readChatInlineAttachmentRuntimeConfig().contextMenuAppearance ?? 'glass-frosted',
    onSelect: async (key) => {
      const result = await handleChatMarkdownImageContextMenuSelect(key, payload)
      if (!result) return
      if (result.action === 'copy') {
        showMessage(
          result.ok
            ? (result.copyLabel ?? translateCwText('common.aiChatMessage.copied'))
            : translateCwText('common.aiChatMessage.copyFailed'),
          result.ok ? 'success' : 'error',
        )
        return
      }
      if (!result.ok) {
        showMessage(translateCwText('commonDisplay.attachmentPreview.downloadFailed'), 'error')
      }
    },
  })
}