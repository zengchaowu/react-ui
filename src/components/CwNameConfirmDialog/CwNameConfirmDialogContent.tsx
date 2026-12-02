import { useState } from 'react'
import CwButton from '../CwButton/CwButton'
import CwInput from '../CwInput/CwInput'
import { nameConfirmDialogBase } from '@zengchaowu/ui-shared/components/CwNameConfirmDialog/styles'
import { defaultCwNameConfirmDialogTexts } from '@zengchaowu/ui-shared/components/CwNameConfirmDialog/texts'
import type { CwNameConfirmDialogTexts } from '@zengchaowu/ui-shared/components/CwNameConfirmDialog/types'
import { useCommonOverlayText } from '../../i18n/domains/commonOverlay'

export interface CwNameConfirmDialogContentProps {
  /** 正文说明 */
  message?: string
  /** 用户必须逐字输入的名称 */
  expectedName?: string
  confirmText?: string
  cancelText?: string
  inputPlaceholder?: string
  texts?: Partial<CwNameConfirmDialogTexts>
  /** 点击确认（仅当输入与 expectedName 完全一致时可用） */
  onConfirm?: () => void
  /** 点击取消 */
  onCancel?: () => void
}

/**
 * CwNameConfirmDialogContent — 输入型危险操作确认弹窗的正文内容
 *
 * 由 showNameConfirmDialog() 注入 CwDynamicDialog；同时作为可独立预览的组件进设计器画布。
 * 用户输入必须与 expectedName 完全一致，确认按钮才可用。
 */
export default function CwNameConfirmDialogContent({
  message = '',
  expectedName = '',
  confirmText,
  cancelText,
  inputPlaceholder,
  texts: textsProp,
  onConfirm,
  onCancel,
}: CwNameConfirmDialogContentProps) {
  const t = useCommonOverlayText()

  const styles = nameConfirmDialogBase

  const texts = {
    ...defaultCwNameConfirmDialogTexts,
    title: t('commonOverlay.nameConfirmDialog.title'),
    message: t('commonOverlay.nameConfirmDialog.message'),
    confirmText: t('commonOverlay.shared.confirmAction'),
    cancelText: t('commonOverlay.shared.cancel'),
    inputPlaceholder: t('commonOverlay.nameConfirmDialog.inputPlaceholder'),
    confirmHintBefore: t('commonOverlay.nameConfirmDialog.hintBefore'),
    confirmHintAfter: t('commonOverlay.nameConfirmDialog.hintAfter'),
    ...textsProp,
  } as typeof defaultCwNameConfirmDialogTexts

  const confirmTextResolved = confirmText ?? texts.confirmText
  const cancelTextResolved = cancelText ?? texts.cancelText
  const inputPlaceholderResolved = inputPlaceholder ?? texts.inputPlaceholder
  const confirmHintBefore = texts.confirmHintBefore
  const confirmHintAfter = texts.confirmHintAfter
  const expected = expectedName.trim()

  const [typed, setTyped] = useState('')
  const canConfirm = typed.trim().length > 0 && typed.trim() === expected

  const handleConfirm = () => {
    if (!canConfirm) return
    onConfirm?.()
  }

  return (
    <div className={styles.root}>
      <div className={styles.body}>
        {message ? <div className={styles.message}>{message}</div> : null}
        <p className={styles.hint}>
          {confirmHintBefore}
          <span className={styles.expected}>{expected}</span>
          {confirmHintAfter}
        </p>
        <CwInput
          value={typed}
          onChange={(value: string) => {
            setTyped(value)
          }}
          placeholder={inputPlaceholderResolved}
          showLabel={false}
          size="small"
          className="w-full"
        />
      </div>
      <div className={styles.footer}>
        <CwButton
          type="default"
          variant="outline"
          texts={textsProp?.cancelButtonTexts}
          onClick={() => onCancel?.()}
        >
          {cancelTextResolved}
        </CwButton>
        <CwButton
          type="danger"
          disabled={!canConfirm}
          texts={textsProp?.confirmButtonTexts}
          onClick={handleConfirm}
        >
          {confirmTextResolved}
        </CwButton>
      </div>
    </div>
  )
}