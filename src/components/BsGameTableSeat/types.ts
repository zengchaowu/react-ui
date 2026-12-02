import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'
import type { ElementRegistry } from '@zengchaowu/shared/functions/game/cards/dealQueue'
import type { BsPlayingCardData } from '../BsPlayingCard/types'

/** 牌桌座位视图模型：环桌座位共用 */
export interface BsGameTableSeatModel {
  /** 座位序号 */
  index: number
  /** 昵称；为空表示空位 */
  name?: string | null
  /** 头像 */
  avatar?: string | null
  /** 积分 */
  chips?: AmountInput | null
  /** 次要状态：已弃牌 / 已看牌 / 闷牌中 / 下注额 */
  status?: string
  /** 角色或牌型标记：地主 / 农民 / 金花 / 豹子 */
  badge?: string
  /** 是否轮到自己行动 */
  isTurn?: boolean
  /** 空位可入座 */
  joinable?: boolean
  /** 入座请求中 */
  joining?: boolean
  /** 置灰（离桌 / 弃牌） */
  dimmed?: boolean
  /** 等待下一局 */
  pendingRound?: boolean
  /** 明牌 */
  cards?: BsPlayingCardData[]
  /** 明牌尺寸，默认 xs */
  cardSize?: 'xs' | 'sm' | 'md'
  /** 明牌向上叠放，避免横排顶到屏幕边缘 */
  cardStack?: boolean
  /** 无明牌时兜底显示几叠牌背 */
  cardCount?: number
  /** 轮到行动时的倒计时秒数 */
  turnSeconds?: number | null
  /** 本局下注额，贴在座位内侧 */
  bet?: AmountInput | null
  /** 下注阶段可点自己的座位押注 */
  bettable?: boolean
  /** 显式座位坐标（百分比），不传则由牌桌按人数自动排布 */
  position?: { x: number; y: number }
}

/** 座位组件属性 */
export interface BsGameTableSeatProps {
  /** 座位数据 */
  seat: BsGameTableSeatModel
  /** 发牌动画元素注册表 */
  elementRegistry?: ElementRegistry<HTMLElement>
  /** 点击空位入座（Vue `join`） */
  onJoin?: (index: number) => void
  /** 下注阶段点击自己的座位押注（Vue `bet`） */
  onBet?: (index: number) => void
}

/** 座位组件事件 */
export interface BsGameTableSeatEmits {
  /** 点击空位入座 */
  onJoin?: (index: number) => void
  /** 下注阶段点击自己的座位押注 */
  onBet?: (index: number) => void
}