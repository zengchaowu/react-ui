import { useEffect, useRef } from 'react'
import type { ComponentType, ReactNode } from 'react'
import type { LayerNode, PageRuntimeContext } from '@zengchaowu/page-dsl'
import PageNode from './PageNode'
import {
  createDynamicLayerHostAdapters,
  type LayerHostAdapter,
  type LayerHostAdapters,
} from './layer-hosts'

export interface PageLayerHostProps {
  layers?: LayerNode[]
  componentMap: Record<string, ComponentType<any>>
  runtime: PageRuntimeContext
  /** 宿主自定义浮层适配器；缺省 dialog / sheet 走命令式动态对话框 */
  adapters?: LayerHostAdapters
}

interface LayerInstance {
  instanceId: string
  adapter: LayerHostAdapter
}

/**
 * PageLayerHost — 把 PageDocument.layers 渲染成真实浮层宿主
 *
 * 约束：
 *   1. 层可见性完全由 state 派生（visible: boolean | {$state}），没有命令式 open/close
 *   2. 层内容仍是 ComponentNode，走同一个 PageNode + componentMap + runtime
 *   3. 用户点关闭钮 / 遮罩关闭时，反写 state，保持 DSL 与视图一致
 *   4. 具体渲染交给 LayerHostAdapter；默认 dialog/sheet，宿主可替换
 */
export function PageLayerHost({ layers, componentMap, runtime, adapters }: PageLayerHostProps) {
  const instancesRef = useRef(new Map<string, LayerInstance>())
  /** 常显层（visible: true）被用户关掉后不再自动重开 */
  const dismissedRef = useRef(new Set<string>())
  const latestRef = useRef({ layers, componentMap, runtime, adapters })
  latestRef.current = { layers, componentMap, runtime, adapters }
  const onHostCloseRef = useRef<(instanceId: string) => void>(() => {})

  /** 宿主主动关闭（关闭钮 / 遮罩 / Esc）→ 反写 state */
  onHostCloseRef.current = (instanceId: string) => {
    const entry = Array.from(instancesRef.current.entries()).find(
      ([, record]) => record.instanceId === instanceId,
    )
    if (!entry) return
    const [layerId] = entry
    instancesRef.current.delete(layerId)
    const layer = latestRef.current.layers?.find((item) => item.id === layerId)
    if (!layer) return
    if (typeof layer.visible === 'object' && layer.visible?.$state) {
      latestRef.current.runtime.setState(layer.visible.$state, false)
    } else {
      dismissedRef.current.add(layerId)
    }
  }

  useEffect(() => {
    const hostAdapters: LayerHostAdapters = {
      ...createDynamicLayerHostAdapters(),
      ...(adapters ?? {}),
    }

    const open = (layer: LayerNode) => {
      const adapter = hostAdapters[layer.host]
      if (!adapter) {
        console.warn(
          `[page-designer] 未提供 ${layer.host} 浮层适配器，层 ${layer.id} 无法渲染`,
        )
        return
      }
      const content: ReactNode = (
        <PageNode
          node={layer}
          componentMap={componentMap}
          runtime={runtime}
          selectedId={null}
        />
      )
      const instanceId = adapter.open(content, layer, {
        onHostClose: (id: string) => onHostCloseRef.current(id),
      })
      if (instanceId) instancesRef.current.set(layer.id, { instanceId, adapter })
    }

    const close = (record: LayerInstance) => {
      record.adapter.close(record.instanceId)
    }

    const layerList = layers ?? []
    const ids = new Set(layerList.map((layer) => layer.id))

    // DSL 里已删除的层 → 关闭
    for (const layerId of Array.from(instancesRef.current.keys())) {
      if (ids.has(layerId)) continue
      const record = instancesRef.current.get(layerId)
      instancesRef.current.delete(layerId)
      if (record) close(record)
    }

    for (const layer of layerList) {
      const visible = runtime.isLayerVisible(layer)
      const record = instancesRef.current.get(layer.id)
      if (visible) {
        if (!record && !dismissedRef.current.has(layer.id)) open(layer)
      } else {
        if (dismissedRef.current.has(layer.id)) dismissedRef.current.delete(layer.id)
        if (record) {
          instancesRef.current.delete(layer.id)
          close(record)
        }
      }
    }
  }, [adapters, componentMap, layers, runtime])

  useEffect(() => {
    return () => {
      for (const record of instancesRef.current.values()) {
        record.adapter.close(record.instanceId)
      }
      instancesRef.current.clear()
    }
  }, [])

  return null
}

export default PageLayerHost