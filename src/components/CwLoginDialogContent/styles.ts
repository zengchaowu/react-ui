import { cwLoginDialogBase as baseStyles } from '../CwLoginDialog/styles'
import type { CwLoginDialogStyles } from './types'

/**
 * 登录内容区样式表：与 vue-ui `CwLoginDialog/styles.ts` 同源，
 * 这里补齐 React 侧 `CwLoginDialog/styles.ts` 尚未包含的一键登录入口类名。
 */
export const cwLoginDialogBase: CwLoginDialogStyles = {
  ...baseStyles,
  /** 一键登录入口：弹层底部固定行（窄屏），水平居中；内边距与 rootStacked 对齐 */
  oneTapEntryWrap: 'flex w-full shrink-0 flex-row justify-center px-5 pb-5 pt-2',
  /** 一键登录入口按钮：纯文字，无边框无底色 */
  oneTapEntry:
    'inline-flex items-center justify-center border-0 bg-transparent px-3 py-2 text-sm leading-none outline-none focus:outline-none cursor-pointer touch-manipulation text-[var(--brand-color-6)] hover:opacity-90 active:opacity-70 disabled:cursor-default disabled:opacity-50',
}