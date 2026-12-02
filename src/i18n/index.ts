import { useSyncExternalStore } from 'react'
import { createReactive } from '@zengchaowu/shared/reactive/createReactive'
import { createReactiveI18n } from '@zengchaowu/shared/reactive/createReactiveI18n'
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'

/** 组件库内置语言，宿主通过 CwLocaleProvider 覆盖。 */
export type CwLocale = 'zh-CN' | 'en'

/** 未提供 CwLocaleProvider 时使用的语言，保证 Storybook 与单独引用可直接渲染。 */
export const CW_DEFAULT_LOCALE: CwLocale = 'zh-CN'

const SUPPORTED_LOCALES: CwLocale[] = ['zh-CN', 'en']

/** 把宿主的语言标识归一化到组件库内置语言。 */
export function normalizeCwLocale(value: string | null | undefined): CwLocale {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (normalized.startsWith('en')) return 'en'
  return CW_DEFAULT_LOCALE
}

type SubscribableI18n = ReturnType<typeof createReactiveI18n> & {
  subscribe: (listener: () => void) => () => void
}

/**
 * 文案按域注册：每个 `domains/<domain>.ts` 在自己被 import 时注册一次，
 * 组件只 import 自己用到的域，未使用的域不会进入业务包。
 * 首个域注册时创建实例，后续域通过 addMessages 合并。
 */
let cwI18n: SubscribableI18n | null = null

/** 当前组件库语言（模块级单例，供 useSyncExternalStore 读取）。 */
let currentLocale: CwLocale = CW_DEFAULT_LOCALE

/** 语言订阅者；React 通过 useCwLocale 订阅，语言切换时触发重渲染。 */
const localeListeners = new Set<() => void>()

function emitLocaleChange(): void {
  for (const listener of localeListeners) listener()
}

function subscribeCwLocale(listener: () => void): () => void {
  localeListeners.add(listener)
  return () => {
    localeListeners.delete(listener)
  }
}

function ensureCwI18n(zh: I18nTranslation, en: I18nTranslation): SubscribableI18n {
  if (!cwI18n) {
    cwI18n = createReactiveI18n(
      {
        defaultLocale: CW_DEFAULT_LOCALE,
        fallbackLocale: CW_DEFAULT_LOCALE,
        messages: {
          'zh-CN': zh,
          en,
        },
      },
      {
        createReactive,
        log: () => {},
        warn: () => {},
      },
    ) as SubscribableI18n
    if (currentLocale !== CW_DEFAULT_LOCALE) cwI18n.setLocale(currentLocale)
  } else {
    cwI18n.addMessages('zh-CN', zh)
    cwI18n.addMessages('en', en)
  }
  return cwI18n
}

/**
 * 注册一个文案域并返回该域的 `useXxxText()`。
 *
 * 用法（在 `src/i18n/domains/<domain>.ts` 末尾）：
 * ```ts
 * export const useCwXxxText = createCwDomainI18n('xxx', zhCN, en)
 * ```
 * 组件侧只 import 这个 hook 并 `const t = useCwXxxText()`，
 * 打包时就只会带上该域文案。
 */
export function createCwDomainI18n(
  domain: string,
  zh: I18nTranslation,
  en: I18nTranslation,
  options?: { spread?: boolean },
): () => (key: string, params?: Record<string, unknown>) => string {
  // 普通域以文件名作命名空间；域内已自带多个命名空间（designer / tpCherry / deviceFarm 等）时直接展开。
  const zhMessages = (options?.spread ? zh : { [domain]: zh }) as I18nTranslation
  const enMessages = (options?.spread ? en : { [domain]: en }) as I18nTranslation
  const instance = ensureCwI18n(zhMessages, enMessages)
  return () => {
    // 订阅语言变化，组件才能在切换语言后重新渲染。
    useCwLocale()
    return (key: string, params?: Record<string, unknown>) => instance.t(key, params)
  }
}

/** 读取当前组件库语言（非响应式）。 */
export function getCwLocale(): CwLocale {
  return currentLocale
}

/** 设置组件库语言，供 CwLocaleProvider 调用。 */
export function setCwLocale(locale: string | null | undefined): void {
  const next = normalizeCwLocale(locale)
  if (currentLocale === next) return
  currentLocale = next
  cwI18n?.setLocale(next)
  emitLocaleChange()
}

/** 组件库支持的语言列表。 */
export function getCwLocales(): CwLocale[] {
  return [...SUPPORTED_LOCALES]
}

/**
 * 在非组件上下文（纯函数 / 工具）读取当前语言文案，不做订阅。
 * 组件内仍应使用 `useXxxText()`，才能随语言切换重渲染。
 */
export function translateCwText(key: string, params?: Record<string, unknown>): string {
  if (!cwI18n) return key
  return cwI18n.t(key, params)
}

/** 组件内获取当前语言，语言切换时自动重渲染。 */
export function useCwLocale(): CwLocale {
  return useSyncExternalStore(subscribeCwLocale, getCwLocale, getCwLocale)
}

/**
 * 当前组件库语言（订阅型）。
 *
 * Vue 端的 `cwLocale` 是 computed ref；React 端等价写法是调用该 hook：
 * `const locale = cwLocale()`。
 */
export const cwLocale = useCwLocale