import { useEffect, useLayoutEffect, type ReactNode } from 'react'
import { normalizeCwLocale, setCwLocale } from '../../i18n'

export interface CwLocaleProviderProps {
  /** 宿主语言标识，经 normalizeCwLocale 归一化（en* → en，其它 → zh-CN）。 */
  locale?: string | null
  children?: ReactNode
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * 组件库语言提供者：把宿主语言同步到组件库 i18n 单例。
 *
 * 用法：
 * ```tsx
 * <CwLocaleProvider locale={locale}>
 *   <App />
 * </CwLocaleProvider>
 * ```
 * 未包裹时组件库使用内置默认语言 `zh-CN`。
 */
export function CwLocaleProvider({ locale, children }: CwLocaleProviderProps) {
  const normalized = normalizeCwLocale(locale)

  // 首帧同步 + 语言变更时更新；用 layout effect 保证子组件首次绘制前语言已就位。
  useIsomorphicLayoutEffect(() => {
    setCwLocale(normalized)
  }, [normalized])

  return <>{children}</>
}