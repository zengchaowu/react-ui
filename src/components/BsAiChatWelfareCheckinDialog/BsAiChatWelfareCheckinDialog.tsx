import { useEffect, useRef, useState } from 'react'
import { CwButton } from '../CwButton'
import { CwIcon } from '../CwIcon'
import { showCwToast } from '../CwToast/showCwToast'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatWelfareHome } from './types'

export interface BsAiChatWelfareCheckinDialogProps {
  /** 外层已拉到的福利首页数据：直接渲染，避免弹窗先矮后高的重排 */
  initialHome?: AiChatWelfareHome | null
  /** 签到成功后通知外层刷新任务列表 */
  onChanged?: () => void
  close?: () => void
  /** 宿主注入：拉取福利首页 */
  fetchHome: () => Promise<AiChatWelfareHome>
  /** 宿主注入：执行签到 */
  checkin: () => Promise<unknown>
}

function describeError(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) {
    return String((e as { message?: unknown }).message ?? e)
  }
  return String(e)
}

const SKELETON_DAYS = [1, 2, 3, 4, 5, 6, 7]

/** 福利签到日历弹窗内容 */
export default function BsAiChatWelfareCheckinDialog({
  initialHome,
  onChanged,
  fetchHome,
  checkin,
}: BsAiChatWelfareCheckinDialogProps) {
  const t = useAiChatUserText()

  const [home, setHome] = useState<AiChatWelfareHome | null>(initialHome ?? null)
  const [busy, setBusy] = useState(false)

  const checkinData = home?.checkin ?? null
  const days = checkinData?.days ?? []
  const todayPoints = days.find((d) => d.is_today)?.points ?? 0

  const fetchHomeRef = useRef(fetchHome)
  fetchHomeRef.current = fetchHome
  const onChangedRef = useRef(onChanged)
  onChangedRef.current = onChanged

  async function load() {
    try {
      setHome(await fetchHomeRef.current())
    } catch (e) {
      showCwToast({
        message: describeError(e),
        type: 'fail',
        position: 'top',
        duration: 2500,
      })
    }
  }

  async function signIn() {
    if (busy || !checkinData || checkinData.today_checked_in) return
    setBusy(true)
    try {
      await checkin()
      await load()
      onChangedRef.current?.()
    } catch (e) {
      showCwToast({
        message: describeError(e),
        type: 'fail',
        position: 'top',
        duration: 2500,
      })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-[var(--text-color-secondary)]">
        {t('aiChatUser.checkin.streak', { days: checkinData?.consecutive_days ?? 0 })}
      </p>

      {home ? (
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((d) => (
            <div
              key={d.day}
              className={[
                'relative flex flex-col items-center gap-1 rounded-lg border px-0 pb-1.5 pt-2',
                d.checked
                  ? 'border-[var(--brand-color-6)] bg-[var(--brand-color-1)]'
                  : d.is_today
                    ? 'border-[var(--brand-color-6)] bg-[var(--bg-color-container)] shadow-[inset_0_0_0_1px_var(--brand-color-6)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-color-container)]',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span
                className={[
                  'inline-flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full text-[0.6875rem] font-semibold leading-none tabular-nums',
                  d.checked
                    ? 'bg-[var(--brand-color-6)] text-[var(--text-color-anti)]'
                    : 'bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-secondary)]',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {d.checked ? (
                  <CwIcon name="common--status--check-line" prefix="icon" size={0.75} />
                ) : (
                  d.day
                )}
              </span>
              <span
                className={[
                  'text-[0.625rem] leading-none tabular-nums',
                  d.checked || d.is_today
                    ? 'font-semibold text-[var(--brand-color-6)]'
                    : 'text-[var(--text-color-secondary)]',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                +{d.points}
              </span>
              {d.is_today ? (
                <span className="absolute -top-2 rounded-full bg-[var(--brand-color-6)] px-1 text-[0.5625rem] leading-[1.3] text-[var(--text-color-anti)]">
                  {t('aiChatUser.checkin.today')}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        // 占位骨架：与日历同结构同高度，避免加载完成后弹窗高度突然变高
        <div className="grid grid-cols-7 gap-1.5" aria-busy="true">
          {SKELETON_DAYS.map((n) => (
            <div
              key={n}
              className="relative flex flex-col items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] px-0 pb-1.5 pt-2 opacity-60"
            >
              <span className="inline-flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full bg-[var(--bg-color-secondarycontainer)] text-[0.6875rem] font-semibold leading-none tabular-nums text-[var(--text-color-secondary)]" />
              <span className="block h-2.5 w-4 rounded bg-[var(--bg-color-secondarycontainer)]" />
            </div>
          ))}
        </div>
      )}

      <CwButton
        type="primary"
        className="w-full"
        disabled={busy || !checkinData || checkinData.today_checked_in}
        onClick={() => {
          void signIn()
        }}
      >
        {!checkinData
          ? t('aiChatUser.checkin.loading')
          : checkinData.today_checked_in
            ? t('aiChatUser.checkin.checkedIn')
            : t('aiChatUser.checkin.signIn', { points: todayPoints })}
      </CwButton>
    </div>
  )
}