import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { PerformanceMonitor } from '@zengchaowu/shared/functions/performance-monitor/core/PerformanceMonitor'
import { CwPerformancePanel } from '../CwPerformancePanel'

export interface PerformanceMonitorPluginOptions extends Record<string, any> {
  useGlobalInstance?: boolean
  /** 保留字段：Vue 版用于挂到 app.config.globalProperties，React 版不适用 */
  name?: string
  log?: (msg: string, data: any) => void
}

let globalMonitor: PerformanceMonitor | null = null
let panelRoot: Root | null = null

/**
 * React 版性能监控插件：宿主启动时调用 `performanceMonitorPlugin.install(options)`。
 * `global.showPanel` 为 true 时把面板挂到 body。
 */
export const performanceMonitorPlugin = {
  install(options: PerformanceMonitorPluginOptions = {}) {
    const {
      useGlobalInstance = true,
      name: _name,
      log,
      ...monitorOptions
    } = options

    if (!useGlobalInstance) return

    globalMonitor = new PerformanceMonitor({
      ...monitorOptions,
      global: {
        ...(monitorOptions.global || {}),
        log,
      },
    })

    // 自动挂载性能监控面板组件到 body
    if (monitorOptions.global?.showPanel) {
      const container = document.createElement('div')
      container.id = 'cw-performance-panel-root'
      document.body.appendChild(container)
      panelRoot = createRoot(container)
      panelRoot.render(createElement(CwPerformancePanel, { monitor: globalMonitor }))
    }
  },
}

// 获取全局监控器实例
export function getGlobalPerformanceMonitor(): PerformanceMonitor | null {
  return globalMonitor
}

// 开始全局监控
export function startGlobalPerformanceMonitor(): void {
  globalMonitor?.start()
}

// 停止全局监控
export function stopGlobalPerformanceMonitor(): void {
  globalMonitor?.stop()
}

// 销毁全局监控器
export function destroyGlobalPerformanceMonitor(): void {
  globalMonitor?.destroy()
  globalMonitor = null
  panelRoot?.unmount()
  panelRoot = null
}

// 获取全局监控数据
export function getGlobalPerformanceData() {
  return globalMonitor?.getAllData()
}