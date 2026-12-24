import { createElement, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CwNavBar, CW_NAV_BAR_ICON_BUTTON_CLASS } from '../CwNavBar'
import {
  showDynamicDialog,
  type ShowDynamicDialogReturn,
} from '../CwDynamicDialog/showDynamicDialog'
import { openInAppWeb, preloadInAppWeb } from '../CwInAppWeb/useInAppWeb'
import { showMessage } from '../../utils/appMessage'
import BsAiChatWelfareCheckinDialog from '../BsAiChatWelfareCheckinDialog/BsAiChatWelfareCheckinDialog'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type {
  AiChatInviteHome,
  AiChatWelfareDeps,
  AiChatWelfareHomeData,
  AiChatWelfareTaskItem,
} from './types'

export interface BsAiChatWelfareDialogProps {
  close: () => void
  narrow?: boolean
  /** 宿主注入的福利 / 邀请接口与平台能力 */
  deps: AiChatWelfareDeps
  /** 音乐小播放器组件（宿主注入） */
  musicPlayerComponent?: ComponentType<Record<string, unknown>>
}

/** 福利中心：邀请、游戏 / 音乐 / 视频入口、看广告领积分、每日任务 */
export default function BsAiChatWelfareDialog({
  close,
  narrow = false,
  deps,
  musicPlayerComponent,
}: BsAiChatWelfareDialogProps) {
  const t = useAiChatUserText()

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [home, setHome] = useState<AiChatWelfareHomeData | null>(null)
  const [invite, setInvite] = useState<AiChatInviteHome | null>(null)

  const tasks = useMemo(() => home?.tasks ?? [], [home])

  /** 签到弹窗开关（防止重复点出多个弹窗） */
  const checkinDialogOpenRef = useRef(false)
  const checkinDialogRef = useRef<ShowDynamicDialogReturn | null>(null)

  /** 邀请数据独立加载，失败静默不阻断福利页 */
  async function loadInvite() {
    try {
      setInvite(await deps.fetchInvite())
    } catch {
      /* 非关键路径 */
    }
  }

  async function onCopyInviteLink() {
    const url = invite?.invite_url?.trim()
    if (!url) return
    const ok = await deps.copyText(url)
    showMessage(
      ok ? t('aiChatUser.welfare.copySuccess') : t('aiChatUser.welfare.copyFailed'),
      ok ? 'success' : 'warning',
    )
  }

  async function loadHome() {
    setLoading(true)
    setError('')
    try {
      setHome(await deps.fetchHome())
      void deps.refreshPoints()
    } catch (e) {
      setError(e instanceof Error ? e.message : t('aiChatUser.welfare.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  /** 移动端走应用内常驻容器（复用 + 滑入），桌面/网页仍交给系统按新窗口打开 */
  function enterGamesCenter() {
    openInAppWeb(deps.siteUrls.games, { title: t('aiChatUser.welfare.gamesCenter') })
  }

  /** 音乐与游戏中心一致：移动端走应用内容器，桌面端新窗口打开 */
  function enterMusic() {
    openInAppWeb(deps.siteUrls.music, { title: t('aiChatUser.welfare.music') })
  }

  /** 视频与音乐一致 */
  function enterVideo() {
    openInAppWeb(deps.siteUrls.video, { title: t('aiChatUser.welfare.video') })
  }

  /** 社区与视频一致 */
  function enterCommunity() {
    openInAppWeb(deps.siteUrls.community, { title: t('aiChatUser.welfare.community') })
  }

  /** 管理后台首页：走应用内容器，URL fragment 带 token，桌面端新窗口同样自动登录 */
  function enterAdmin() {
    openInAppWeb(deps.siteUrls.admin, { title: t('aiChatUser.welfare.adminConsole') })
  }

  /** 签到弹窗用 CwDynamicDialog：窄屏栈页里也能正确压在最上层 */
  function welfareSubDialogConfig(title: string) {
    return {
      header: createElement(
        'div',
        { className: CW_OVERLAY_HEADER_TITLE_CLASS },
        title,
      ),
      content: { class: 'flex w-full max-w-sm flex-col overflow-hidden rounded-xl' },
      closeOnClickOutside: true,
    }
  }

  function openCheckinDialog() {
    if (busy || checkinDialogOpenRef.current) return
    checkinDialogOpenRef.current = true
    const dialog = showDynamicDialog({
      component: createElement(BsAiChatWelfareCheckinDialog, {
        initialHome: home,
        fetchHome: () => deps.fetchHome(),
        checkin: () => deps.checkin(),
        onChanged: () => {
          void loadHome()
        },
        close: () => checkinDialogRef.current?.close(),
      }),
      config: welfareSubDialogConfig(t('aiChatUser.welfare.checkinTitle')),
    })
    checkinDialogRef.current = dialog
    void dialog.promise.then(() => {
      checkinDialogOpenRef.current = false
      void loadHome()
    })
  }

  async function onWatchAd() {
    if (busy) return
    if ((home?.ads.remaining ?? 0) <= 0) {
      showMessage(t('aiChatUser.welfare.adLimitReached'), 'warning')
      return
    }
    setBusy(true)
    try {
      const ticket = await deps.issueAdTicket()
      const played = await deps.playRewardedAd(home?.ads)
      if (!played.ok) {
        showMessage(played.reason, 'warning')
        return
      }
      const r = await deps.claimAd(ticket.ticket_id)
      showMessage(
        t('aiChatUser.welfare.adReward', { points: r.reward_points }),
        'success',
      )
      await loadHome()
    } catch (e) {
      showMessage(
        e instanceof Error ? e.message : t('aiChatUser.welfare.claimFailed'),
        'error',
      )
    } finally {
      setBusy(false)
    }
  }

  async function onClaimTask(task: AiChatWelfareTaskItem) {
    if (busy || task.status !== 'claimable') return
    if (task.task_key === 'daily_checkin' || task.task_key === 'watch_ad') return
    setBusy(true)
    try {
      const r = await deps.claimTask(task.task_key)
      showMessage(
        t('aiChatUser.welfare.claimSuccess', { points: r.reward_points }),
        'success',
      )
      await loadHome()
    } catch (e) {
      showMessage(
        e instanceof Error ? e.message : t('aiChatUser.welfare.claimFailed'),
        'error',
      )
    } finally {
      setBusy(false)
    }
  }

  function taskActionLabel(task: AiChatWelfareTaskItem): string {
    if (task.task_key === 'daily_checkin') {
      return home?.checkin.today_checked_in
        ? t('aiChatUser.welfare.taskDone')
        : t('aiChatUser.welfare.taskGoCheckin')
    }
    if (task.task_key === 'watch_ad') return t('aiChatUser.welfare.goWatch')
    if (task.status === 'claimed') return t('aiChatUser.welfare.taskClaimed')
    if (task.status === 'claimable') return t('aiChatUser.welfare.taskClaim')
    return t('aiChatUser.welfare.taskInProgress')
  }

  function isTaskActionDisabled(task: AiChatWelfareTaskItem): boolean {
    if (busy) return true
    // 每日签到始终可点：签到日历弹窗里能看进度，已签到时按钮自身禁用
    if (task.task_key === 'daily_checkin') return false
    if (task.status === 'claimed') return true
    if (
      task.status === 'in_progress' &&
      task.task_key !== 'watch_ad' &&
      task.task_key !== 'daily_open_app'
    ) {
      return true
    }
    return false
  }

  async function onTaskAction(task: AiChatWelfareTaskItem) {
    if (task.task_key === 'daily_checkin') {
      openCheckinDialog()
      return
    }
    if (task.task_key === 'watch_ad') {
      await onWatchAd()
      return
    }
    if (task.status === 'claimable') await onClaimTask(task)
  }

  useEffect(() => {
    void loadHome()
    void loadInvite()
    preloadInAppWeb(deps.siteUrls.games)
  }, [])

  const sectionClass = narrow
    ? 'mx-2 mb-2 rounded-lg p-3'
    : 'rounded-xl px-4 py-4'

  return (
    <div
      className={[
        'box-border flex min-h-0 w-full flex-col bg-[var(--bg-color-page)]',
        narrow ? `h-full flex-1 ${APP_OVERLAY_SAFE_BOTTOM_CLASS}` : 'h-[min(36rem,calc(100vh-6rem))]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* 顶栏安全区跟白底 NavBar 一起延伸，避免状态栏透出灰底 page */}
      {narrow ? (
        <div
          className={['shrink-0 bg-[var(--bg-color-container)]', APP_OVERLAY_SAFE_TOP_CLASS]
            .filter(Boolean)
            .join(' ')}
        >
          <CwNavBar
            appearance="full-width"
            bordered={false}
            title={t('aiChatUser.welfare.title')}
            titleAlign="absolute"
            className="shrink-0"
            innerClass="px-1.5"
            texts={{ ariaLabel: t('aiChatUser.welfare.title') }}
            leftSlot={
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('aiChatUser.common.back')}
                onClick={close}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
            }
          />
        </div>
      ) : null}

      {loading && !home ? (
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <CwLoading type="spinner" size="medium" />
        </div>
      ) : error && !home ? (
        <div className="flex min-h-0 w-full flex-1 items-center justify-center px-4">
          <p className="m-0 text-center text-sm text-[var(--error-color-6)]">{error}</p>
        </div>
      ) : home ? (
        <CwDiv className="min-h-0 w-full flex-1">
          <div
            className={
              narrow
                ? 'box-border flex min-h-full flex-col pb-5 pt-3'
                : 'flex flex-col gap-3 p-4 pb-6'
            }
          >
            {invite ? (
              <section
                className={['bg-[var(--bg-color-container)]', sectionClass]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                      {t('aiChatUser.welfare.inviteTitle')}
                    </h3>
                    <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                      {t('aiChatUser.welfare.inviteReward', {
                        invitee: invite.rewards.invitee_points,
                        inviter: invite.rewards.inviter_points,
                      })}
                    </p>
                    <p className="m-0 mt-1 font-mono text-lg tracking-widest text-[var(--brand-color-6)]">
                      {invite.invite_code}
                    </p>
                    <p className="m-0 mt-1 text-xs text-[var(--text-color-placeholder)]">
                      {t('aiChatUser.welfare.invitedCount', {
                        count: invite.invited_count,
                        activated: invite.activated_count,
                      })}
                    </p>
                  </div>
                  <CwButton
                    size="small"
                    disabled={busy}
                    onClick={() => {
                      void onCopyInviteLink()
                    }}
                  >
                    {t('aiChatUser.welfare.copyInviteLink')}
                  </CwButton>
                </div>
              </section>
            ) : null}

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                    {t('aiChatUser.welfare.gamesCenter')}
                  </h3>
                </div>
                <CwButton size="small" onClick={enterGamesCenter}>
                  {t('aiChatUser.welfare.enter')}
                </CwButton>
              </div>
            </section>

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                    {t('aiChatUser.welfare.music')}
                  </h3>
                  <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                    {t('aiChatUser.welfare.musicDescription')}
                  </p>
                </div>
                <CwButton size="small" onClick={enterMusic}>
                  {t('aiChatUser.welfare.enter')}
                </CwButton>
              </div>
            </section>

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                    {t('aiChatUser.welfare.video')}
                  </h3>
                  <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                    {t('aiChatUser.welfare.videoDescription')}
                  </p>
                </div>
                <CwButton size="small" onClick={enterVideo}>
                  {t('aiChatUser.welfare.enter')}
                </CwButton>
              </div>
            </section>

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                    {t('aiChatUser.welfare.community')}
                  </h3>
                  <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                    {t('aiChatUser.welfare.communityDescription')}
                  </p>
                </div>
                <CwButton size="small" onClick={enterCommunity}>
                  {t('aiChatUser.welfare.enter')}
                </CwButton>
              </div>
            </section>

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                    {t('aiChatUser.welfare.adminConsole')}
                  </h3>
                  <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                    {t('aiChatUser.welfare.adminConsoleDescription')}
                  </p>
                </div>
                <CwButton size="small" onClick={enterAdmin}>
                  {t('aiChatUser.welfare.enter')}
                </CwButton>
              </div>
            </section>

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 text-base font-medium text-[var(--text-color-primary)]">
                    {t('aiChatUser.welfare.watchAd')}
                  </h3>
                  <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                    {t('aiChatUser.welfare.watchAdDescription', {
                      reward: home.ads.reward_points,
                      remaining: home.ads.remaining,
                      limit: home.ads.daily_limit,
                    })}
                  </p>
                </div>
                <CwButton
                  size="small"
                  disabled={busy || home.ads.remaining <= 0}
                  onClick={() => {
                    void onWatchAd()
                  }}
                >
                  {t('aiChatUser.welfare.goWatch')}
                </CwButton>
              </div>
            </section>

            <section
              className={['bg-[var(--bg-color-container)]', sectionClass]
                .filter(Boolean)
                .join(' ')}
            >
              <h3 className="m-0 mb-3 text-base font-medium text-[var(--text-color-primary)]">
                {t('aiChatUser.welfare.dailyTasks')}
              </h3>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {tasks.map((task, index) => (
                  <li
                    key={task.task_key}
                    className={[
                      'flex items-center justify-between gap-3',
                      index < tasks.length - 1
                        ? 'border-b border-[var(--border-color)] pb-3'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-sm font-medium text-[var(--text-color-primary)]">
                        {task.title}
                        {task.reward_points > 0 ? (
                          <span className="ml-1 text-xs font-normal text-[var(--brand-color-6)]">
                            +{task.reward_points}
                          </span>
                        ) : null}
                      </p>
                      <p className="m-0 mt-0.5 text-xs text-[var(--text-color-secondary)]">
                        {task.description} · {task.progress}/{task.target}
                      </p>
                    </div>
                    <CwButton
                      size="small"
                      variant="outline"
                      disabled={isTaskActionDisabled(task)}
                      onClick={() => {
                        void onTaskAction(task)
                      }}
                    >
                      {taskActionLabel(task)}
                    </CwButton>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </CwDiv>
      ) : null}

      {musicPlayerComponent ? createElement(musicPlayerComponent) : null}
    </div>
  )
}