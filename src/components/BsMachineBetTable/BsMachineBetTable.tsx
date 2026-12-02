import { formatAmount } from '@zengchaowu/shared/functions/money/amount'
import { showMessage } from '../../utils/appMessage'
import { useGameText } from '../../i18n/domains/game'
import './BsMachineBetTable.css'
import BsBetChipStack from '../BsBetChipStack/BsBetChipStack'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import BsGameChipToken from '../BsGameChipToken/BsGameChipToken'
import type {
  BsMachineBetTableActions,
  BsMachineBetTableProps,
  BsMachineBetTableState,
  MachineHistoryItem,
  MachineSymbol,
} from './types'

function createDefaultState(): BsMachineBetTableState {
  return {
    title: '',
    columns: 3,
    chips: [100, 500, 1000, 5000],
    chip: 100,
    symbols: [],
    history: [],
    result: null,
    round: 0,
    playerCount: 0,
    myChips: null,
    myBets: {},
    myTotalBet: 0n,
    myPayout: 0n,
    isBetting: false,
    isSettled: false,
    loading: false,
    actionLoading: false,
    error: null,
    actingCountdownSec: null,
    nextRoundCountdownSec: null,
  }
}

function createDefaultActions(): BsMachineBetTableActions {
  return {
    bet: () => {},
    showHistory: () => {},
    selectChip: () => {},
    poolOf: () => 0n,
  }
}

/**
 * 万人机台通用下注面板：下注区、筹码、倒计时、开奖记录由 state 驱动，
 * 数据获取与提交全部通过 actions 注入，组件本身不发请求。
 */
export default function BsMachineBetTable({
  state = createDefaultState(),
  actions = createDefaultActions(),
  rank,
  table,
}: BsMachineBetTableProps) {
  const t = useGameText()

  const statusText = (() => {
    if (state.loading && state.round <= 0) return t('game.machineBetTable.syncing')
    if (state.isBetting) {
      return t('game.machineBetTable.betting', {
        seconds: state.actingCountdownSec ?? 0,
      })
    }
    if (state.isSettled) {
      return t('game.machineBetTable.settled', {
        seconds: state.nextRoundCountdownSec ?? 0,
      })
    }
    return t('game.machineBetTable.waiting')
  })()

  const settleText = (() => {
    if (!state.isSettled || !state.result) return ''
    const net = state.myPayout - state.myTotalBet
    return net > 0n
      ? t('game.machineBetTable.netWin', { amount: formatAmount(net) })
      : ''
  })()

  function betOf(key: string) {
    return state.myBets[key] ?? 0n
  }

  async function onBet(symbol: MachineSymbol) {
    if (!state.isBetting) {
      showMessage(t('game.machineBetTable.notBetting'))
      return
    }
    const amount = state.chip
    if (state.myChips != null && BigInt(amount) > state.myChips) {
      showMessage(t('game.machineBetTable.insufficient'))
      return
    }
    await actions.bet(symbol.key, amount)
  }

  function chipSrc(value: number) {
    return state.chipImages?.[String(value)]
  }

  function roadItemTitle(item: MachineHistoryItem) {
    const summary = item.summary ? ` ${item.summary}` : ''
    return t('game.machineBetTable.roadItem', {
      round: item.round,
      winnerName: item.winnerName,
      summary,
    })
  }

  return (
    <div className="bs-mbt">
      {rank}
      <header className="bs-mbt__top">
        <div className="bs-mbt__brand">
          <span className="bs-mbt__title">{state.title}</span>
          <span className="bs-mbt__round">
            {t('game.machineBetTable.round', { round: state.round })}
          </span>
        </div>
        <div className="bs-mbt__meta">
          <span className="bs-mbt__chips">
            {t('game.machineBetTable.points')}{' '}
            {state.myChips != null ? <BsGameAmount value={state.myChips} /> : '-'}
          </span>
          <button
            type="button"
            className="bs-mbt__history"
            onClick={() => actions.showHistory()}
          >
            {t('game.machineBetTable.history')}
          </button>
        </div>
      </header>

      <p className="bs-mbt__status">
        {statusText}
        {state.playerCount ? (
          <span>
            {' '}
            · {t('game.machineBetTable.players', { count: state.playerCount })}
          </span>
        ) : null}
      </p>

      {typeof table === 'function'
        ? table({
            result: state.result,
            settleText,
            isSettled: state.isSettled,
            round: state.round,
          })
        : table}

      <section
        className="bs-mbt__areas"
        style={{ gridTemplateColumns: `repeat(${state.columns}, 1fr)` }}
      >
        {state.symbols.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`bs-mbt__area is-${item.key}`}
            disabled={!state.isBetting || state.actionLoading}
            data-bet-key={item.key}
            onClick={() => onBet(item)}
          >
            <b>{item.name}</b>
            <em>
              {t('game.machineBetTable.multiplier', { multiplier: item.multiplier })}
            </em>
            {betOf(item.key) || actions.poolOf(item.key) ? (
              <BsBetChipStack
                className="bs-mbt__area-chips"
                amount={betOf(item.key)}
                pool={actions.poolOf(item.key)}
              />
            ) : null}
          </button>
        ))}
      </section>

      <footer className="bs-mbt__dock">
        <div className="bs-mbt__chip-row">
          {state.chips.map((value) => (
            <BsGameChipToken
              key={value}
              value={value}
              src={chipSrc(value)}
              label={state.chipLabels?.[String(value)]}
              selected={state.chip === value}
              size="sm"
              onClick={() => actions.selectChip(value)}
            />
          ))}
        </div>
        <p className="bs-mbt__hint">
          {state.error ||
            (state.isBetting
              ? t('game.machineBetTable.hintBet', { chip: state.chip })
              : t('game.machineBetTable.hintWait'))}
        </p>
      </footer>

      {state.history.length ? (
        <div className="bs-mbt__road">
          {state.history.slice(-14).map((item) => (
            <span
              key={item.round}
              className={`bs-mbt__road-item is-${item.winner}`}
              title={roadItemTitle(item)}
            >
              {item.winnerName}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}