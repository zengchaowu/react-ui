/** 筹码步进器属性 */
export interface BsGameChipStepperProps {
  /** 面值列表（升序） */
  values: number[]
  /** 当前面值（Vue `v-model`） */
  value: number
  /** 面值变化回调（Vue `update:modelValue`） */
  onChange?: (value: number) => void
}

/** 筹码步进器事件 */
export interface BsGameChipStepperEmits {
  /** 面值变化（Vue `update:modelValue`） */
  onChange?: (value: number) => void
}