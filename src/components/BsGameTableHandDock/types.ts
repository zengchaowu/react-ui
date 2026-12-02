import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'
import type { ElementRegistry } from '@zengchaowu/shared/functions/game/cards/dealQueue'
import type { BsPlayingCardData } from '../BsPlayingCard/types'
import type { GameRoundAction } from '../BsGameRoundActionBar/types'

/** 底部手牌坞里的「我」信息 */
export interface BsGameHandDockMe {
  /** 昵称 */
  name?: string | null
  /** 头像 */
  avatar?: string | null
  /** 积分 */
  chips?: AmountInput | null
  /** 角色 / 牌型徽标 */
  badge?: string
  /** 次要状态文案 */
  status?: string
}

/** 底部手牌坞属性 */
export interface BsGameTableHandDockProps {
  /** 当前玩家信息；为空时不渲染 */
  me: BsGameHandDockMe | null
  /** 手牌 */
  cards: BsPlayingCardData[]
  /** 操作按钮 */
  actions?: GameRoundAction[]
  /** 是否展示操作栏 */
  showActions?: boolean
  /** 操作提交中 */
  loading?: boolean
  /** 手牌可点选 / 拖选 */
  selectable?: boolean
  /** 已选中的牌 key */
  selectedKeys?: string[]
  /** 牌的稳定 key，默认 花色:点数 */
  cardKeyFn?: (card: BsPlayingCardData) => string
  /** 发牌动画 DOM 追踪 uid */
  cardDomUid?: (card: BsPlayingCardData, index: number) => string | undefined
  /** 拖选时按游戏规则解析选牌 */
  resolveDragKeys?: (from: number, to: number) => string[]
  /** 信息行提示，缺省用 me.status */
  hint?: string
  /** 手牌上方的等待文案（如下局开始） */
  pendingText?: string
  /** 发牌动画元素注册表 */
  elementRegistry?: ElementRegistry<HTMLElement>
  /** 点击操作按钮（Vue `action`） */
  onAction?: (key: string) => void
  /** 点选单张牌（Vue `toggle`） */
  onToggle?: (card: BsPlayingCardData) => void
  /** 拖选结果（Vue `select-keys`） */
  onSelectKeys?: (keys: string[]) => void
}

/** 底部手牌坞事件 */
export interface BsGameTableHandDockEmits {
  /** 点击操作按钮 */
  onAction?: (key: string) => void
  /** 点选单张牌 */
  onToggle?: (card: BsPlayingCardData) => void
  /** 拖选结果 */
  onSelectKeys?: (keys: string[]) => void
}