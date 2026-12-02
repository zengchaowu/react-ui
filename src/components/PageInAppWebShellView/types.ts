/**
 * Electron preload 注入的 `window.zcwShell` 能力（仅壳内可见）。
 *
 * 该类型与 AI 对话域共用，定义在 `components/aiChat/types`，此处仅转出，
 * 避免主入口 barrel 出现同名重复导出。
 */
export type { InAppWebShellBridge } from '../aiChat/types'