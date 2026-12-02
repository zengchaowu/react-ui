/** 筹码选择条属性 */
export interface BsBetChipPickerProps {
  /** 可选筹码面值（从低到高） */
  values: readonly number[]
  /** 当前选中的筹码面值（Vue `v-model`） */
  value: number
  /** 面值 → 真机筹码贴图；缺省画 CSS 筹码 */
  chipImages?: Record<string, string>
  /** 面值 → 展示文案（大面额缩写），缺省直接用面值 */
  chipLabels?: Record<string, string>
  /** 筹码尺寸 */
  size?: 'sm' | 'md'
  /** 选中筹码回调（Vue `update:modelValue`） */
  onChange?: (value: number) => void
}

/** 筹码选择条事件 */
export interface BsBetChipPickerEmits {
  /** 选中筹码（Vue `update:modelValue`） */
  onChange?: (value: number) => void
}