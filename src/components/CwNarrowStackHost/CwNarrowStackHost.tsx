import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { CwStack } from '../CwStack'
import type { CwStackComponent, CwStackExposed } from '../CwStack/types'
import { registerCwBackHandler } from '../../constants/cwBackHandlerStack'
import {
  registerCwNarrowStackHost,
  type CwNarrowStackPushOptions,
} from './registry'

export interface CwNarrowStackHostProps {
  children?: ReactNode
  className?: string
}

type PendingFrame = {
  settled: boolean
  resolve: (result: 'close' | 'cancel') => void
}

/**
 * 窄屏页面栈宿主：把 children 作为根页，业务通过 `tryPushCwNarrowStackPage`
 * push 子页；宽屏场景不挂宿主，调用方回退到弹窗。
 */
export function CwNarrowStackHost({ children, className }: CwNarrowStackHostProps) {
  const stackRef = useRef<CwStackExposed | null>(null)
  const initializedRef = useRef(false)
  const pendingRef = useRef<PendingFrame[]>([])

  /** 根页始终渲染最新 children，不随 props 变化重建栈帧 */
  const childrenRef = useRef(children)
  childrenRef.current = children

  const RootView = useMemo<CwStackComponent>(
    () =>
      function CwNarrowStackRoot() {
        return (
          <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
            {childrenRef.current}
          </div>
        )
      },
    [],
  )

  function popToFrame(frame: PendingFrame): void {
    const pending = pendingRef.current
    const idx = pending.indexOf(frame)
    if (idx < 0) return
    const stack = stackRef.current
    while (pending.length > idx) {
      const top = pending.pop()
      if (!top) break
      if ((stack?.size() ?? 0) > 1) stack?.pop()
      if (!top.settled) {
        top.settled = true
        top.resolve('close')
      }
    }
  }

  function pushPage(
    component: CwStackComponent,
    extraProps?: Record<string, unknown>,
    options?: CwNarrowStackPushOptions,
  ) {
    let resolve!: (result: 'close' | 'cancel') => void
    const promise = new Promise<'close' | 'cancel'>((r) => {
      resolve = r
    })
    const frame: PendingFrame = { settled: false, resolve }
    pendingRef.current.push(frame)
    const close = () => popToFrame(frame)
    const stack = stackRef.current
    if (stack && options?.silent) {
      stack.beginSilentStackBatch()
      try {
        stack.push(component, { ...extraProps, close })
      } finally {
        queueMicrotask(() => stack.endSilentStackBatch())
      }
    } else {
      stack?.push(component, { ...extraProps, close })
    }
    return { close, promise }
  }

  useEffect(() => {
    const stack = stackRef.current
    if (!stack) return
    if (!initializedRef.current) {
      stack.beginSilentStackBatch()
      try {
        stack.clear()
        stack.push(RootView)
      } finally {
        queueMicrotask(() => stack.endSilentStackBatch())
      }
      initializedRef.current = true
    }
    registerCwNarrowStackHost({ push: pushPage })

    const unregisterBack = registerCwBackHandler(() => {
      const pending = pendingRef.current
      const top = pending[pending.length - 1]
      if (!top) return false
      // 动画未完成时连按：只关当前帧，勿对空栈多次 pop
      if (top.settled) return true
      popToFrame(top)
      return true
    })

    return () => {
      unregisterBack()
      registerCwNarrowStackHost(null)
      initializedRef.current = false
      const pending = pendingRef.current
      while (pending.length) {
        const top = pending.pop()
        if (top && !top.settled) {
          top.settled = true
          top.resolve('cancel')
        }
      }
    }
    // RootView 稳定；pushPage / popToFrame 只读写 ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [RootView])

  return (
    <div
      className={['flex h-full min-h-0 w-full flex-col', className]
        .filter(Boolean)
        .join(' ')}
    >
      <CwStack
        ref={stackRef}
        slideTransition
        className="flex h-full min-h-0 min-w-0 flex-1 flex-col"
      />
    </div>
  )
}