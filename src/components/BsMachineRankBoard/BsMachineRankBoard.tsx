import { useEffect, useMemo, useRef, useState } from 'react'
import { CwAvatar } from '../CwAvatar'
import { useGameText } from '../../i18n/domains/game'
import { formatAmount } from '@zengchaowu/shared/functions/money/amount'
import {
  buildChipFlight,
  chipTierOf,
  collectNewRankRows,
  filterVisibleRankRows,
  pickRankRowBets,
  pickTopRankRows,
  resolveServerClockOffset,
  type MachineRankClock,
} from '@zengchaowu/shared/functions/game/betting/machineRank'
import type {
  BsMachineRankBoardProps,
  BsMachineRankRow,
} from '@zengchaowu/ui-shared/components/BsMachineRankBoard/types'
import type { BsMachineRankBoardHandlers } from './types'
import {
  machineRankBoardBase,
  resolveChipTierBackground,
  resolveChipTierTextColor,
} from './styles'

type BsMachineRankBoardComponentProps = BsMachineRankBoardProps &
  BsMachineRankBoardHandlers

/** 连赢标签：标签文本由后端下发（协议值，不翻译），命中则高亮 */
const STREAK_TAG_HINT = '连赢' // i18n-ignore: 后端下发的标签文本

/**
 * 万人机台通用投注排行榜：右侧浮动，默认只露一条头像签，
 * 点一下横向展开成侧栏（无遮罩、不挡机台），机器人下注时从头像抛筹码到对应下注区。
 */
export default function BsMachineRankBoard({
  rows,
  round,
  playerCount,
  serverNow = null,
  fallbackAvatar = '',
  betTargetAttr = 'data-bet-key',
  miniCount = 3,
  texts: textsProp,
  onBotBet,
  onOpenChange,
}: BsMachineRankBoardComponentProps) {
  const t = useGameText()

  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const tabRef = useRef<HTMLButtonElement | null>(null)

  const i18nTexts = {
    title: t('game.rankBoard.title'),
    roundTemplate: t('game.rankBoard.round'),
    peopleTemplate: t('game.rankBoard.people'),
    empty: t('game.rankBoard.empty'),
    expandLabel: t('game.rankBoard.expand'),
    collapseLabel: t('game.rankBoard.collapse'),
    miniLabel: t('game.rankBoard.mini'),
    meTag: t('game.rankBoard.me'),
  }

  const texts = { ...i18nTexts, ...(textsProp ?? {}) }
  const totalPlayers = playerCount ?? rows.length
  const roundLabel = texts.roundTemplate.replace('{round}', String(round))
  const peopleLabel = texts.peopleTemplate.replace('{count}', String(totalPlayers))

  /* ---------------- 服务端时钟校准 ---------------- */

  const clockRef = useRef<MachineRankClock>({ offset: 0, ready: false })
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const localNow = Date.now()
    const next = resolveServerClockOffset(serverNow, localNow, clockRef.current)
    clockRef.current = next
    setNowMs(localNow + next.offset)
  }, [serverNow])

  /** 已经到点的机器人：时间没到的不进榜单 */
  const visibleRows = useMemo(
    () => filterVisibleRankRows(rows, nowMs),
    [rows, nowMs],
  )

  /** 收起时只露前几个头像，够表达「有人在押」就行 */
  const miniRows = useMemo(
    () => pickTopRankRows(visibleRows, miniCount),
    [visibleRows, miniCount],
  )

  function rankBadgeClass(index: number): string {
    if (index === 0) return machineRankBoardBase.noTop1
    if (index === 1) return machineRankBoardBase.noTop2
    if (index === 2) return machineRankBoardBase.noTop3
    return machineRankBoardBase.no
  }

  /* ---------------- 展开 / 收起 ---------------- */

  const openRef = useRef(open)
  openRef.current = open

  function setOpenValue(value: boolean) {
    if (openRef.current === value) return
    openRef.current = value
    setOpen(value)
    onOpenChange?.(value)
  }

  function toggleOpen() {
    setOpenValue(!openRef.current)
  }

  /** 点面板外的任何地方都收起，避免挡着机台 */
  function onDocPointerDown(event: Event) {
    if (!openRef.current) return
    const root = rootRef.current
    if (root && event.target instanceof Node && root.contains(event.target)) return
    setOpenValue(false)
  }

  /* ---------------- 筹码飞入动画 ---------------- */

  const flyTimersRef = useRef(new Set<ReturnType<typeof setTimeout>>())
  /** 当前局已经处理过的行，只有新出现的机器人才抛筹码 */
  const seenRoundRef = useRef(-1)
  const seenRef = useRef(new Set<string>())

  function later(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      flyTimersRef.current.delete(timer)
      fn()
    }, ms)
    flyTimersRef.current.add(timer)
  }

  function flyChip(
    row: BsMachineRankRow,
    key: string,
    amount: BsMachineRankRow['totalBet'],
  ) {
    const target = document.querySelector<HTMLElement>(`[${betTargetAttr}="${key}"]`)
    if (!target) return
    const rect = target.getBoundingClientRect()
    // 下注区收起来（不可见 / 滑到屏幕外）时不飞，等下一枚再说
    if (rect.width <= 0 || rect.height <= 0) return
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return

    const avatar = openRef.current
      ? rootRef.current?.querySelector<HTMLElement>(`[data-rank-avatar="${row.id}"]`)
      : null
    // 收起时头像在屏幕外，改从右侧标签位置抛出去
    const source = (avatar ?? tabRef.current)?.getBoundingClientRect()
    if (!source) return

    const startX = source.left + source.width / 2
    const startY = source.top + source.height / 2
    const endX = rect.left + rect.width / 2
    const endY = rect.top + rect.height / 2
    const tier = chipTierOf(amount)

    const chip = document.createElement('i')
    chip.className = machineRankBoardBase.flyChip
    chip.dataset.tier = tier
    chip.textContent = tier
    chip.style.left = `${startX}px`
    chip.style.top = `${startY}px`
    chip.style.background = resolveChipTierBackground(tier)
    chip.style.color = resolveChipTierTextColor(tier)
    document.body.appendChild(chip)

    if (typeof chip.animate !== 'function') {
      chip.remove()
      return
    }

    const flight = buildChipFlight(startX, startY, endX, endY)
    const animation = chip.animate(flight.keyframes as Keyframe[], {
      duration: flight.duration,
      easing: flight.easing,
    })
    const cleanup = () => chip.remove()
    animation.onfinish = cleanup
    animation.oncancel = cleanup
  }

  function scheduleFlies(list: BsMachineRankRow[]) {
    if (list.some((row) => row.bot && row.bets)) {
      onBotBet?.({ round, rows: list })
    }
    for (const row of list) {
      if (!row.bot || !row.bets) continue
      // 每个机器人最多飞两枚，一次抛太多会糊成一片
      pickRankRowBets(row, 2).forEach(([key, amount], index) => {
        later(() => flyChip(row, key, amount), index * 160 + Math.random() * 240)
      })
    }
  }

  /** 用可见行 id 串做监听键，行集合变化时才补动画 */
  const visibleIdsKey = visibleRows.map((row) => row.id).join(',')

  useEffect(() => {
    const current = visibleRows
    // 新一局：首帧里的机器人当作「本来就在」，不补动画
    if (round !== seenRoundRef.current) {
      seenRoundRef.current = round
      seenRef.current.clear()
      for (const row of current) seenRef.current.add(row.id)
      return
    }
    const fresh = collectNewRankRows(current, seenRef.current)
    if (fresh.length === 0) return
    // Vue 的 nextTick：等 DOM 更新后再量坐标
    const tick = setTimeout(() => scheduleFlies(fresh), 0)
    flyTimersRef.current.add(tick)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, visibleIdsKey])

  useEffect(() => {
    document.addEventListener('pointerdown', onDocPointerDown, true)
    document.addEventListener('touchstart', onDocPointerDown, true)
    // 250ms 走一次本地时钟，机器人到点就出现，不依赖服务端推送
    const clockTimer = setInterval(() => {
      setNowMs(Date.now() + clockRef.current.offset)
    }, 250)

    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown, true)
      document.removeEventListener('touchstart', onDocPointerDown, true)
      clearInterval(clockTimer)
      for (const timer of flyTimersRef.current) clearTimeout(timer)
      flyTimersRef.current.clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!(round > 0)) return null

  return (
    <div ref={rootRef} className={machineRankBoardBase.root}>
      <section
        className={[
          machineRankBoardBase.panel,
          open ? machineRankBoardBase.panelOpen : machineRankBoardBase.panelClosed,
        ].join(' ')}
        aria-label={texts.title}
      >
        <header className={machineRankBoardBase.head}>
          <div className={machineRankBoardBase.titles}>
            <b className={machineRankBoardBase.title}>{texts.title}</b>
            <span className={machineRankBoardBase.sub}>
              {roundLabel} · {peopleLabel}
            </span>
          </div>
          <button
            type="button"
            className={machineRankBoardBase.closeButton}
            aria-label={texts.collapseLabel}
            onClick={() => setOpenValue(false)}
          >
            ›
          </button>
        </header>

        <ol className={machineRankBoardBase.list}>
          {visibleRows.map((row, index) => (
            <li
              key={row.id}
              className={[
                machineRankBoardBase.row,
                row.isMe ? machineRankBoardBase.rowMe : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className={rankBadgeClass(index)}>{index + 1}</span>
              <CwAvatar
                className={machineRankBoardBase.avatar}
                src={row.avatar}
                fallbackSrc={fallbackAvatar}
                size={1.35}
                data-rank-avatar={row.id}
              />
              <span className={machineRankBoardBase.name}>
                {row.name}
                {row.isMe ? (
                  <em className={machineRankBoardBase.meTag}>{texts.meTag}</em>
                ) : null}
                {(row.tags ?? []).slice(0, 2).map((tag) => (
                  <i
                    key={tag}
                    className={[
                      machineRankBoardBase.tag,
                      tag.includes(STREAK_TAG_HINT) ? machineRankBoardBase.tagHot : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {tag}
                  </i>
                ))}
              </span>
              <span className={machineRankBoardBase.bet}>
                {formatAmount(row.totalBet)}
              </span>
            </li>
          ))}
        </ol>

        {visibleRows.length === 0 ? (
          <p className={machineRankBoardBase.empty}>{texts.empty}</p>
        ) : null}
      </section>

      <button
        ref={tabRef}
        type="button"
        className={machineRankBoardBase.tab}
        aria-label={texts.expandLabel}
        aria-expanded={open}
        style={{ display: open ? 'none' : undefined }}
        onClick={toggleOpen}
      >
        <span className={machineRankBoardBase.tabIconStack} aria-hidden="true">
          {miniRows.map((row) => (
            <CwAvatar
              key={row.id}
              className={machineRankBoardBase.miniAvatar}
              src={row.avatar}
              fallbackSrc={fallbackAvatar}
              size={1.1}
            />
          ))}
        </span>
        <span className={machineRankBoardBase.tabLabel}>{texts.miniLabel}</span>
      </button>
    </div>
  )
}