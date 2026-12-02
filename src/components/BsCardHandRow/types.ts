import type { ElementRegistry } from '@zengchaowu/shared/functions/game/cards/dealQueue'
import type { BsPlayingCardData } from '../BsPlayingCard/types'

/** 手牌排列方式 */
export type BsCardHandRowLayout = 'spread' | 'fan' | 'stack' | 'column'

/** 手牌行属性 */
export interface BsCardHandRowProps {
  /** 手牌 */
  cards: BsPlayingCardData[]
  /** 紧凑牌面（默认 true） */
  compact?: boolean
  /** spread 平铺 / fan 横向轻叠 / stack 横向叠背 / column 竖排朝庄家 */
  layout?: BsCardHandRowLayout
  /** 迷你牌面 */
  mini?: boolean
  /** 是否可点选 / 拖选 */
  selectable?: boolean
  /** 已选中的牌 key */
  selectedKeys?: string[]
  /** 牌的稳定 key，默认 花色:点数 */
  cardKeyFn?: (card: BsPlayingCardData) => string
  /** 发牌动画 DOM 追踪 uid */
  resolveCardDomUid?: (card: BsPlayingCardData, index: number) => string | undefined
  /** 拖选时按游戏规则解析选牌（如斗地主牌型推断） */
  resolveDragKeys?: (fromIndex: number, toIndex: number) => string[]
  /** 发牌动画元素注册表，透传给每张牌 */
  elementRegistry?: ElementRegistry<HTMLElement>
  /** 点选单张牌（Vue `toggle`） */
  onToggle?: (card: BsPlayingCardData) => void
  /** 拖选结果（Vue `select-keys`） */
  onSelectKeys?: (keys: string[]) => void
}

/** 手牌行事件 */
export interface BsCardHandRowEmits {
  /** 点选单张牌 */
  onToggle?: (card: BsPlayingCardData) => void
  /** 拖选结果 */
  onSelectKeys?: (keys: string[]) => void
}