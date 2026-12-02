import CwButton from '../CwButton/CwButton'
import type { CwButtonType } from '../CwButton/types'
import type { CwButtonTexts } from '@zengchaowu/ui-shared/components/CwButton/types'
import { confirmDialogBase } from '@zengchaowu/ui-shared/components/CwConfirmDialog/styles'
import { useCommonOverlayText } from '../../i18n/domains/commonOverlay'

export interface CwConfirmDialogContentProps {
  /** 正文大标题（showTitleInContent 为 true 时展示） */
  title?: string
  /** 正文内容 */
  message?: string
  confirmText?: string
  cancelText?: string
  confirmType?: CwButtonType
  cancelType?: CwButtonType
  showCancel?: boolean
  showTitleInContent?: boolean
  texts?: {
    confirmButtonTexts?: Partial<CwButtonTexts>
    cancelButtonTexts?: Partial<CwButtonTexts>
  }
  /** 点击确认 */
  onConfirm?: () => void
  /** 点击取消 */
  onCancel?: () => void
}

/**
 * CwConfirmDialogContent — 确认对话框的正文内容
 *
 * 由 showConfirmDialog() 注入 CwDynamicDialog；同时作为可独立预览的组件进设计器画布。
 * 只负责正文与按钮，标题栏由宿主（CwDynamicDialog）提供。
 */
export default function CwConfirmDialogContent({
  title,
  message,
  confirmText,
  cancelText,
  confirmType = 'primary',
  cancelType = 'default',
  showCancel = true,
  showTitleInContent = false,
  texts,
  onConfirm,
  onCancel,
}: CwConfirmDialogContentProps) {
  const t = useCommonOverlayText()

  const styles = confirmDialogBase

  const titleText = title ?? t('commonOverlay.confirmDialog.title')
  const messageText = message ?? t('commonOverlay.confirmDialog.message')
  const confirmTextResolved = confirmText ?? t('commonOverlay.shared.confirmAction')
  const cancelTextResolved = cancelText ?? t('commonOverlay.shared.cancel')

  return (
    <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col gap-4">
      <div className={styles.content}>
        {titleText && showTitleInContent ? (
          <div className={styles.title}>{titleText}</div>
        ) : null}
        {messageText ? <div className={styles.message}>{messageText}</div> : null}
      </div>
      <div className={styles.footer}>
        {showCancel ? (
          <CwButton
            type={cancelType}
            texts={texts?.cancelButtonTexts}
            onClick={() => onCancel?.()}
          >
            {cancelTextResolved}
          </CwButton>
        ) : null}
        <CwButton
          type={confirmType}
          texts={texts?.confirmButtonTexts}
          onClick={() => onConfirm?.()}
        >
          {confirmTextResolved}
        </CwButton>
      </div>
    </div>
  )
}