import { createArrow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/arrow'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'

/** Chat 内 CwPopup 默认定位插件（无插件时 popup 无法计算坐标，会一直处于 hidden） */
export const chatCwPopupPlugins = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
  createArrow({
    margin: 8,
    arrowClass:
      'h-2 w-2 border-[var(--border-color)] bg-[var(--bg-color-container)]',
  }),
]

/** 毛玻璃菜单气泡箭头（与 glass-frosted 面板同色，避免实心底露馅） */
export const chatGlassMenuPopupPlugins = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
  createArrow({
    margin: 8,
    arrowClass: [
      'h-2 w-2',
      'border-[color-mix(in_srgb,var(--border-color)_55%,transparent)]',
      'bg-[color-mix(in_srgb,var(--bg-color-container)_92%,transparent)]',
    ].join(' '),
  }),
]