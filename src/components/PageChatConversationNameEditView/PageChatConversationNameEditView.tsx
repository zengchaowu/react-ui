import { useEffect, useState } from 'react'
import { APP_PAGE_FOOTER_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { chatConversationManagePageClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import { CwAvatar } from '../CwAvatar'
import { CwButton } from '../CwButton'
import CwChatMobileSubPage from '../CwChatMobileSubPage/CwChatMobileSubPage'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { showApiError, showMessage } from '../../utils/appMessage'
import { useCommonText as useCwText } from '../../i18n/domains/common'

export interface PageChatConversationNameEditViewProps {
  conversationId: string
  initialName: string
  avatarSrc?: string
  avatarText?: string
  readonly?: boolean
  /** 保存会话名称（app 侧 `apis/im` 注入） */
  updateConversationName: (conversationId: string, name: string) => Promise<void>
  /** 返回（对应 Vue `back` 事件） */
  onBack?: () => void
  /** 名称已保存（对应 Vue `saved` 事件） */
  onSaved?: (name: string) => void
}

const CONVERSATION_AVATAR_SIZE = 2.5

/** 会话名称编辑页 */
export default function PageChatConversationNameEditView({
  conversationId,
  initialName,
  avatarSrc,
  avatarText,
  readonly = false,
  updateConversationName,
  onBack,
  onSaved,
}: PageChatConversationNameEditViewProps) {
  const t = useCwText()

  const [name, setName] = useState(() => initialName.trim())
  const [saving, setSaving] = useState(false)

  // 对应 Vue watch(() => props.initialName)
  useEffect(() => {
    setName(initialName.trim())
  }, [initialName])

  function goBack() {
    onBack?.()
  }

  async function onComplete() {
    if (readonly) {
      goBack()
      return
    }
    const cid = conversationId.trim()
    const next = name.trim()
    if (!cid) {
      showMessage(t('common.conversationName.invalidConversation'), 'error')
      return
    }
    if (!next) {
      showMessage(t('common.conversationName.emptyName'), 'warning')
      return
    }
    if (next === initialName.trim()) {
      goBack()
      return
    }
    if (saving) return
    setSaving(true)
    try {
      await updateConversationName(cid, next)
      showMessage(t('common.conversationName.saved'), 'success')
      onSaved?.(next)
      goBack()
    } catch (error: unknown) {
      showApiError(error, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <CwChatMobileSubPage
      title={t('common.conversationName.title')}
      pageClass={chatConversationManagePageClass}
      onBack={goBack}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto pt-2 pb-4">
          <div className="flex items-center gap-3 px-4 py-3">
            <CwAvatar
              className="shrink-0"
              src={avatarSrc}
              fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
              text={avatarText}
              shape="square"
              appearance="ring-bordered"
              size={CONVERSATION_AVATAR_SIZE}
            />
            <input
              type="text"
              className="min-w-0 flex-1 border-0 bg-transparent p-0 [font-size:var(--font-size-body)] leading-snug text-[var(--text-color-primary)] outline-none ring-0 placeholder:text-[var(--text-color-placeholder)] focus:border-0 focus:outline-none focus:ring-0"
              placeholder={t('common.conversationName.placeholder')}
              maxLength={255}
              readOnly={readonly || saving}
              disabled={readonly || saving}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void onComplete()
                }
              }}
            />
          </div>
        </div>

        <div
          className={[
            'flex shrink-0 justify-center px-4 pt-2',
            APP_PAGE_FOOTER_SAFE_BOTTOM_CLASS,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <CwButton
            type="primary"
            loading={saving}
            className="w-[11.25rem] max-w-full justify-center"
            onClick={() => void onComplete()}
          >
            {t('common.conversationName.done')}
          </CwButton>
        </div>
      </div>
    </CwChatMobileSubPage>
  )
}