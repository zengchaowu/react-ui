import { forwardRef, useCallback, useImperativeHandle, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import type { AppearanceMode } from '@zengchaowu/shared/types/appearance'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import CwDiv from '../CwDiv/CwDiv'
import CwIcon from '../CwIcon/CwIcon'
import CwNavBar from '../CwNavBar/CwNavBar'
import { CW_NAV_BAR_ICON_BUTTON_CLASS } from '@zengchaowu/ui-shared/components/CwNavBar/styles'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatSystemSettingsDeps } from './types'
import { BsAiChatSystemSettingsNarrowPanel } from './BsAiChatSystemSettingsNarrowPanel'
import { BsAiChatSystemSettingsAccountPanel } from './BsAiChatSystemSettingsAccountPanel'
import { BsAiChatSystemSettingsGeneralPanel } from './BsAiChatSystemSettingsGeneralPanel'

/** 命令式句柄：宿主可在登录态同步后切到「账户」分类 */
export interface BsAiChatSystemSettingsDialogHandle {
  showAccountPanel: () => Promise<void>
}

export interface BsAiChatSystemSettingsDialogProps {
  close: () => void
  /** 窄屏全屏页，不用居中弹窗 */
  narrow?: boolean
  /** 宿主注入的账户 / 外观 / 壳能力等产品依赖 */
  deps: AiChatSystemSettingsDeps
}

type SettingsNavKey = 'general' | 'account'

const NAV_BTN_CLASS =
  'flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 px-2.5 py-2 text-left text-sm transition-colors'

/**
 * AI Chat 系统设置弹窗（Vue `BsAiChatSystemSettingsDialog` 的 React 版）
 *
 * 只保留外壳与分类切换，账户 / 通用面板分别由同目录的
 * BsAiChatSystemSettingsAccountPanel / BsAiChatSystemSettingsGeneralPanel 渲染，
 * 窄屏全屏形态由 BsAiChatSystemSettingsNarrowPanel 渲染。
 */
export const BsAiChatSystemSettingsDialog = forwardRef<
  BsAiChatSystemSettingsDialogHandle,
  BsAiChatSystemSettingsDialogProps
>(function BsAiChatSystemSettingsDialog({ close, narrow = false, deps }, ref) {
  const t = useAiChatUserText()

  /** 宽屏分类面板的当前选中项（纯 UI 状态） */
  const [activeNav, setActiveNav] = useState<SettingsNavKey>('general')

  const navItems = useMemo<
    Array<{
      key: SettingsNavKey
      label: string
      icon: string
    }>
  >(
    () => [
      {
        key: 'general',
        label: t('aiChatUser.settings.navGeneral'),
        icon: 'common--nav--settings-line',
      },
      {
        key: 'account',
        label: t('aiChatUser.settings.navAccount'),
        icon: 'common--user--user-line',
      },
    ],
    [t],
  )

  const themeOptions = useMemo<
    Array<{
      value: AppearanceMode
      label: string
      icon: string
    }>
  >(
    () => [
      { value: 'light', label: t('aiChatUser.settings.themeLight'), icon: 'theme--light-mode-filled' },
      { value: 'dark', label: t('aiChatUser.settings.themeDark'), icon: 'theme--dark-mode-filled' },
      {
        value: 'system',
        label: t('aiChatUser.settings.themeSystem'),
        icon: 'theme--follow-system-line',
      },
    ],
    [t],
  )

  function onSelectTheme(value: AppearanceMode) {
    deps.setAppearanceMode(value)
  }

  /** 宿主登录态同步后切到「账户」分类 */
  const showAccountPanel = useCallback(async () => {
    // 等价 Vue 的 `await nextTick()`：先同步提交这次分类切换再返回
    flushSync(() => {
      setActiveNav('account')
    })
  }, [])

  useImperativeHandle(ref, () => ({ showAccountPanel }), [showAccountPanel])

  /** 窄屏不切换分类，账户在上、其余区块接着往下排 */
  const showAccountPanelVisible = narrow || activeNav === 'account'
  const showGeneralPanel = narrow || activeNav === 'general'

  return (
    <div
      className={[
        'flex w-full min-w-0 overflow-hidden',
        narrow
          ? `ai-chat-system-settings--page h-full min-h-0 flex-col bg-[var(--bg-color-page)] ${APP_OVERLAY_SAFE_BOTTOM_CLASS}`
          : 'h-[min(32rem,calc(var(--app-viewport-height)-6rem))] min-h-[22rem] bg-[var(--bg-color-container)]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* 顶栏连同状态栏安全区一起铺容器底色，避免打包移动端后顶部出现灰条 */}
      {narrow ? (
        <div
          className={['shrink-0 bg-[var(--bg-color-container)]', APP_OVERLAY_SAFE_TOP_CLASS]
            .filter(Boolean)
            .join(' ')}
        >
          <CwNavBar
            appearance="full-width"
            bordered={false}
            title={t('aiChatUser.settings.title')}
            titleAlign="absolute"
            innerClass="px-1.5"
            texts={{ ariaLabel: t('aiChatUser.settings.title') }}
            leftSlot={
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('aiChatUser.common.back')}
                onClick={() => close()}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
            }
          />
        </div>
      ) : null}

      {!narrow ? (
        <nav
          className="flex w-[10.5rem] shrink-0 flex-col gap-0.5 bg-[var(--bg-color-container)] p-2"
          aria-label={t('aiChatUser.settings.categoriesAria')}
        >
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={[
                NAV_BTN_CLASS,
                activeNav === item.key
                  ? 'bg-[var(--bg-color-component-hover)] text-[var(--text-color-primary)]'
                  : 'bg-transparent text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={activeNav === item.key ? 'page' : undefined}
              onClick={() => setActiveNav(item.key)}
            >
              <CwIcon name={item.icon} prefix="icon" size={1.125} className="shrink-0" />
              <span className="min-w-0 truncate">{item.label}</span>
            </button>
          ))}
        </nav>
      ) : null}

      <CwDiv
        className="min-h-0 min-w-0 flex-1"
        contentClass={
          narrow ? 'box-border flex min-h-full flex-col pb-5 pt-3' : 'box-border px-5 py-4'
        }
      >
        {narrow ? (
          <BsAiChatSystemSettingsNarrowPanel
            deps={deps}
            themeOptions={themeOptions}
            onSelectTheme={onSelectTheme}
          />
        ) : (
          <>
            {showAccountPanelVisible ? (
              <BsAiChatSystemSettingsAccountPanel deps={deps} />
            ) : null}

            {showGeneralPanel ? (
              <BsAiChatSystemSettingsGeneralPanel
                deps={deps}
                themeOptions={themeOptions}
                onSelectTheme={onSelectTheme}
              />
            ) : null}
          </>
        )}
      </CwDiv>
    </div>
  )
})

export default BsAiChatSystemSettingsDialog