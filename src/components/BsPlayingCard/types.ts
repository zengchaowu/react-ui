import type { ElementRegistry } from '@zengchaowu/shared/functions/game/cards/dealQueue'

/** 牌面数据：只描述显示所需字段，规则字段由各游戏自行扩展 */
export interface BsPlayingCardData {
  /** 花色：hearts / diamonds / clubs / spades / joker */
  suit: string
  /** 点数：A~K / 2~10 / small / big */
  rank: string | number
  /** 是否盖牌 */
  hidden?: boolean
  /** 稳定 key，同时用于发牌动画追踪 */
  uid?: string
  /** 暗牌翻开中 */
  flipping?: boolean
}

/** 牌面尺寸：xs~lg 用于牌桌小牌，regular/compact/mini 用于手牌 */
export type BsPlayingCardSize = 'xs' | 'sm' | 'md' | 'lg' | 'regular' | 'compact' | 'mini'

/** 牌面组件属性 */
export interface BsPlayingCardProps {
  /** 牌面数据 */
  card: BsPlayingCardData
  /** 尺寸 */
  size?: BsPlayingCardSize
  /** 发牌动画追踪 uid；缺省用牌自带的 uid */
  cardDomUid?: string
  /** 发牌动画元素注册表；不传则不参与飞牌动画 */
  elementRegistry?: ElementRegistry<HTMLElement>
  /** Vue `class` 透传 */
  className?: string
}