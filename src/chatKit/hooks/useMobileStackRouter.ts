import { useCallback, useEffect, useRef, useState } from 'react'
import type { RouteQueryRecord } from '@zengchaowu/shared/functions/router/readRouteQuery'
import { cloneRouteQuery } from '@zengchaowu/shared/functions/router/readRouteQuery'

type RouterTarget = { name: string; path?: never } | { path: string; name?: never }

export interface MobileStackRouterLocation {
  name?: string
  path?: string
  query: RouteQueryRecord
}

/**
 * 宿主路由能力注入（对应 Vue 的 `useRoute()` / `useRouter()`）。
 * 所有读取函数按调用时取最新值，避免把路由快照闭包进回调。
 */
export interface MobileStackRouterDeps {
  getQuery: () => Record<string, unknown>
  getPath: () => string
  push: (location: MobileStackRouterLocation) => void | Promise<void>
  replace: (location: MobileStackRouterLocation) => void | Promise<void>
  back: () => void | Promise<void>
}

/**
 * 窄屏 CwStack 与宿主路由 history 协同：push 进二级页、back 手势/按钮走 router.back()。
 * 每个栈层（会话详情 / 会话设置 / 我的-钱包等）各持一份实例。
 * 对应 Vue `useMobileStackRouter`；React 侧 `isBelowMd` 传普通布尔值，路由能力用 `deps` 注入。
 */
export function useMobileStackRouter(isBelowMd: boolean, deps: MobileStackRouterDeps) {
  const depsRef = useRef(deps)
  depsRef.current = deps

  const [enteredViaRouterPush, setEnteredViaRouterPush] = useState(false)
  // 命令式流程（backWithHistory）需同步读取，state 不足以支撑
  const enteredRef = useRef(false)

  const resolveLocation = useCallback(
    (query: RouteQueryRecord, target?: RouterTarget): MobileStackRouterLocation => {
      if (target && 'name' in target && target.name) {
        return { name: target.name, query }
      }
      return { path: target?.path ?? depsRef.current.getPath(), query }
    },
    [],
  )

  const pushQuery = useCallback(
    (patch: Record<string, string>, target?: RouterTarget) => {
      const nextQuery: RouteQueryRecord = { ...cloneRouteQuery(depsRef.current.getQuery()), ...patch }
      void depsRef.current.push(resolveLocation(nextQuery, target))
      enteredRef.current = true
      setEnteredViaRouterPush(true)
    },
    [resolveLocation],
  )

  const backWithHistory = useCallback(
    (fallback: () => void) => {
      if (isBelowMd && enteredRef.current) {
        void depsRef.current.back()
        return
      }
      fallback()
    },
    [isBelowMd],
  )

  const replaceQuery = useCallback(
    (stripKeys: string[], target?: RouterTarget) => {
      const nextQuery = cloneRouteQuery(depsRef.current.getQuery())
      for (const key of stripKeys) delete nextQuery[key]
      void depsRef.current.replace(resolveLocation(nextQuery, target))
    },
    [resolveLocation],
  )

  const resetEnteredFlag = useCallback(() => {
    enteredRef.current = false
    setEnteredViaRouterPush(false)
  }, [])

  const wideViewportResetCallbackRef = useRef<(() => void) | null>(null)

  /**
   * 对应 Vue `resetOnWideViewport`：注册「视口变宽时重置」的回调，
   * 之后 isBelowMd 由 true 变 false 时清标记并执行回调（首帧不触发）。
   * 因 React 里不能在任意时刻注册 watch，宿主需在首次渲染期间调用本函数。
   */
  const resetOnWideViewport = useCallback((onReset: () => void) => {
    wideViewportResetCallbackRef.current = onReset
  }, [])

  const prevBelowMdRef = useRef(isBelowMd)

  useEffect(() => {
    const prev = prevBelowMdRef.current
    prevBelowMdRef.current = isBelowMd
    if (!prev || isBelowMd) return
    resetEnteredFlag()
    wideViewportResetCallbackRef.current?.()
  }, [isBelowMd, resetEnteredFlag])

  return {
    enteredViaRouterPush,
    pushQuery,
    backWithHistory,
    replaceQuery,
    resetEnteredFlag,
    resetOnWideViewport,
  }
}