import { useCallback, useEffect, useRef } from 'react'
import {
  readRouteQueryFlag,
  readRouteQueryString,
  type RouteQueryRecord,
} from '@zengchaowu/shared/functions/router/readRouteQuery'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import type { useMobileStackRouter } from '../useMobileStackRouter'
import type { ChatMobileMessagePane } from './useChatViewMobileShell'

type MobileStackRouter = ReturnType<typeof useMobileStackRouter>

export interface UseChatViewMobileRouteSyncOptions {
  /** 当前路由 query（宿主每次路由变化传入新对象即触发同步） */
  routeQuery: Record<string, unknown>
  /** 当前路由 path（`replace` 时保留） */
  routePath: string
  replace: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  isBelowMd: boolean
  setMobileChatStack: (stack: 'list' | 'detail') => void
  setMobileMessagePane: (pane: ChatMobileMessagePane) => void
  mobileDetailRouter: MobileStackRouter
  mobileManageRouter: MobileStackRouter
  stripConversationIdQuery: () => void
}

/**
 * 窄屏会话详情 / 管理的路由同步：query.c 驱动 list ↔ detail，conv_manage 驱动 manage 面板。
 * 对应 Vue `useChatViewMobileRouteSync`；React 侧路由能力由宿主注入，state 用 setter 回写。
 */
export function useChatViewMobileRouteSync(options: UseChatViewMobileRouteSyncOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const conversationIdQuery = readRouteQueryString(options.routeQuery.c)
  const manageFlag = readRouteQueryFlag(options.routeQuery.conv_manage)

  // Vue 的 watch 非 immediate：首帧不同步（避免覆盖挂载时的初始栈）
  const conversationWatchMountedRef = useRef(false)

  useEffect(() => {
    if (!conversationWatchMountedRef.current) {
      conversationWatchMountedRef.current = true
      return
    }
    const current = optionsRef.current
    if (!current.isBelowMd) return
    if (!conversationIdQuery) {
      current.setMobileChatStack('list')
      current.setMobileMessagePane('messages')
      current.mobileDetailRouter.resetEnteredFlag()
      current.mobileManageRouter.resetEnteredFlag()
    } else {
      current.setMobileChatStack('detail')
    }
  }, [conversationIdQuery])

  // 对应 Vue `watch([conv_manage, isBelowMd], ..., { immediate: true })`
  useEffect(() => {
    const current = optionsRef.current
    if (!current.isBelowMd) return
    current.setMobileMessagePane(manageFlag ? 'manage' : 'messages')
    if (!manageFlag) {
      current.mobileManageRouter.resetEnteredFlag()
    }
  }, [manageFlag, options.isBelowMd])

  const syncMobileConversationInRoute = useCallback(
    (conversationId: string, wasList: boolean, forcePush = false) => {
      const current = optionsRef.current
      if (!current.isBelowMd) return
      const cid = normalizeImConversationId(conversationId)
      if (!cid) return
      if (forcePush || wasList) {
        current.mobileDetailRouter.pushQuery({ c: cid })
      } else {
        const nextQ = { ...current.routeQuery, c: cid }
        void current.replace({ path: current.routePath, query: nextQ as RouteQueryRecord })
      }
    },
    [],
  )

  const mobileBackFromManage = useCallback(() => {
    const current = optionsRef.current
    current.mobileManageRouter.backWithHistory(() => {
      current.setMobileMessagePane('messages')
      if (current.routeQuery.conv_manage != null) {
        current.mobileManageRouter.replaceQuery(['conv_manage'])
      }
    })
  }, [])

  const mobileBackToList = useCallback(() => {
    const current = optionsRef.current
    current.mobileDetailRouter.backWithHistory(() => {
      current.setMobileChatStack('list')
      current.setMobileMessagePane('messages')
      if (current.routeQuery.c != null) {
        current.stripConversationIdQuery()
      }
    })
  }, [])

  // 对应 Vue 在 setup 阶段注册「视口变宽时重置」
  const resetOnWideViewportRegisteredRef = useRef(false)
  if (!resetOnWideViewportRegisteredRef.current) {
    resetOnWideViewportRegisteredRef.current = true
    options.mobileDetailRouter.resetOnWideViewport(() => {
      const current = optionsRef.current
      current.setMobileMessagePane('messages')
      current.mobileManageRouter.resetEnteredFlag()
    })
  }

  return {
    syncMobileConversationInRoute,
    mobileBackFromManage,
    mobileBackToList,
  }
}