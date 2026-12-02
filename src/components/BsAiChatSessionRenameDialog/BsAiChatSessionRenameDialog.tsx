import { useState } from 'react'
import { CwButton } from '../CwButton'
import { CwInput } from '../CwInput'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSessionRenameDialogProps {
  initialTitle: string
  close: () => void
  /** 返回下一步标题（宿主负责提交） */
  onConfirm: (title: string) => void
}

/** 会话重命名弹窗内容 */
export default function BsAiChatSessionRenameDialog({
  initialTitle,
  close,
  onConfirm,
}: BsAiChatSessionRenameDialogProps) {
  const t = useAiChatListText()

  const [title, setTitle] = useState(initialTitle)
  const [submitting, setSubmitting] = useState(false)

  function onConfirmClick() {
    const next = title.trim()
    if (!next || submitting) return
    setSubmitting(true)
    onConfirm(next)
  }

  return (
    <div className="flex flex-col gap-4 px-1 py-1">
      <CwInput
        value={title}
        onChange={setTitle}
        label={t('aiChatList.rename.label')}
        placeholder={t('aiChatList.rename.placeholder')}
        clearable
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          onConfirmClick()
        }}
      />
      <div className="flex justify-end gap-2">
        <CwButton type="default" disabled={submitting} onClick={close}>
          {t('aiChatList.common.cancel')}
        </CwButton>
        <CwButton type="primary" loading={submitting} onClick={onConfirmClick}>
          {t('aiChatList.common.confirm')}
        </CwButton>
      </div>
    </div>
  )
}