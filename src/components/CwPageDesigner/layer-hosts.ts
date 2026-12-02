/**
 * layer-hosts — 浮层宿主适配器
 *
 * DSL 只声明 `host: 'dialog' | 'sheet'`，具体渲染由适配器决定：
 *   - 默认适配器：showDynamicDialog / showDynamicSheet（DOM 环境）
 *   - 宿主可传入自定义适配器，替换成任意 UI
 *
 * 适配器只负责「开 / 关」，层可见性与 state 反写仍由 PageLayerHost 统一管理。
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import type { LayerHost, LayerNode } from '@zengchaowu/page-dsl'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import { showDynamicSheet } from '../CwDynamicSheet/showDynamicSheet'

/** 宿主 UI 主动关闭时（关闭钮 / 遮罩 / Esc）调用，用于反写 state */
export interface LayerHostOpenApi {
  onHostClose(instanceId: string): void
}

export interface LayerHostAdapter {
  /** 打开层内容；返回宿主实例 id，返回 null 表示本轮未能打开（会在下次同步重试） */
  open(content: ReactNode, layer: LayerNode, api: LayerHostOpenApi): string | null
  /** 编程式关闭 */
  close(instanceId: string): void
}

export type LayerHostAdapters = Partial<Record<LayerHost, LayerHostAdapter>>

/**
 * 默认适配器：dialog → showDynamicDialog，sheet → showDynamicSheet。
 * 命令式宿主关闭时通过 promise 回调反写 state。
 */
export function createDynamicLayerHostAdapters(): LayerHostAdapters {
  const closers = new Map<string, () => void>()
  let seq = 0

  return {
    dialog: {
      open(content, layer, api) {
        const shell = layer.shell ?? {}
        const instanceId = `cw-page-layer-dialog-${++seq}`
        const { promise, close } = showDynamicDialog({
          component: content,
          config: {
            variant: 'modal',
            header: shell.title ? createElement('div', null, shell.title) : undefined,
            showCloseButton: shell.showCloseButton ?? true,
            closeOnClickOutside: shell.closeOnClickOutside ?? true,
            bodyPadding: shell.bodyPadding ?? true,
          },
        })
        closers.set(instanceId, close)
        void promise.then(() => {
          closers.delete(instanceId)
          api.onHostClose(instanceId)
        })
        return instanceId
      },
      close(instanceId) {
        closers.get(instanceId)?.()
        closers.delete(instanceId)
      },
    },
    sheet: {
      open(content, layer, api) {
        const shell = layer.shell ?? {}
        const instanceId = `cw-page-layer-sheet-${++seq}`
        const { promise, close } = showDynamicSheet({
          component: content,
          config: {
            direction: shell.direction ?? 'bottom',
            header: shell.title ? createElement('div', null, shell.title) : undefined,
            closeOnClickOutside: shell.closeOnClickOutside ?? true,
            showDragHandle: shell.showDragHandle ?? false,
            bodyPadding: shell.bodyPadding ?? true,
          },
        })
        closers.set(instanceId, close)
        void promise.then(() => {
          closers.delete(instanceId)
          api.onHostClose(instanceId)
        })
        return instanceId
      },
      close(instanceId) {
        closers.get(instanceId)?.()
        closers.delete(instanceId)
      },
    },
  }
}