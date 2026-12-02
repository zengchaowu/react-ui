import type { ReactNode } from 'react'
import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'
import type { ElementRegistry } from '@zengchaowu/shared/functions/game/cards/dealQueue'
import type { BsPlayingCardData } from '../BsPlayingCard/types'
import type { BsGameTableSeatModel } from '../BsGameTableSeat/types'

/** 牌桌中央：底池 / 公共牌 / 最近出牌 */
export interface BsGameTableCenterModel {
  /** 中央文案 */
  label?: string
  /** 底池 */
  pot?: AmountInput | null
  /** 公共牌 */
  cards?: BsPlayingCardData[]
  /** 提示文案 */
  hint?: string
}

/** 庄家区 */
export interface BsGameTableDealerModel {
  /** 庄家标签 */
  label?: string
  /** 庄家点数 */
  total?: number | string
  /** 庄家明牌 */
  cards: BsPlayingCardData[]
}

/** 顶部底牌（斗地主） */
export interface BsGameTableTopCardsModel {
  /** 底牌标签 */
  label: string
  /** 底牌 */
  cards: BsPlayingCardData[]
}

/** 牌靴余量 */
export interface BsGameTableDeckModel {
  /** 牌靴标签 */
  label?: string
  /** 剩余张数；为空时不渲染 */
  count?: number | null
}

/** 牌桌皮肤：all 牌类牌桌共用同一套木桌 + 绒面 */
export type BsGameTableVariant = 'blackjack' | 'texas-holdem' | 'zhajinhua' | 'doudizhu'

/** 牌桌组件属性 */
export interface BsGameTableBoardProps {
  /** 玩法皮肤标记，仅用于外围样式挂钩 */
  variant?: BsGameTableVariant | string
  /** 环桌座位 */
  seats: BsGameTableSeatModel[]
  /** 中央内容 */
  center?: BsGameTableCenterModel | null
  /** 庄家区（21 点） */
  dealer?: BsGameTableDealerModel | null
  /** 顶部底牌（斗地主） */
  topCards?: BsGameTableTopCardsModel | null
  /** 牌靴余量 */
  deck?: BsGameTableDeckModel | null
  /** 左上角状态文案 */
  statusText?: string
  /** 状态文案高亮（快超时） */
  urgent?: boolean
  /** 绒面水印文字 */
  watermark?: string
  /** 发牌动画元素注册表 */
  elementRegistry?: ElementRegistry<HTMLElement>
  /** 默认插槽（浮层等内容） */
  children?: ReactNode
  /** 点击空位入座（Vue `seat-join`） */
  onSeatJoin?: (index: number) => void
  /** 下注阶段点击自己座位押注（Vue `seat-bet`） */
  onSeatBet?: (index: number) => void
}

/** 牌桌组件事件 */
export interface BsGameTableBoardEmits {
  /** 点击空位入座 */
  onSeatJoin?: (index: number) => void
  /** 下注阶段点击自己座位押注 */
  onSeatBet?: (index: number) => void
}