import { useState } from 'react'
import { chatNavBarCircleActionIconStyles } from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import { CwIcon } from '../../../components/CwIcon'
import { CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS } from '../../../components/CwNavBar'
import { useCommonChatShellText } from '../../../i18n/domains/commonChatShell'

export interface BsChatShellUpdateButtonProps {
  /** 是否展示（宿主按构建 / 平台判定） */
  visible?: boolean
  /** 手动检查更新动作（宿主注入，组件只负责 loading 与防重入） */
  run: () => Promise<void>
}

/** 壳更新按钮：宿主注入检查动作，组件只兜住防重入与 loading 态 */
export default function BsChatShellUpdateButton({
  visible = true,
  run,
}: BsChatShellUpdateButtonProps) {
  const t = useCommonChatShellText()
  const [checking, setChecking] = useState(false)

  if (!visible) return null

  async function onCheckUpdate(): Promise<void> {
    if (checking) return
    setChecking(true)
    try {
      await run()
    } finally {
      setChecking(false)
    }
  }

  return (
    <button
      type="button"
      className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS}
      disabled={checking}
      aria-label={t('commonChatShell.shell.checkUpdate')}
      onClick={() => void onCheckUpdate()}
    >
      <CwIcon
        name="common--action--refresh-line"
        prefix="icon"
        size={chatNavBarCircleActionIconStyles.size}
        className={chatNavBarCircleActionIconStyles.class}
      />
    </button>
  )
}