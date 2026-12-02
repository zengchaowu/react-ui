import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react'
import { PerformanceMonitor } from '@zengchaowu/shared/functions/performance-monitor/core/PerformanceMonitor'
import type { PerformanceData } from '@zengchaowu/shared/functions/performance-monitor/types/plugin'
import { useCommonLayoutText } from '../../i18n/domains/commonLayout'
import { formatDataForPanel, getStatusColor } from './utils/panel'

export interface CwPerformancePanelProps {
  monitor: PerformanceMonitor
  refreshInterval?: number
}

/** 可拖拽的性能监控面板（fixed 定位，显示各插件最新数据）。 */
export function CwPerformancePanel({
  monitor,
  refreshInterval = 1000,
}: CwPerformancePanelProps) {
  const t = useCommonLayoutText()
  const supported = useMemo(() => PerformanceMonitor.getSupportedMonitors(), [])

  const [left, setLeft] = useState(40)
  const [top, setTop] = useState(40)
  const [dragging, setDragging] = useState(false)
  const [allData, setAllData] = useState<Record<string, PerformanceData>>({})

  const panelRef = useRef<HTMLDivElement | null>(null)
  const dragOffsetRef = useRef({ x: 0, y: 0 })

  const clampPosition = useCallback((clientX: number, clientY: number) => {
    const rect = panelRef.current?.getBoundingClientRect()
    const panelWidth = rect?.width ?? 300
    const panelHeight = rect?.height ?? 180
    const maxLeft = window.innerWidth - panelWidth
    const maxTop = window.innerHeight - panelHeight
    setLeft(Math.max(0, Math.min(maxLeft, clientX - dragOffsetRef.current.x)))
    setTop(Math.max(0, Math.min(maxTop, clientY - dragOffsetRef.current.y)))
  }, [])

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragging) return
      clampPosition(e.clientX, e.clientY)
    },
    [clampPosition, dragging],
  )

  const onMouseUp = useCallback(() => {
    setDragging(false)
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }, [onMouseMove])

  const onTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!dragging) return
      e.preventDefault()
      e.stopPropagation()
      const touch = e.touches[0]
      if (!touch) return
      clampPosition(touch.clientX, touch.clientY)
    },
    [clampPosition, dragging],
  )

  const onTouchEnd = useCallback(
    (e: TouchEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setDragging(false)
      document.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('touchend', onTouchEnd)
    },
    [onTouchMove],
  )

  const onMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const rect = panelRef.current?.getBoundingClientRect()
    if (!rect) return
    dragOffsetRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    setDragging(true)
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  const onTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const rect = panelRef.current?.getBoundingClientRect()
    const touch = e.touches[0]
    if (!rect || !touch) return
    dragOffsetRef.current = { x: touch.clientX - rect.left, y: touch.clientY - rect.top }
    setDragging(true)
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    document.addEventListener('touchend', onTouchEnd)
  }

  // 性能数据定时刷新
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (monitor) setAllData(monitor.getAllData())
    }, refreshInterval)
    return () => window.clearInterval(timer)
  }, [monitor, refreshInterval])

  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.removeEventListener('touchmove', onTouchMove)
      document.removeEventListener('touchend', onTouchEnd)
    }
  }, [onMouseMove, onMouseUp, onTouchMove, onTouchEnd])

  const formattedData = useMemo(() => {
    const rows: { text: string; color: string; type: string }[] = []
    Object.entries(allData).forEach(([name, data]) => {
      // 动态隐藏不支持的监控项
      if (!supported[data.type]) return
      rows.push({
        text: formatDataForPanel(name, data, t),
        color: getStatusColor(data),
        type: data.type,
      })
    })
    return rows
  }, [allData, supported, t])

  const panelStyle: CSSProperties = { left: `${left}px`, top: `${top}px` }

  return (
    <div
      ref={panelRef}
      className={`cw-performance-panel fixed z-[var(--z-index-toast)] box-border min-w-[12.5rem] max-w-[18.75rem] select-none touch-none rounded-lg border-0 bg-neutral-900/90 p-[0.9375rem] font-mono text-xs text-white shadow-lg ${
        dragging ? 'cursor-grabbing' : 'cursor-move'
      }`}
      style={panelStyle}
      onMouseDown={onMouseDown}
      onTouchStart={onTouchStart}
    >
      <div className="w-full text-sm font-bold tracking-[0.0625rem] text-[var(--brand-color-4)]">
        {t('commonLayout.performancePanel.title')}
      </div>
      <div className="mb-[0.625rem] block h-px w-full bg-white" />
      <div className="w-full">
        {formattedData.map((item) => (
          <div
            key={item.type}
            className="mb-[0.5rem] break-all text-xs font-bold tracking-[0.03125rem] transition-colors"
            style={{ color: item.color }}
          >
            {item.text}
          </div>
        ))}
      </div>
    </div>
  )
}