import { useEffect, useMemo, useRef, useState } from 'react'
import { CwIcon } from '../CwIcon'
import { CwInfiniteScroll } from '../CwInfiniteScroll'
import { CwLoading } from '../CwLoading'
import { CwNavBar, CW_NAV_BAR_ICON_BUTTON_CLASS } from '../CwNavBar'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { formatAmount, parseAmount } from '@zengchaowu/shared/functions/money/amount'
import type { PointsRecord, WalletTransaction } from './types'
import { useAiChatListText } from '../../i18n/domains/aiChatList'
import { useCommonDictText } from '../../i18n/domains/commonDict'

export interface BsAiChatRecordsDialogProps {
  kind: 'points' | 'wallet'
  close: () => void
  narrow?: boolean
  /** 积分流水加载实现（kind 为 points 时必传） */
  loadPointsRecords?: (params: {
    limit?: number
    offset?: number
  }) => Promise<PointsRecord[]>
  /** 钱包流水加载实现（kind 为 wallet 时必传） */
  loadWalletTransactions?: (params: {
    limit?: number
    offset?: number
  }) => Promise<WalletTransaction[]>
}

type RecordRow = {
  id: number
  title: string
  time: string
  amountText: string
  income: boolean
  balanceAfter: string
  /** 完整时间（含秒），详情里展示 */
  timeFull: string
  /** 流水来源（source 原值），详情里展示 */
  source: string
  /** 关联单号，详情里展示 */
  relatedId: string
}

const PAGE_SIZE = 30

/** gameCode → 文案 key（与后端 game-play.registry 对齐，兼容历史流水） */
const GAME_SOURCE_LABEL_KEYS: Record<string, string> = {
  zhajinhua: 'commonDict.game.zhajinhua',
  'texas-holdem': 'commonDict.game.texasHoldem',
  suoha: 'commonDict.game.suoha',
  fishing: 'commonDict.game.fishing',
  qzpj: 'commonDict.game.qzpj',
  qznn: 'commonDict.game.qznn',
  pdq: 'commonDict.game.pdq',
  'lucky-dice': 'commonDict.game.luckyDice',
  brnn: 'commonDict.game.brnn',
  tbnn: 'commonDict.game.tbnn',
  blackjack: 'commonDict.game.blackjack',
  'shuihu-slot': 'commonDict.game.shuihuSlot',
  doudizhu: 'commonDict.game.doudizhu',
  sangong: 'commonDict.game.sangong',
  ttz: 'commonDict.game.ttz',
  baccarat: 'commonDict.game.baccarat',
  sss: 'commonDict.game.sss',
  hh: 'commonDict.game.hh',
  ft: 'commonDict.game.ft',
  xlch: 'commonDict.game.xlch',
  'fruit-machine': 'commonDict.game.fruitMachine',
  'mercedes-bmw': 'commonDict.game.mercedesBmw',
  'birds-beasts': 'commonDict.game.birdsBeasts',
  'five-star': 'commonDict.game.fiveStar',
}

/** 通用来源 → 文案 key（详情里展示） */
const SOURCE_LABEL_KEYS: Record<string, string> = {
  ...GAME_SOURCE_LABEL_KEYS,
  checkin: 'commonDict.source.checkin',
  welfare: 'commonDict.source.welfare',
  ad_reward: 'commonDict.source.adReward',
  ai: 'commonDict.source.ai',
  generic: 'commonDict.source.generic',
  lottery: 'commonDict.source.lottery',
  purchase: 'commonDict.source.purchase',
  points_purchase: 'commonDict.source.pointsPurchase',
  game_betting_bet: 'commonDict.source.gameBettingBet',
  game_betting_transfer: 'commonDict.source.gameBettingTransfer',
  game_betting_extract: 'commonDict.source.gameBettingExtract',
  recharge: 'commonDict.source.recharge',
  membership_purchase: 'commonDict.source.membershipPurchase',
  membership: 'commonDict.source.membership',
  im_wallet: 'commonDict.source.imWallet',
}

/**
 * 后端历史流水里的泛化描述（协议值，不翻译）：命中后改用 source 对应的游戏名。
 */
const RECORD_DESC_TABLE_BET = '牌桌下注' // i18n-ignore: 后端流水描述协议值
const RECORD_DESC_TABLE_PAYOUT = '牌桌派彩' // i18n-ignore: 后端流水描述协议值

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatTime(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatTimeFull(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${formatTime(iso)}:${pad(d.getSeconds())}`
}

/** 积分 / 余额记录弹窗：窄屏为整页、宽屏为 modal 内容 */
export default function BsAiChatRecordsDialog({
  kind,
  close,
  narrow = false,
  loadPointsRecords,
  loadWalletTransactions,
}: BsAiChatRecordsDialogProps) {
  const t = useAiChatListText()
  const tDict = useCommonDictText()

  const title = t(
    kind === 'points'
      ? 'aiChatList.records.pointsTitle'
      : 'aiChatList.records.walletTitle',
  )
  const emptyText = t(
    kind === 'points'
      ? 'aiChatList.records.pointsEmpty'
      : 'aiChatList.records.walletEmpty',
  )

  /** 游戏展示名：随语言切换重新翻译 */
  const gameSourceLabels = useMemo<Record<string, string>>(() => {
    const labels: Record<string, string> = {}
    for (const [code, key] of Object.entries(GAME_SOURCE_LABEL_KEYS)) {
      labels[code] = tDict(key)
    }
    return labels
  }, [tDict])

  /** 来源展示名：随语言切换重新翻译 */
  const sourceLabels = useMemo<Record<string, string>>(() => {
    const labels: Record<string, string> = {}
    for (const [code, key] of Object.entries(SOURCE_LABEL_KEYS)) {
      labels[code] = tDict(key)
    }
    return labels
  }, [tDict])

  function sourceLabel(source: string): string {
    return sourceLabels[source.trim()] ?? source
  }

  /** 历史流水里牌桌类描述是泛化的「牌桌下注/派彩」，用 source 补上游戏名 */
  function resolveTitle(description: string, source: string, income: boolean): string {
    const raw = description.trim()
    if (raw === RECORD_DESC_TABLE_BET || raw === RECORD_DESC_TABLE_PAYOUT) {
      const game = gameSourceLabels[source.trim()]
      if (game) {
        return raw === RECORD_DESC_TABLE_BET
          ? t('aiChatList.records.bet', { name: game })
          : t('aiChatList.records.payout', { name: game })
      }
    }
    return raw || (income ? t('aiChatList.records.income') : t('aiChatList.records.expense'))
  }

  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [rows, setRows] = useState<RecordRow[]>([])
  const [hasMore, setHasMore] = useState(true)
  /** 当前展开详情的记录 id */
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const rowsRef = useRef<RecordRow[]>(rows)
  rowsRef.current = rows

  const hasMoreRef = useRef(hasMore)
  hasMoreRef.current = hasMore

  const loadingMoreRef = useRef(loadingMore)
  loadingMoreRef.current = loadingMore

  function mapPointsRecord(r: PointsRecord): RecordRow {
    const income = r.direction === 'in'
    const amount = parseAmount(r.amount as never)
    const absAmount = amount < 0n ? -amount : amount
    return {
      id: r.id,
      title: resolveTitle(r.description ?? '', r.source ?? '', income),
      time: formatTime(r.created_at),
      amountText: `${income ? '+' : '-'}${formatAmount(absAmount)}`,
      income,
      balanceAfter: t('aiChatList.records.balance', {
        amount: formatAmount(r.balance_after as never),
      }),
      timeFull: formatTimeFull(r.created_at),
      source: r.source ?? '',
      relatedId: r.related_id ?? '',
    }
  }

  function mapWalletTransaction(r: WalletTransaction): RecordRow {
    const income = r.direction === 'in'
    return {
      id: r.id,
      title: resolveTitle(r.description ?? '', r.source ?? '', income),
      time: formatTime(r.created_at),
      amountText: `${income ? '+' : '-'}¥${Math.abs(r.amount).toFixed(2)}`,
      income,
      balanceAfter: t('aiChatList.records.balance', {
        amount: `¥${Number(r.balance_after).toFixed(2)}`,
      }),
      timeFull: formatTimeFull(r.created_at),
      source: r.source ?? '',
      relatedId: r.related_id ?? '',
    }
  }

  async function loadPage(offset: number): Promise<RecordRow[]> {
    if (kind === 'points') {
      const list = await loadPointsRecords?.({
        limit: PAGE_SIZE,
        offset,
      })
      return (list ?? []).map(mapPointsRecord)
    }
    const list = await loadWalletTransactions?.({
      limit: PAGE_SIZE,
      offset,
    })
    return (list ?? []).map(mapWalletTransaction)
  }

  async function loadInitial() {
    setLoading(true)
    setErrorText('')
    try {
      const page = await loadPage(0)
      setRows(page)
      setHasMore(page.length >= PAGE_SIZE)
    } catch (e) {
      setErrorText(apiErrorMessageFrom(e) || t('aiChatList.records.loadFailed'))
    } finally {
      setLoading(false)
    }
  }

  async function loadMore() {
    if (loadingMoreRef.current || !hasMoreRef.current) return
    setLoadingMore(true)
    try {
      const page = await loadPage(rowsRef.current.length)
      setRows([...rowsRef.current, ...page])
      setHasMore(page.length >= PAGE_SIZE)
    } catch (e) {
      setErrorText(apiErrorMessageFrom(e) || t('aiChatList.records.loadFailed'))
    } finally {
      setLoadingMore(false)
    }
  }

  function toggleRow(id: number) {
    setExpandedId(expandedId === id ? null : id)
  }

  const loadInitialRef = useRef(loadInitial)
  loadInitialRef.current = loadInitial

  useEffect(() => {
    void loadInitialRef.current()
  }, [])

  function renderDetailRow(row: RecordRow) {
    return (
      <dl
        className="m-0 mt-3 rounded-lg bg-[var(--bg-color-secondarycontainer)] p-3 text-xs"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-between gap-3 py-1">
          <dt className="shrink-0 text-[var(--text-color-secondary)]">
            {t('aiChatList.records.type')}
          </dt>
          <dd className="m-0 text-right text-[var(--text-color-primary)]">
            {row.income
              ? t(
                  kind === 'points'
                    ? 'aiChatList.records.pointsIncome'
                    : 'aiChatList.records.walletIncome',
                )
              : t(
                  kind === 'points'
                    ? 'aiChatList.records.pointsExpense'
                    : 'aiChatList.records.walletExpense',
                )}
          </dd>
        </div>
        {row.source ? (
          <div className="flex justify-between gap-3 py-1">
            <dt className="shrink-0 text-[var(--text-color-secondary)]">
              {t('aiChatList.records.source')}
            </dt>
            <dd className="m-0 text-right text-[var(--text-color-primary)]">
              {sourceLabel(row.source)}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3 py-1">
          <dt className="shrink-0 text-[var(--text-color-secondary)]">
            {t('aiChatList.records.time')}
          </dt>
          <dd className="m-0 text-right tabular-nums text-[var(--text-color-primary)]">
            {row.timeFull || row.time}
          </dd>
        </div>
        <div className="flex justify-between gap-3 py-1">
          <dt className="shrink-0 text-[var(--text-color-secondary)]">
            {t('aiChatList.records.balanceAfter')}
          </dt>
          <dd className="m-0 text-right tabular-nums text-[var(--text-color-primary)]">
            {row.balanceAfter}
          </dd>
        </div>
        {row.relatedId ? (
          <div className="flex justify-between gap-3 py-1">
            <dt className="shrink-0 text-[var(--text-color-secondary)]">
              {t('aiChatList.records.relatedId')}
            </dt>
            <dd className="m-0 break-all text-right text-[var(--text-color-primary)]">
              {row.relatedId}
            </dd>
          </div>
        ) : null}
      </dl>
    )
  }

  return (
    <div
      className={[
        'ai-chat-records flex min-h-0 flex-col',
        narrow
          ? `ai-chat-records--page h-full bg-[var(--bg-color-container)] ${APP_OVERLAY_SAFE_BOTTOM_CLASS}`
          : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {narrow ? (
        <div
          className={['shrink-0 bg-[var(--bg-color-container)]', APP_OVERLAY_SAFE_TOP_CLASS]
            .filter(Boolean)
            .join(' ')}
        >
          <CwNavBar
            appearance="full-width"
            bordered={false}
            title={title}
            titleAlign="absolute"
            className="shrink-0"
            innerClass="px-1.5"
            texts={{ ariaLabel: title }}
            leftSlot={
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('aiChatList.common.back')}
                onClick={close}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
            }
          />
        </div>
      ) : null}

      {loading && rows.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <CwLoading type="spinner" size="small" />
        </div>
      ) : (
        <CwInfiniteScroll
          className={['min-h-0 min-w-0', narrow ? 'flex-1' : '']
            .filter(Boolean)
            .join(' ')}
          pullDownEnabled={false}
          pullUpEnabled={hasMore && !loadingMore && !loading}
          triggerPullUp={loadMore}
        >
          <div className="box-border flex min-h-full flex-col pb-5">
            {errorText && rows.length === 0 ? (
              <p className="m-0 px-4 pt-6 text-center text-sm text-[var(--text-color-secondary)]">
                {errorText}
              </p>
            ) : rows.length === 0 ? (
              <p className="m-0 px-4 pt-6 text-center text-sm text-[var(--text-color-secondary)]">
                {emptyText}
              </p>
            ) : (
              <ul className="m-0 list-none p-0">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="border-b border-[var(--border-color)] px-4 py-3"
                    onClick={() => toggleRow(row.id)}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-sm text-[var(--text-color-primary)]">
                          {row.title}
                        </p>
                        <p className="m-0 mt-1 text-xs text-[var(--text-color-secondary)]">
                          {row.time}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={[
                            'm-0 text-sm font-semibold tabular-nums',
                            row.income
                              ? 'text-[var(--success-color)]'
                              : 'text-[var(--text-color-primary)]',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {row.amountText}
                        </p>
                        <p className="m-0 mt-0.5 text-xs tabular-nums text-[var(--text-color-secondary)]">
                          {row.balanceAfter}
                        </p>
                      </div>
                    </div>

                    {expandedId === row.id ? renderDetailRow(row) : null}
                  </li>
                ))}
              </ul>
            )}

            {loadingMore ? (
              <div className="flex justify-center pt-4">
                <CwLoading type="spinner" size="small" />
              </div>
            ) : !hasMore && rows.length > 0 ? (
              <p className="m-0 pt-4 text-center text-xs text-[var(--text-color-secondary)]">
                {t('aiChatList.records.noMore')}
              </p>
            ) : null}
          </div>
        </CwInfiniteScroll>
      )}
    </div>
  )
}