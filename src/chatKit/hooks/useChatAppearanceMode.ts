import { applyEffectiveAppTheme } from '@zengchaowu/shared/functions/chat/lib/chatAppearanceMode'
import { createUseAppearanceMode } from '../../hooks/createUseAppearanceMode'

const useAppearanceMode = createUseAppearanceMode({
  applyTheme: applyEffectiveAppTheme,
})

/**
 * 应用级外观（浅色 / 深色 / 自动），写入 localStorage 并同步 html data-theme。
 * 监听 storage 事件，其它 Tab/窗口修改外观时自动同步（对应 vue `useChatAppearanceMode`）。
 */
export function useChatAppearanceMode() {
  return useAppearanceMode()
}