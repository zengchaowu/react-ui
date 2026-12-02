import { useEffect, useRef } from 'react'
import {
  getAuthToken,
  onAuthTokensChanged,
} from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  createTrayUnreadRefreshScheduler,
  type TrayUnreadSocketLike,
} from '@zengchaowu/shared/functions/im/createTrayUnreadRefreshScheduler'
import { executeLoadTrayUnreadTotalFromDexie } from '@zengchaowu/shared/functions/im/executeLoadTrayUnreadTotalFromDexie'
import { createElectronTrayUnreadPusher } from '@zengchaowu/shared/functions/im/createElectronTrayUnreadPusher'
import {
  getAdminImDb,
  imDbFilterDismissedConversations,
  imDbGetAllConversationPrefs,
  imDbGetAllConversationsForViewer,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'

/** {@link createUseElectronTrayUnreadBadge} 的依赖注入项 */
export interface ElectronTrayUnreadDeps {
  /** 站点 Electron 桥：写入菜单栏 / 托盘未读数 */
  setTrayUnreadCount: (count: number) => void
  /** 读取当前 IM 网关 Socket（替代 Vue `imGatewaySocketRef`） */
  getSocket?: () => TrayUnreadSocketLike | null
  /** 订阅 Socket 替换（宿主重建连接时通知）；不传则只在挂载时绑定一次 */
  subscribeSocketChange?: (listener: () => void) => () => void
}

/**
 * Electron 菜单栏未读数：Dexie 汇总 + Socket 推送后刷新（与聊天列表 watch 互补）。
 * 站点只注入托盘写入能力与 Socket 读取，Dexie 读取与调度全在库内。
 *
 * 对应 Vue `createUseElectronTrayUnreadBadge`：
 * `onMounted` / `onUnmounted` → `useEffect`，`watch(imGatewaySocketRef)` → `getSocket` +
 * `subscribeSocketChange`（React 侧不持有全局 ref）。
 */
export function createUseElectronTrayUnreadBadge(deps: ElectronTrayUnreadDeps) {
  const trayUnreadPusher = createElectronTrayUnreadPusher({
    setTrayUnreadCount: deps.setTrayUnreadCount,
  })

  async function loadTrayUnreadTotalFromDexie(): Promise<number> {
    const uid = getAuthSub()
    const db = await getAdminImDb(uid)
    if (!db) return 0
    try {
      return await executeLoadTrayUnreadTotalFromDexie({
        viewerUserId: uid,
        loadRawConversations: () => imDbGetAllConversationsForViewer(db, uid),
        loadPrefs: () => imDbGetAllConversationPrefs(db),
        filterDismissedConversations: (rows) =>
          imDbFilterDismissedConversations(db, [...rows]),
      })
    } catch (e) {
      console.warn('[electronTrayUnread] loadTrayUnreadTotalFromDexie', e)
      return 0
    }
  }

  const trayUnreadScheduler = createTrayUnreadRefreshScheduler({
    loadTotal: loadTrayUnreadTotalFromDexie,
    pushTotal: trayUnreadPusher.push,
    setTimeout,
    clearTimeout,
  })

  return function useElectronTrayUnreadBadge(): void {
    const depsRef = useRef(deps)
    depsRef.current = deps

    useEffect(() => {
      trayUnreadPusher.reset()
      void loadTrayUnreadTotalFromDexie().then(trayUnreadPusher.push)

      let prevToken = getAuthToken()
      return onAuthTokensChanged(() => {
        const token = getAuthToken()
        if (token === prevToken) return
        prevToken = token
        trayUnreadPusher.reset()
        if (!token) {
          trayUnreadPusher.push(0)
          return
        }
        void loadTrayUnreadTotalFromDexie().then(trayUnreadPusher.push)
      })
    }, [])

    useEffect(() => {
      let bound: TrayUnreadSocketLike | null = null

      const syncSocket = () => {
        const next = depsRef.current.getSocket?.() ?? null
        if (bound === next) return
        if (bound) trayUnreadScheduler.unbindSocket(bound)
        bound = next
        if (bound) trayUnreadScheduler.bindSocket(bound)
      }

      syncSocket()
      const unsubscribe = depsRef.current.subscribeSocketChange?.(syncSocket)

      return () => {
        unsubscribe?.()
        if (bound) trayUnreadScheduler.unbindSocket(bound)
        bound = null
        trayUnreadScheduler.dispose()
      }
    }, [])
  }
}