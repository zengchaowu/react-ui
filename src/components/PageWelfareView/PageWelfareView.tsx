import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatAmount } from '@zengchaowu/shared/functions/money/amount'
import type { WelfareHome, WelfareTaskItem } from '@zengchaowu/shared/types/welfare'
import {
  APP_CHROME_SAFE_TOP_CLASS,
  APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import { CwGrid } from '../CwGrid'
import { CwLoading } from '../CwLoading'
import { readWelfareRuntime } from '../../chatKit/hooks/welfare/welfareRuntime'
import { useCommonText as useCwText } from '../../i18n/domains/common'

const TOAST_DURATION_MS = 2200

/**
 * 福利中心页（对应 vue-ui `PageWelfareView.vue`）。
 * 接口 / 激励视频 / 游戏中心地址由宿主通过 `configureWelfareRuntime` 注入。
 */
export default function PageWelfareView() {
  const t = useCwText()
  const { api, showRewardedAd, gamesUrl } = readWelfareRuntime()

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [home, setHome] = useState<WelfareHome | null>(null)

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const tasks = useMemo(() => home?.tasks ?? [], [home])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToast((current) => (current === message ? '' : current))
    }, TOAST_DURATION_MS)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  function enterGamesCenter() {
    window.open(gamesUrl, '_blank', 'noopener,noreferrer')
  }

  async function loadHome() {
    setLoading(true)
    setError('')
    try {
      setHome(await api.getHome())
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('common.welfare.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  async function onCheckin() {
    if (busy || home?.checkin.today_checked_in) return
    setBusy(true)
    try {
      const result = await api.checkin()
      showToast(t('common.welfare.checkinSuccess', { points: result.reward_points }))
      await loadHome()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : t('common.welfare.checkinFailed'))
    } finally {
      setBusy(false)
    }
  }

  async function onWatchAd() {
    if (busy) return
    if ((home?.ads.remaining ?? 0) <= 0) {
      showToast(t('common.welfare.adLimit'))
      return
    }
    setBusy(true)
    try {
      const ticket = await api.issueAdTicket()
      const played = await showRewardedAd()
      if (!played.ok) {
        showToast(played.reason)
        return
      }
      const result = await api.claimAd(ticket.ticket_id)
      showToast(t('common.welfare.adReward', { points: result.reward_points }))
      await loadHome()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : t('common.welfare.claimFailed'))
    } finally {
      setBusy(false)
    }
  }

  async function onClaimTask(task: WelfareTaskItem) {
    if (busy || task.status !== 'claimable') return
    if (task.task_key === 'daily_checkin' || task.task_key === 'watch_ad') return
    setBusy(true)
    try {
      const result = await api.claimTask(task.task_key)
      showToast(t('common.welfare.claimSuccess', { points: result.reward_points }))
      await loadHome()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : t('common.welfare.claimFailed'))
    } finally {
      setBusy(false)
    }
  }

  function taskActionLabel(task: WelfareTaskItem): string {
    if (task.task_key === 'daily_checkin') {
      return home?.checkin.today_checked_in
        ? t('common.welfare.statusDone')
        : t('common.welfare.goCheckin')
    }
    if (task.task_key === 'watch_ad') {
      return t('common.welfare.goWatch')
    }
    if (task.status === 'claimed') return t('common.welfare.claimed')
    if (task.status === 'claimable') return t('common.welfare.claim')
    return t('common.welfare.inProgress')
  }

  async function onTaskAction(task: WelfareTaskItem) {
    if (task.task_key === 'daily_checkin') {
      await onCheckin()
      return
    }
    if (task.task_key === 'watch_ad') {
      await onWatchAd()
      return
    }
    if (task.status === 'claimable') {
      await onClaimTask(task)
    }
  }

  // 对应 Vue onMounted
  useEffect(() => {
    void loadHome()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      className={[
        'box-border flex min-h-0 flex-1 flex-col bg-[var(--bg-color-page)]',
        APP_CHROME_SAFE_TOP_CLASS,
        APP_PAGE_SCROLL_SAFE_BOTTOM_CLASS,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header className="flex shrink-0 items-center justify-between px-4 py-3 bg-[var(--bg-color-container)]">
        <h1 className="m-0 text-lg font-semibold text-[var(--text-color-primary)]">
          {t('common.welfare.title')}
        </h1>
        <button
          type="button"
          className="border-0 bg-transparent text-sm text-[var(--brand-color-6)]"
          disabled={loading || busy}
          onClick={() => void loadHome()}
        >
          {t('common.action.refresh')}
        </button>
      </header>

      <CwDiv className="min-h-0 flex-1 w-full">
        {loading && !home ? (
          <div className="flex justify-center py-16">
            <CwLoading />
          </div>
        ) : error && !home ? (
          <p className="m-0 px-4 py-8 text-center text-[var(--error-color-6)]">{error}</p>
        ) : home ? (
          <div className="flex flex-col gap-3 p-4 pb-8">
            <section className="rounded-xl bg-[var(--bg-color-container)] px-4 py-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="m-0 text-sm text-[var(--text-color-secondary)]">
                    {t('common.welfare.balance')}
                  </p>
                  <p className="m-0 mt-1 text-3xl font-semibold tabular-nums text-[var(--text-color-primary)]">
                    {formatAmount(home.balance)}
                  </p>
                </div>
                <p className="m-0 text-sm text-[var(--text-color-secondary)]">
                  {t('common.welfare.todayEarned')}{' '}
                  <span className="font-medium text-[var(--brand-color-6)]">
                    {formatAmount(home.today_earned)}
                  </span>
                </p>
              </div>
            </section>

            <section className="rounded-xl bg-[var(--bg-color-container)] px-4 py-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="m-0 text-base font-medium">
                  {t('common.welfare.dailyCheckin')}
                </h2>
                <span className="text-sm text-[var(--text-color-secondary)]">
                  {t('common.welfare.consecutiveDays', {
                    days: home.checkin.consecutive_days,
                  })}
                </span>
              </div>
              <CwGrid columns={7} gutter={8} rowGap={8}>
                {home.checkin.days.map((day) => (
                  <div
                    key={day.day}
                    className={[
                      'flex w-full min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2',
                      day.checked
                        ? 'bg-[var(--brand-color-1)]'
                        : day.is_today
                          ? 'bg-[var(--bg-color-secondarycontainer)]'
                          : 'bg-transparent',
                    ].join(' ')}
                  >
                    <span className="text-xs text-[var(--text-color-secondary)]">
                      {t('common.welfare.dayLabel', { day: day.day })}
                    </span>
                    <span className="text-sm font-medium tabular-nums">+{day.points}</span>
                  </div>
                ))}
              </CwGrid>
              <CwButton
                className="mt-4 w-full"
                disabled={busy || home.checkin.today_checked_in}
                onClick={() => void onCheckin()}
              >
                {home.checkin.today_checked_in
                  ? t('common.welfare.checkedIn')
                  : t('common.welfare.checkinNow')}
              </CwButton>
            </section>

            <section className="rounded-xl bg-[var(--bg-color-container)] px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="m-0 text-base font-medium">
                    {t('common.welfare.gameCenter')}
                  </h2>
                </div>
                <CwButton size="small" onClick={enterGamesCenter}>
                  {t('common.welfare.enter')}
                </CwButton>
              </div>
            </section>

            <section className="rounded-xl bg-[var(--bg-color-container)] px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 text-base font-medium">
                    {t('common.welfare.watchAdTitle')}
                  </h2>
                  <p className="m-0 mt-1 text-sm text-[var(--text-color-secondary)]">
                    {t('common.welfare.adMeta', {
                      reward: home.ads.reward_points,
                      remaining: home.ads.remaining,
                      limit: home.ads.daily_limit,
                    })}
                  </p>
                  <p className="m-0 mt-1 text-xs text-[var(--text-color-placeholder)]">
                    {t('common.welfare.adHint')}
                  </p>
                </div>
                <CwButton
                  size="small"
                  disabled={busy || home.ads.remaining <= 0}
                  onClick={() => void onWatchAd()}
                >
                  {t('common.welfare.goWatch')}
                </CwButton>
              </div>
            </section>

            <section className="rounded-xl bg-[var(--bg-color-container)] px-4 py-4">
              <h2 className="m-0 mb-3 text-base font-medium">
                {t('common.welfare.dailyTasks')}
              </h2>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {tasks.map((task) => (
                  <li
                    key={task.task_key}
                    className="flex items-center justify-between gap-3 border-0 border-b border-solid border-[var(--border-color)] pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate font-medium text-[var(--text-color-primary)]">
                        {task.title}
                        {task.reward_points > 0 ? (
                          <span className="ml-1 text-sm font-normal text-[var(--brand-color-6)]">
                            +{task.reward_points}
                          </span>
                        ) : null}
                      </p>
                      <p className="m-0 mt-0.5 text-sm text-[var(--text-color-secondary)]">
                        {task.description} · {task.progress}/{task.target}
                      </p>
                    </div>
                    <CwButton
                      size="small"
                      variant="outline"
                      disabled={
                        busy ||
                        task.status === 'claimed' ||
                        (task.status === 'in_progress' &&
                          task.task_key !== 'daily_checkin' &&
                          task.task_key !== 'watch_ad' &&
                          task.task_key !== 'daily_open_app')
                      }
                      onClick={() => void onTaskAction(task)}
                    >
                      {taskActionLabel(task)}
                    </CwButton>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}
      </CwDiv>

      {toast ? (
        <div
          className="pointer-events-none fixed bottom-24 left-1/2 z-[var(--z-index-scene-overlay)] -translate-x-1/2 rounded-full bg-[var(--overlay-scrim-dim)] px-4 py-2 text-sm text-white"
          role="status"
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}