/**
 * CwPerformancePanel — 性能监控面板组件
 *
 * 依赖关系：
 *   纯逻辑（types / utils / core / plugins）→ @zengchaowu/shared
 *   React 组件（本文件 + hook + plugin）→ @zengchaowu/react-ui
 */

export { CwPerformancePanel } from './CwPerformancePanel'
export type { CwPerformancePanelProps } from './CwPerformancePanel'

// Hook
export { usePerformanceMonitor } from './composables/usePerformanceMonitor'
export type {
  IPerformanceMonitor,
  UsePerformanceMonitorOptions,
  UsePerformanceMonitorReturn,
} from './composables/usePerformanceMonitor'

// 全局实例管理
export {
  performanceMonitorPlugin,
  getGlobalPerformanceMonitor,
  startGlobalPerformanceMonitor,
  stopGlobalPerformanceMonitor,
  destroyGlobalPerformanceMonitor,
  getGlobalPerformanceData,
} from './plugins/performanceMonitorPlugin'
export type { PerformanceMonitorPluginOptions } from './plugins/performanceMonitorPlugin'

// 面板专用工具函数
export {
  formatDataForPanel,
  getStatusColor,
  safeFixed,
  type PerformancePanelTranslate,
} from './utils/panel'

// 从 shared 重新导出常用核心类型，方便使用者统一从组件库导入
export { PerformanceMonitor } from '@zengchaowu/shared/functions/performance-monitor/core/PerformanceMonitor'
export { BasePlugin } from '@zengchaowu/shared/functions/performance-monitor/core/BasePlugin'
export { FPSPlugin } from '@zengchaowu/shared/functions/performance-monitor/plugins/FPSPlugin'
export { WhiteScreenPlugin } from '@zengchaowu/shared/functions/performance-monitor/plugins/WhiteScreenPlugin'
export { NetworkPlugin } from '@zengchaowu/shared/functions/performance-monitor/plugins/NetworkPlugin'
export { MemoryPlugin } from '@zengchaowu/shared/functions/performance-monitor/plugins/MemoryPlugin'
export { PageLoadPlugin } from '@zengchaowu/shared/functions/performance-monitor/plugins/PageLoadPlugin'
export type {
  PerformanceData,
  PerformancePlugin,
  PluginOptions,
  PerformanceMonitorOptions,
  PerformanceEvent,
  EventListener,
} from '@zengchaowu/shared/functions/performance-monitor/types/plugin'
export {
  DEFAULT_PLUGIN_OPTIONS,
  DEFAULT_GLOBAL_OPTIONS,
} from '@zengchaowu/shared/functions/performance-monitor/types/plugin'
export type { FPSData } from '@zengchaowu/shared/functions/performance-monitor/types/fps'
export type { WhiteScreenData } from '@zengchaowu/shared/functions/performance-monitor/types/whiteScreen'
export type { NetworkData } from '@zengchaowu/shared/functions/performance-monitor/types/network'
export type { MemoryData } from '@zengchaowu/shared/functions/performance-monitor/types/memory'
export type { PageLoadData } from '@zengchaowu/shared/functions/performance-monitor/types/pageLoad'