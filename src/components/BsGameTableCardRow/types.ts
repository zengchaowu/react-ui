import type { ElementRegistry } from '@zengchaowu/shared/functions/game/cards/dealQueue'
import type { BsPlayingCardData } from '../BsPlayingCard/types'

/** 牌桌小牌尺寸 */
export type BsGameTableCardRowSize = 'xs' | 'sm' | 'md' | 'lg'

/** 牌桌一行牌属性 */
export interface BsGameTableCardRowProps {
  /** 牌面数据 */
  cards: BsPlayingCardData[]
  /** 牌面尺寸 */
  size?: BsGameTableCardRowSize
  /** 轻叠牌距（rem）：0 表示平铺 */
  overlap?: number
  /** row 横向排开；column 向上叠（新牌盖在旧牌上方） */
  direction?: 'row' | 'column'
  /** 发牌动画元素注册表 */
  elementRegistry?: ElementRegistry<HTMLElement>
  /** Vue `class` 透传 */
  className?: string
}