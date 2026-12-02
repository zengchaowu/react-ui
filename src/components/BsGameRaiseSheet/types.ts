/** 加注面板属性 */
export interface BsGameRaiseSheetProps {
  /** 是否展示 */
  open: boolean
  /** 最小加注额 */
  min: number
  /** 当前可用上限（全下） */
  max: number
  /** 步进（筹码面值），用于取整 */
  step?: number
  /** 提交中：禁用确认 */
  loading?: boolean
  /** 面板标题 */
  title?: string
  /** 关闭面板回调（Vue `close`） */
  onClose?: () => void
  /** 确认加注回调（Vue `confirm`） */
  onConfirm?: (amount: number) => void
}

/** 加注面板事件 */
export interface BsGameRaiseSheetEmits {
  /** 关闭面板 */
  onClose?: () => void
  /** 确认加注金额 */
  onConfirm?: (amount: number) => void
}