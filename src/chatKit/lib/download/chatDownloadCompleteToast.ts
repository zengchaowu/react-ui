import { showCwToast } from '../../../components/CwToast'
import { chatRevealLocalFile } from './chatRevealLocalFile'

export const CW_CHAT_TOAST_OPEN_DOWNLOADED_FILE = 'cw-chat:open-downloaded-file'

type ChatDownloadCompleteToastNode =
  | { type: 'text'; text: string }
  | { type: 'link'; href: string; text: string }

function buildChatDownloadCompleteToastDsl(): ChatDownloadCompleteToastNode[] {
  return [
    { type: 'text', text: '下载完成 · ' },
    {
      type: 'link',
      href: CW_CHAT_TOAST_OPEN_DOWNLOADED_FILE,
      text: '打开',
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