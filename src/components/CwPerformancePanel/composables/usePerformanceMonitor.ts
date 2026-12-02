import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  EventListener,
  PerformanceData,
  PerformanceEvent,
  PerformanceMonitorOptions,
  PerformancePlugin,
} from '@zengchaowu/shared/functions/performance-monitor/types/plugin'
import { PerformanceMonitor } from '@zengchaowu/shared/functions/performance-monitor/core/PerformanceMonitor'

/** 只包含常用方法的接口 */
export interface IPerformanceMonitor {
  start: () => void
  stop: () => void
  destroy: () => void
  getPlugin: (name: string) => PerformancePlugin | undefined
  getAllData: () => Record<string, PerformanceData>
  on: (event: PerformanceEvent, listener: EventListener) => void
  off: (event: PerformanceEvent, listener: EventListener) => void
}

export interface UsePerformanceMonitorOptions extends PerformanceMonitorOptions {
  autoStart?: boolean
  autoStop?: boolean
}

/**
 * React 版返回普通值（Vue 版是 ref）；语言/数据变化由内部 state 触发重渲染。
 */
export interface UsePerformanceMonitorReturn {
  monitor: IPerformanceMonitor | null
  isRunning: boolean
  data: Record<string, PerformanceData>
  start: () => void
  stop: () => void
  destroy: () => void
  on: (event: PerformanceEvent, listener: (data: PerformanceData) => void) => void
  off: (event: PerformanceEvent, listener: (data: PerformanceData) => void) => void
}

export function usePerformanceMonitor(
  options: UsePerformanceMonitorOptions = {},
): UsePerformanceMonitorReturn {
  const [monitor, setMonitor] = useState<IPerformanceMonitor | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [data, setData] = useState<Record<string, PerformanceData>>({})
  const realMonitorRef = useRef<PerformanceMonitor | null>(null)

  const { autoStart = true, autoStop = true, ...monitorOptions } = options

  useEffect(() => {
    const realMonitor = new PerformanceMonitor(monitorOptions)
    realMonitorRef.current = realMonitor

    const wrapper: IPerformanceMonitor = {
      start: () => realMonitor.start(),
      stop: () => realMonitor.stop(),
      destroy: () => realMonitor.destroy(),
      getPlugin: (name: string) => realMonitor.getPlugin(name),
      getAllData: () => realMonitor.getAllData(),
      on: (event, listener) => realMonitor.on(event, listener),
      off: (event, listener) => realMonitor.off(event, listener),
    }
    setMonitor(wrapper)

    realMonitor.on('data', (performanceData: PerformanceData) => {
      setData((prev) => ({ ...prev, [performanceData.type]: performanceData }))
    })
    realMonitor.on('start', () => setIsRunning(true))
    realMonitor.on('stop', () => setIsRunning(false))

    if (autoStart) wrapper.start()

    return () => {
      if (autoStop) wrapper.destroy()
      realMonitorRef.current = null
      setMonitor(null)
      setIsRunning(false)
      setData({})
    }
    // 与 Vue 版一致：options 只在首次挂载时生效
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = useCallback(() => realMonitorRef.current?.start(), [])
  const stop = useCallback(() => realMonitorRef.current?.stop(), [])
  const destroy = useCallback(() => {
    realMonitorRef.current?.destroy()
    realMonitorRef.current = null
    setMonitor(null)
    setIsRunning(false)
    setData({})
  }, [])
  const on = useCallback(
    (event: PerformanceEvent, listener: (data: PerformanceData) => void) => {
      realMonitorRef.current?.on(event, listener)
    },
    [],
  )
  const off = useCallback(
    (event: PerformanceEvent, listener: (data: PerformanceData) => void) => {
      realMonitorRef.current?.off(event, listener)
    },
    [],
  )

  return { monitor, isRunning, data, start, stop, destroy, on, off }
}