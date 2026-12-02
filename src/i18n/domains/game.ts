/** 游戏文案：下注、牌型、机台等 BsBet* / BsCard* / BsMachine* / BsGame* 组件。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  card: {
    jokerBig: '大王',
    jokerSmall: '小王',
  },
  chipStepper: {
    decrease: '减小面值',
    increase: '增大面值',
  },
  chipToken: {
    ariaLabel: '筹码 {value}',
  },
  raiseSheet: {
    title: '加注金额',
    close: '关闭',
    inputLabel: '加注数额',
    presetMin: '最低',
    presetDouble: '2 倍',
    presetTimesFive: '5 倍',
    presetAllIn: '全下',
    hint: '最低 {min} · 当前可用 {max}',
    confirm: '确认加注',
  },
  settle: {
    netWin: '本局净赚',
    countUnit: '×{count} 灯',
    countdown: '{countdown} 秒后开下一局',
  },
  soundToggle: {
    on: '开启声音',
    off: '关闭声音',
  },
  table: {
    dealer: '庄',
    pot: '底池',
    deck: '牌堆',
    you: '你',
    waitingOthers: '等待其他玩家…',
    emptySeat: '空位',
    joining: '入座中…',
    join: '点击入座',
    nextRound: '下局',
  },
  machineBetCell: {
    ariaLabel: '押注 {name}，赔率 {multiplier} 倍',
  },
  machineBetSheet: {
    ariaLabel: '下注面板',
  },
  machineBetTable: {
    syncing: '同步牌桌…',
    betting: '下注中 {seconds}s',
    settled: '开奖 {seconds}s 后下一局',
    waiting: '等待开局…',
    netWin: '本局净赚 {amount}',
    notBetting: '当前不在下注时间',
    insufficient: '积分不足',
    round: '第 {round} 期',
    points: '积分',
    history: '记录',
    players: '{count} 人下注',
    multiplier: '{multiplier} 倍',
    hintBet: '点击下注区押 {chip} 积分',
    hintWait: '等待下一局开始',
    roadItem: '{round}期 {winnerName}{summary}',
  },
  machineChipDock: {
    label: '面值',
  },
  rankBoard: {
    title: '投注排行',
    round: '第 {round} 局',
    people: '{count} 人在场',
    empty: '等待玩家下注…',
    expand: '展开投注排行榜',
    collapse: '收起排行榜',
    mini: '投注榜',
    me: '我',
  },
  topBar: {
    round: '第 {round} 局',
    itemTitle: '第 {round} 局{name}',
    points: '积分',
    historyTitle: '记录',
  },
}

export const en: I18nTranslation = {
  card: {
    jokerBig: 'Big Joker',
    jokerSmall: 'Small Joker',
  },
  chipStepper: {
    decrease: 'Decrease chip value',
    increase: 'Increase chip value',
  },
  chipToken: {
    ariaLabel: 'Chip {value}',
  },
  raiseSheet: {
    title: 'Raise Amount',
    close: 'Close',
    inputLabel: 'Raise amount',
    presetMin: 'Min',
    presetDouble: '2×',
    presetTimesFive: '5×',
    presetAllIn: 'All in',
    hint: 'Min {min} · Available {max}',
    confirm: 'Confirm raise',
  },
  settle: {
    netWin: 'Net win',
    countUnit: '×{count} lights',
    countdown: 'Next round in {countdown}s',
  },
  soundToggle: {
    on: 'Turn sound on',
    off: 'Turn sound off',
  },
  table: {
    dealer: 'Dealer',
    pot: 'Pot',
    deck: 'Deck',
    you: 'You',
    waitingOthers: 'Waiting for other players…',
    emptySeat: 'Empty seat',
    joining: 'Joining…',
    join: 'Tap to join',
    nextRound: 'Next round',
  },
  machineBetCell: {
    ariaLabel: 'Bet {name}, odds {multiplier}×',
  },
  machineBetSheet: {
    ariaLabel: 'Betting panel',
  },
  machineBetTable: {
    syncing: 'Syncing table…',
    betting: 'Betting {seconds}s',
    settled: 'Draw in {seconds}s, next round follows',
    waiting: 'Waiting for the round to start…',
    netWin: 'Net win {amount}',
    notBetting: 'Betting is closed',
    insufficient: 'Insufficient points',
    round: 'Round {round}',
    points: 'Points',
    history: 'History',
    players: '{count} betting',
    multiplier: '{multiplier}×',
    hintBet: 'Tap a bet area to wager {chip} points',
    hintWait: 'Waiting for the next round',
    roadItem: 'Round {round} · {winnerName}{summary}',
  },
  machineChipDock: {
    label: 'Value',
  },
  rankBoard: {
    title: 'Betting Ranking',
    round: 'Round {round}',
    people: '{count} online',
    empty: 'Waiting for bets…',
    expand: 'Expand betting ranking',
    collapse: 'Collapse ranking',
    mini: 'Ranking',
    me: 'Me',
  },
  topBar: {
    round: 'Round {round}',
    itemTitle: 'Round {round}{name}',
    points: 'Points',
    historyTitle: 'History',
  },
}

export const useGameText = createCwDomainI18n('game', zhCN, en)