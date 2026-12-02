import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'
import type { AppTheme } from '@zengchaowu/shared/functions/dom/appTheme'
import { resolveCapacitorSystemBarsStyleForAppTheme } from '@zengchaowu/shared/functions/capacitor/resolveCapacitorSystemBarsStyle'

type SystemBarsPlugin = {
  setStyle: (args: { style: number }) => Promise<void>
  Style?: { Dark: number; Light: number }
}

/** 将系统栏图标/文字与应用 effective 主题对齐：暗色背景用浅色图标，浅色背景用深色图标。 */
export async function syncCapacitorSystemBarsWithTheme(theme: AppTheme): Promise<void> {
  const { isNativePlatform, systemBarsSdk } = readCapacitorRuntimeConfig()
  if (!isNativePlatform?.()) return
  const SystemBars = systemBarsSdk as SystemBarsPlugin | undefined
  if (!SystemBars?.setStyle) return
  try {
    const style = resolveCapacitorSystemBarsStyleForAppTheme(theme)
    await SystemBars.setStyle({
      style: style === 'dark'
        ? (SystemBars.Style?.Dark ?? 0)
        : (SystemBars.Style?.Light ?? 1),
    })
  } catch (e) {
    console.warn('[capacitor] sync system bars failed', e)
  }
}