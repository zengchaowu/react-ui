import { useEffect, useRef, useState } from 'react'
import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import CwLoading from '../CwLoading/CwLoading'
import BsContactsMemberPickerDialog from '../BsContactsMemberPickerDialog/BsContactsMemberPickerDialog'
import { showMessage } from '../../utils/appMessage'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import { translateCwText } from '../../i18n'
import type { CwChatViewMemberPickerDialogContentProps } from './types'

/** 新建会话「选成员」弹窗内容：并行拉取通讯录与 Agent，二者皆空时提示并交由父级关闭 */
export default function CwChatViewMemberPickerDialogContent({
  initialContacts,
  submitting,
  close,
  onSubmit,
  loadContacts,
  loadAgents,
  currentUserId,
  onLoaded,
  onEmpty,
}: CwChatViewMemberPickerDialogContentProps) {
  const t = useCwText()

  const [loading, setLoading] = useState(true)
  const [contacts, setContacts] = useState<ImContact[]>([])
  const [aiAgents, setAiAgents] = useState<ImAiChatAgentOption[]>([])

  const callbacksRef = useRef({
    initialContacts,
    loadContacts,
    loadAgents,
    onLoaded,
    onEmpty,
  })
  callbacksRef.current = {
    initialContacts,
    loadContacts,
    loadAgents,
    onLoaded,
    onEmpty,
  }
  const didLoadRef = useRef(false)

  useEffect(() => {
    if (didLoadRef.current) return
    didLoadRef.current = true

    let cancelled = false
    void (async () => {
      let contactRows: ImContact[] = []
      let agentRows: ImAiChatAgentOption[] = []
      const { initialContacts: seeded, loadContacts: fetchContacts, loadAgents: fetchAgents } =
        callbacksRef.current
      try {
        const [nextContacts, nextAgents] = await Promise.all([
          seeded != null ? Promise.resolve(seeded) : fetchContacts(),
          fetchAgents(),
        ])
        contactRows = nextContacts ?? []
        agentRows = nextAgents ?? []
      } catch {
        contactRows = seeded ?? []
        agentRows = []
      }
      if (cancelled) return
      setContacts(contactRows)
      setAiAgents(agentRows)
      setLoading(false)
      callbacksRef.current.onLoaded?.(contactRows, agentRows)
      if (contactRows.length === 0 && agentRows.length === 0) {
        showMessage(
          translateCwText('commonChatShell.memberPicker.emptyMessage'),
          'warning',
        )
        callbacksRef.current.onEmpty?.()
      }
    })()

    return () => {
      cancelled = true
    }
    // 等价 Vue `onMounted`：仅挂载时拉取一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[12.5rem] min-w-0 w-full flex-1 items-center justify-center">
        <CwLoading type="spinner" size="medium" />
      </div>
    )
  }

  if (contacts.length > 0 || aiAgents.length > 0) {
    return (
      <BsContactsMemberPickerDialog
        contacts={contacts}
        aiAgents={aiAgents}
        close={close}
        onSubmit={onSubmit}
        currentUserId={currentUserId}
      />
    )
  }

  return (
    <div className="flex min-h-[7.5rem] items-center justify-center text-sm text-[var(--text-color-secondary)]">
      {t('commonChatShell.memberPicker.empty')}
    </div>
  )
}