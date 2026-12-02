/** 通用浮窗入口：右下角悬浮按钮 + 浮窗标题栏文案（命名空间由 locales 注册时的文件名提供）。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  close: '关闭',
  minimize: '最小化',
  maximize: '全屏',
  restore: '还原',
}

export const en: I18nTranslation = {
  close: 'Close',
  minimize: 'Minimize',
  maximize: 'Maximize',
  restore: 'Restore',
}

export const useCommonFloatingEntryText = createCwDomainI18n('commonFloatingEntry', zhCN, en)
