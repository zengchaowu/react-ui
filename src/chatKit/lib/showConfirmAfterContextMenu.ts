import { showConfirmDialog } from '../../components/CwConfirmDialog/showConfirmDialog'
import type { CwConfirmDialogOptions } from '../../components/CwConfirmDialog/types'

/**
 * 从右键菜单再打开确认框时，先让菜单/popup 收起并等一帧再打开，
 * 避免与遮罩/焦点冲突（对应 vue `showConfirmAfterContextMenu`）。
 */
export async function showConfirmAfterContextMenu(options: CwConfirmDialogOptions = {}) {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      window.setTimeout(resolve, 0)
    })
  })
  return showConfirmDialog(options)
}