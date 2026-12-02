/**
 * 面板专用工具函数（格式化 + 状态颜色）
 * 依赖 shared 中的纯类型
 */
import '../../../i18n/domains/commonLayout'
import { translateCwText } from '../../../i18n'
import type { PerformanceData } from '@zengchaowu/shared/functions/performance-monitor/types/plugin'
import type { FPSData } from '@zengchaowu/shared/functions/performance-monitor/types/fps'
import type { WhiteScreenData } from '@zengchaowu/shared/functions/performance-monitor/types/whiteScreen'
import type { NetworkData } from '@zengchaowu/shared/functions/performance-monitor/types/network'
import type { MemoryData } from '@zengchaowu/shared/functions/performance-monitor/types/memory'
import type { PageLoadData } from '@zengchaowu/shared/functions/performance-monitor/types/pageLoad'

/** 文案函数（默认取组件库当前语言，不订阅） */
export type PerformancePanelTranslate = (
  key: string,
  params?: Record<string, unknown>,
) => string

// 安全格式化数字
export const safeFixed = (val: any, unit = '', digits = 1): string => {
  return typeof val === 'number' && !isNaN(val) ? val.toFixed(digits) + unit : '-'
}

// 格式化性能数据用于面板显示
export const formatDataForPanel = (
  name: string,
  data: PerformanceData,
  t: PerformancePanelTranslate = translateCwText,
): string => {
  switch (data.type) {
    case 'fps': {
      const fpsData = data as FPSData
      return t('commonLayout.performancePanel.fpsValue', {
        fps: safeFixed(fpsData.fps, '', 1),
        avg: safeFixed(fpsData.averageFPS, '', 1),
      })
    }
    case 'white-screen': {
      const whiteScreenData = data as WhiteScreenData
      return t('commonLayout.performancePanel.whiteScreenValue', {
        value: whiteScreenData.isWhiteScreen
          ? t('commonLayout.performancePanel.yes')
          : t('commonLayout.performancePanel.no'),
        duration: safeFixed(whiteScreenData.duration, 'ms', 1),
      })
    }
    case 'network':
      return t('commonLayout.performancePanel.networkValue', {
        ms: safeFixed((data as NetworkData).total, 'ms', 1),
      })
    case 'memory':
      return t('commonLayout.performancePanel.memoryValue', {
        mb: safeFixed((data as MemoryData).value, 'MB', 1),
        usage: safeFixed((data as MemoryData).memoryUsage, '%', 1),
      })
    case 'page-load':
      return t('commonLayout.performancePanel.pageLoadValue', {
        ms: safeFixed((data as PageLoadData).value, 'ms', 1),
      })
    default:
      return t('commonLayout.performancePanel.defaultValue', {
        name,
        value: safeFixed(data.value, data.unit, 1),
      })
  }
}

// 获取性能状态颜色
export const getStatusColor = (data: PerformanceData): string => {
  switch (data.type) {
    case 'fps': {
      const fps = (data as FPSData).fps
      if (fps <= 15) return 'var(--error-color-4)'
      if (fps <= 30) return 'var(--warning-color-4)'
      return 'var(--success-color-4)'
    }
    case 'white-screen':
      return (data as WhiteScreenData).isWhiteScreen
        ? 'var(--error-color-4)'
        : 'var(--success-color-4)'
    case 'network': {
      const networkTime = (data as NetworkData).total
      if (networkTime < 100) return 'var(--success-color-4)'
      if (networkTime < 500) return 'var(--warning-color-4)'
      return 'var(--error-color-4)'
    }
    case 'memory': {
      const memoryUsage = (data as MemoryData).memoryUsage
      if (memoryUsage < 70) return 'var(--success-color-4)'
      if (memoryUsage < 90) return 'var(--warning-color-4)'
      return 'var(--error-color-4)'
    }
    case 'page-load': {
      const loadTime = (data as PageLoadData).value
      if (loadTime < 1000) return 'var(--success-color-4)'
      if (loadTime < 3000) return 'var(--warning-color-4)'
      return 'var(--error-color-4)'
    }
    default:
      return 'var(--success-color-4)'
  }
}