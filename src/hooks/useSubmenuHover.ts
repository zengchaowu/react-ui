import { useEffect, useRef, useState } from 'react'
import {
  createSubmenuHover,
  type SubmenuHoverController,
} from '@zengchaowu/shared/functions/ui/submenuHover'

/** 悬停子菜单 Hook 的返回 */
export interface UseSubmenuHoverReturn {
  /** 当前展开链：`path[level]` 是第 level 层展开的项 */
  path: readonly string[]
  /** 交互控制器：hover / enter / leave / close */
  controller: SubmenuHoverController
}

/**
 * 悬停子菜单（React 绑定），支持任意层级嵌套。
 *
 * 状态机本体在 `@zengchaowu/shared/functions/ui/submenuHover`，
 * 这里只把展开链接到 state，并在卸载时清理定时器。
 *
 * @param options.closeDelayMs 离开后多久收起（毫秒）
 */
export function useSubmenuHover(
  options: { closeDelayMs?: number } = {},
): UseSubmenuHoverReturn {
  const [path, setPath] = useState<readonly string[]>([])
  const controllerRef = useRef<SubmenuHoverController | null>(null)
  if (!controllerRef.current) {
    controllerRef.current = createSubmenuHover({
      closeDelayMs: options.closeDelayMs,
      host: {
        setTimeout: window.setTimeout.bind(window),
        clearTimeout: window.clearTimeout.bind(window),
      },
      onPathChange: setPath,
    })
  }
  const controller = controllerRef.current
  useEffect(() => () => controller.dispose(), [controller])
  return { path, controller }
}
