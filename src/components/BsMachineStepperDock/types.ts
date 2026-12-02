import type { ReactNode } from 'react'

/** 万人机台筹码步进坞属性 */
export interface BsMachineStepperDockProps {
  /** 面值列表（升序） */
  values: number[]
  /** 当前面值（Vue `v-model`） */
  value: number
  /** 默认插槽（右侧操作按钮） */
  children?: ReactNode
  /** 面值变化回调（Vue `update:modelValue`） */
  onChange?: (value: number) => void
}

/** 万人机台筹码步进坞事件 */
export interface BsMachineStepperDockEmits {
  /** 面值变化（Vue `update:modelValue`） */
  onChange?: (value: number) => void
}