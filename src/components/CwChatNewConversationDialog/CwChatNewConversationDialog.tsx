import { useState } from 'react'
import { CwInput } from '../CwInput'
import { CwButton } from '../CwButton'
import { CwIcon } from '../CwIcon'
import { showApiError, showMessage } from '../../utils/appMessage'
import {
  chatDialogFooterActionsWrapClass,
  chatDialogFormWithFooterRootClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import type { CwChatNewConversationDialogProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

/** 新建会话弹窗：输入对端用户 id / 手机号后创建 */
export default function CwChatNewConversationDialog({
  onSubmit,
  close,
}: CwChatNewConversationDialogProps) {
  const t = useCwText()

  const [peerUserId, setPeerUserId] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit() {
    const id = peerUserId.trim()
    if (!id) {
      showMessage(t('commonChatShell.newConversation.emptyId'), 'warning')
      return
    }
    const me = getAuthSub()
    if (me && id === me) {
      showMessage(t('commonChatShell.newConversation.self'), 'warning')
      return
    }
    setSubmitting(true)
    try {
      const ok = await onSubmit(id)
      if (ok) close()
    } catch (e) {
      showApiError(e)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={chatDialogFormWithFooterRootClass}>
      <CwInput
        value={peerUserId}
        placeholder={t('commonChatShell.newConversation.peerPlaceholder')}
        clearable
        className="w-full"
        iconSlot={
          <CwIcon
            name="common--user--user-line"
            prefix="icon"
            size={1}
            className="text-[var(--text-color-secondary)]"
          />
        }
        onChange={(value) => setPeerUserId(value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          void handleSubmit()
        }}
      />

      <div className={['shrink-0', chatDialogFooterActionsWrapClass].join(' ')}>
        <CwButton
          type="default"
          variant="outline"
          size="medium"
          disabled={submitting}
          onClick={() => close()}
        >
          {t('commonChatShell.common.cancel')}
        </CwButton>
        <CwButton
          type="primary"
          size="medium"
          loading={submitting}
          onClick={() => {
            void handleSubmit()
          }}
        >
          {t('commonChatShell.common.confirm')}
        </CwButton>
      </div>
    </div>
  )
}