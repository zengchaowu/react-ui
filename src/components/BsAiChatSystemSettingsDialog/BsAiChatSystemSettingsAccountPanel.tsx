import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import BsAiChatPointsRechargeChip from '../BsAiChatPointsRechargeChip/BsAiChatPointsRechargeChip'
import BsAiChatWalletRechargeChip from '../BsAiChatWalletRechargeChip/BsAiChatWalletRechargeChip'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatSystemSettingsDeps } from './types'

/** `BsAiChatSystemSettingsAccountPanel` 的 props */
export interface BsAiChatSystemSettingsAccountPanelProps {
  /** 宿主注入的产品依赖 */
  deps: AiChatSystemSettingsDeps
}

/**
 * 设置页宽屏「账户」分类面板：头像 / 昵称 / 手机与微信绑定 / 积分与钱包 / 退出与注销
 *
 * 从 BsAiChatSystemSettingsDialog 拆出的可视区块，行为与原内联实现一致。
 */
export function BsAiChatSystemSettingsAccountPanel({
  deps,
}: BsAiChatSystemSettingsAccountPanelProps) {
  const t = useAiChatUserText()

  return (
    <div key={deps.accountPanelKey} className="flex min-w-0 flex-col">
      <div className="flex items-center gap-4 pb-5">
        <div className="relative shrink-0 overflow-hidden rounded-full">
          <CwAvatar
            src={deps.avatarSrc}
            fallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
            text={deps.displayName}
            shape="circle"
            size={4}
          />
          {deps.isLoggedIn ? (
            <button
              type="button"
              className="absolute inset-0 z-[var(--z-index-above)] cursor-pointer rounded-full bg-transparent transition-colors hover:bg-[var(--overlay-scrim-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)] disabled:cursor-wait"
              disabled={deps.avatarUploading}
              aria-label={t('aiChatUser.settings.changeAvatar')}
              title={t('aiChatUser.settings.changeAvatar')}
              onClick={() => deps.openAvatarCropper()}
            />
          ) : (
            <button
              type="button"
              className="absolute inset-0 z-[var(--z-index-above)] cursor-pointer rounded-full bg-transparent transition-colors hover:bg-[var(--overlay-scrim-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)]"
              aria-label={t('aiChatUser.settings.login')}
              title={t('aiChatUser.settings.login')}
              onClick={() => deps.onLogin()}
            />
          )}
          {deps.avatarUploading ? (
            <div
              className="pointer-events-none absolute inset-0 z-[var(--z-index-above-top)] flex items-center justify-center rounded-full bg-[var(--bg-color-container)]/80"
              aria-hidden="true"
            >
              <CwLoading type="spinner" size="small" />
            </div>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          {!deps.isLoggedIn ? (
            <button
              type="button"
              className="m-0 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-base font-medium text-[var(--text-color-primary)]"
              onClick={() => deps.onLogin()}
            >
              {deps.displayName}
            </button>
          ) : (
            <p className="m-0 truncate text-base font-medium text-[var(--text-color-primary)]">
              {deps.displayName}
            </p>
          )}
          {deps.isLoggedIn ? (
            <p className="m-0 mt-1 flex min-w-0 items-center gap-1 text-sm text-[var(--text-color-secondary)]">
              <span className="min-w-0 truncate">
                {t('aiChatUser.settings.phonePrefix', { value: deps.phoneBindLabel })}
              </span>
              <button
                type="button"
                className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-0.5 text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                aria-label={deps.phoneBindAriaLabel}
                title={deps.phoneBindAriaLabel}
                onClick={() => deps.openBindPhone()}
              >
                <CwIcon name={deps.phoneBindIcon} prefix="icon" size={1} />
              </button>
            </p>
          ) : null}
          {deps.showWechatBind ? (
            <p className="m-0 mt-1 flex min-w-0 items-center gap-1 text-sm text-[var(--text-color-secondary)]">
              <span className="min-w-0 truncate">
                {t('aiChatUser.settings.wechatPrefix', { value: deps.wechatBindLabel })}
              </span>
              <button
                type="button"
                className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-0.5 text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
                aria-label={deps.wechatBindAriaLabel}
                title={deps.wechatBindAriaLabel}
                onClick={() => deps.openBindWechat()}
              >
                <CwIcon name={deps.wechatBindIcon} prefix="icon" size={1} />
              </button>
            </p>
          ) : deps.wechatNickname ? (
            <p className="m-0 mt-1 truncate text-sm text-[var(--text-color-secondary)]">
              {t('aiChatUser.settings.wechatPrefix', { value: deps.wechatNickname })}
            </p>
          ) : null}
        </div>
      </div>
      {deps.isLoggedIn ? (
        <div className="mb-4">
          <h3 className="mb-2 m-0 text-sm font-medium text-[var(--text-color-primary)]">
            {t('aiChatUser.settings.points')}
          </h3>
          <BsAiChatPointsRechargeChip
            variant="settings"
            text={deps.pointsText}
            ariaLabel={deps.pointsAriaLabel}
            recharge={deps.openPointsRecharge}
          />
        </div>
      ) : null}
      {deps.isLoggedIn ? (
        <div className="mb-4">
          <h3 className="mb-2 m-0 text-sm font-medium text-[var(--text-color-primary)]">
            {t('aiChatUser.settings.wallet')}
          </h3>
          <BsAiChatWalletRechargeChip
            variant="settings"
            text={deps.walletText}
            ariaLabel={deps.walletAriaLabel}
            recharge={deps.openWalletRecharge}
            refreshOnMount={deps.refreshWalletBalance}
          />
        </div>
      ) : null}
      {deps.isLoggedIn ? (
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--error-color-6)] hover:bg-[var(--bg-color-component-hover)]"
          onClick={() => deps.onLogout()}
        >
          <CwIcon name="common--action--logout-line" prefix="icon" size={1} />
          {t('aiChatUser.settings.logout')}
        </button>
      ) : null}
      {deps.isLoggedIn ? (
        <button
          type="button"
          className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--error-color-6)] hover:bg-[var(--bg-color-component-hover)] disabled:cursor-wait disabled:opacity-50"
          disabled={deps.closingAccount}
          onClick={() => deps.onCloseAccount()}
        >
          <CwIcon name="common--action--trash-line" prefix="icon" size={1} />
          {t('aiChatUser.settings.closeAccount')}
        </button>
      ) : null}
    </div>
  )
}