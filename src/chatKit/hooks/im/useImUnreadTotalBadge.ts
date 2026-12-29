import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getAuthToken,
  onAuthTokensChanged,
} from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { sumImTrayUnreadFromConversationRows } from '@zengchaowu/shared/functions/im/imTrayUnreadTotal'
import type { TrayUnreadSocketLike } from '@zengchaowu/shared/functions/im/createTrayUnreadRefreshScheduler'
import {
  getAdminImDb,
  imDbGetAllConversationPrefs,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { imGatewaySocketRef } from '../../lib/imGatewaySocket'

/** 会话列表单次拉取上限：只用于未读汇总，够用即可 */
const UNREAD_QUERY_LIMIT = 200

/** 兜底轮询间隔：Socket 未连上时也能最终收敛 */
const DEFAULT_INTERVAL_MS = 30_000

export interface UseImUnreadTotalBadgeOptions {
  /** 兜底轮询间隔（ms），默认 30s */
  intervalMs?: number
  /** 拉取会话列表（默认走 chat-kit 注入的 IM API） */
  getConversations?: () => Promise<ReadonlyArray<{ id: string; unread_count?: number }>>
  /** 读取当前 IM 网关 Socket（默认取 chat-kit 全局） */
  getSocket?: () => TrayUnreadSocketLike | null
}

export interface UseImUnreadTotalBadgeResult {
  /** 未读总数（免打扰会话不计入，与聊天列表角标一致） */
  unreadTotal: number
  /** 立即重算一次 */
  refresh: () => Promise<void>
}

/**
 * 悬浮 IM 入口的未读总数角标（React 版，与 Vue `useImUnreadTotalBadge` 同形）：
 * 会话未读数汇总 + Socket `new_message` 触发刷新 + 兜底轮询。
 */
export function useImUnreadTotalBadge(
  options: UseImUnreadTotalBadgeOptions = {},
): UseImUnreadTotalBadgeResult {
  const [unreadTotal, setUnreadTotal] = useState(0)
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS
  const refreshingRef = useRef(false)
  const boundSocketRef = useRef<TrayUnreadSocketLike | null>(null)
  const optionsRef = useRef(options)
  optionsRef.current = options

  const loadConversations = useCallback(() => {
    const custom = optionsRef.current.getConversations
    return custom ? custom() : useImApi().getConversations({ limit: UNREAD_QUERY_LIMIT })
  }, [])

  const refresh = useCallback(async () => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    try {
      const uid = getAuthSub()
      if (!uid) {
        setUnreadTotal(0)
        return
      }
      const rows = await loadConversations()
      let prefs: Record<string, { muted?: boolean }> = {}
      try {
        const db = await getAdminImDb(uid)
        if (db) {
          prefs = (await imDbGetAllConversationPrefs(db)) as Record<string, { muted?: boolean }>
        }
      } catch {
        // 本地偏好读取失败只影响免打扰过滤，不阻断角标
      }
      setUnreadTotal(sumImTrayUnreadFromConversationRows(rows, prefs))
    } catch {
      // 未读汇总失败保持旧值，避免角标闪成 0
    } finally {
      refreshingRef.current = false
    }
  }, [loadConversations])

  useEffect(() => {
    const getSocket =
      optionsRef.current.getSocket ??
      (() => imGatewaySocketRef.value as unknown as TrayUnreadSocketLike | null)
    const onNewMessage = () => {
      void refresh()
    }

    const syncSocket = () => {
      const socket = getSocket()
      if (socket === boundSocketRef.current) return
      boundSocketRef.current?.off('new_message', onNewMessage)
      boundSocketRef.current = socket
      socket?.on('new_message', onNewMessage)
      if (socket) void refresh()
    }

    syncSocket()
    void refresh()
    const timer = setInterval(() => {
      syncSocket()
      void refresh()
    }, intervalMs)
    const unsubscribe = onAuthTokensChanged(() => {
      if (!getAuthToken()) {
        setUnreadTotal(0)
        return
      }
      void refresh()
    })

    return () => {
      clearInterval(timer)
      unsubscribe()
      boundSocketRef.current?.off('new_message', onNewMessage)
      boundSocketRef.current = null
    }
  }, [intervalMs, refresh])

  return { unreadTotal, refresh }
}
