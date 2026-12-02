/** 回合操作按钮 */
export interface GameRoundAction {
  key: string
  label: string
  /** 金额等数值，单独一行显示；位数变化不会撑宽按钮，避免整条操作栏重排 */
  value?: number | string
  type?: 'primary' | 'default' | 'danger'
  disabled?: boolean
}

/** 回合操作栏属性 */
export interface BsGameRoundActionBarProps {
  actions: GameRoundAction[]
  loading?: boolean
  /** 点击操作按钮（Vue `action`） */
  onAction?: (key: string) => void
}

/** 回合操作栏事件 */
export interface BsGameRoundActionBarEmits {
  /** 点击操作按钮 */
  onAction?: (key: string) => void
}