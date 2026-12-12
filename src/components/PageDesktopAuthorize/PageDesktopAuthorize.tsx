import { CwButton } from '../CwButton'
import { useCommonText as useCwText } from '../../i18n/domains/common'
import type { DesktopAuthorizePageActions, DesktopAuthorizePageState } from './types'

export interface PageDesktopAuthorizeProps {
  state: DesktopAuthorizePageState
  actions: DesktopAuthorizePageActions
}

/** 桌面端登录授权页：展示申请方、授权账号与站点，由宿主注入 state + actions */
export default function PageDesktopAuthorize({ state, actions }: PageDesktopAuthorizeProps) {
  const t = useCwText()

  return (
    <div className="flex min-h-full w-full justify-center bg-[var(--bg-color-container)] px-6 pt-[12vh] pb-10">
      <div className="w-full max-w-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-color)] text-[var(--text-color-primary)]">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3l7 3v5c0 4.2-2.9 7.8-7 9-4.1-1.2-7-4.8-7-9V6l7-3z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        </div>

        <h1 className="mt-5 text-center text-xl font-semibold text-[var(--text-color-primary)]">
          {t('common.desktopAuthorize.title', { client: state.clientName })}
        </h1>
        <p className="mt-2 text-center text-sm leading-5 text-[var(--text-color-secondary)]">
          {t('common.desktopAuthorize.subtitle', {
            client: state.clientName,
            site: state.siteHost,
          })}
        </p>

        <div className="mt-8 overflow-hidden rounded-xl border border-[var(--border-color)]">
          <div className="flex gap-3 px-4 py-3.5">
            <span className="mt-0.5 shrink-0 text-[var(--text-color-secondary)]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="4" y="10" width="16" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 014-4 4 4 0 014 4v3" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="m-0 text-sm font-medium text-[var(--text-color-primary)]">
                {t('common.desktopAuthorize.permissionAccount')}
              </p>
              <p className="m-0 mt-1 text-xs leading-4 text-[var(--text-color-secondary)]">
                {t('common.desktopAuthorize.permissionAccountDesc')}
              </p>
            </div>
          </div>

          <div className="flex gap-3 border-t border-[var(--border-color)] px-4 py-3.5">
            <span className="mt-0.5 shrink-0 text-[var(--text-color-secondary)]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" />
              </svg>
            </span>
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
              <p className="m-0 text-sm font-medium text-[var(--text-color-primary)]">
                {t('common.desktopAuthorize.accountLabel')}
              </p>
              <p className="m-0 truncate text-xs text-[var(--text-color-secondary)]">
                {state.signedIn
                  ? state.accountLabel
                  : t('common.desktopAuthorize.accountAnonymous')}
              </p>
            </div>
          </div>

          <div className="flex gap-3 border-t border-[var(--border-color)] px-4 py-3.5">
            <span className="mt-0.5 shrink-0 text-[var(--text-color-secondary)]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="8.5" />
                <path d="M3.5 12h17M12 3.5c2.4 2.5 3.6 5.4 3.6 8.5s-1.2 6-3.6 8.5c-2.4-2.5-3.6-5.4-3.6-8.5S9.6 6 12 3.5z" />
              </svg>
            </span>
            <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
              <p className="m-0 text-sm font-medium text-[var(--text-color-primary)]">
                {t('common.desktopAuthorize.permissionSite')}
              </p>
              <p className="m-0 truncate text-xs text-[var(--text-color-secondary)]">
                {state.siteHost}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3">
          <CwButton
            className="w-full"
            type="primary"
            size="medium"
            disabled={state.busy === true}
            onClick={() => actions.allow()}
          >
            {state.signedIn
              ? t('common.desktopAuthorize.allow')
              : t('common.desktopAuthorize.loginAndAllow')}
          </CwButton>
          <CwButton
            className="w-full"
            variant="outline"
            size="medium"
            disabled={state.busy === true}
            onClick={() => actions.deny()}
          >
            {t('common.desktopAuthorize.deny')}
          </CwButton>
        </div>

        <p className="mt-6 mb-0 text-center text-xs leading-5 text-[var(--text-color-secondary)]">
          {t('common.desktopAuthorize.hint')}
        </p>
      </div>
    </div>
  )
}
