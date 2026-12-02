/** 单枚筹码属性 */
export interface BsGameChipTokenProps {
  /** 筹码面值 */
  value: number
  /** 是否选中（上浮 + 发光环） */
  selected?: boolean
  /** 是否禁用 */
  disabled?: boolean
  /** 待确认押注（虚线高亮） */
  draft?: boolean
  /** pick 可点击筹码；table 仅展示 */
  variant?: 'pick' | 'table'
  size?: 'sm' | 'md'
  /** 真机筹码贴图；有图时改用贴图，不再画 CSS 圆环 */
  src?: string
  /** 面值展示文案；大面额可用 1k / 10w 缩写，避免撑出筹码 */
  label?: string
  /** Vue `@click` 透传（父组件监听根节点 click） */
  onClick?: () => void
}