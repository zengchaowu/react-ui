import { showCwToast } from '../../../components/CwToast'
import { translateCwText } from '../../../i18n'
// 副作用：注册 commonChatKit 域文案（本模块不在组件内，只能走 translateCwText）
import '../../../i18n/domains/commonChatKit'
import { chatRevealLocalFile } from './chatRevealLocalFile'

export const CW_CHAT_TOAST_OPEN_DOWNLOADED_FILE = 'cw-chat:open-downloaded-file'

type ChatDownloadCompleteToastNode =
  | { type: 'text'; text: string }
  | { type: 'link'; href: string; text: string }

function buildChatDownloadCompleteToastDsl(): ChatDownloadCompleteToastNode[] {
  return [
    { type: 'text', text: `${translateCwText('commonChatKit.download.complete')} · ` },
    {
      type: 'link',
      href: CW_CHAT_TOAST_OPEN_DOWNLOADED_FILE,
      text: translateCwText('commonChatKit.download.open'),
    },
  ]
}

/** Electron 下载完成后展示 Toast，点击「打开」在文件夹中显示 */
export function showChatDownloadCompleteToast(filePath: string): void {
  const path = filePath.trim()
  if (!path) return
  showCwToast({
    dsl: buildChatDownloadCompleteToastDsl(),
    type: 'success',
    duration: 2500,
    onLinkClick: (href) => {
      if (href === CW_CHAT_TOAST_OPEN_DOWNLOADED_FILE) {
        void chatRevealLocalFile(path)
      }
    },
  })
}