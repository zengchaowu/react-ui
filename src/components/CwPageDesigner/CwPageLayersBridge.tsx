import { useMemo } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { getComponentDefinition, type ComponentNode, type LayerNode } from '@zengchaowu/page-dsl'
import { CwDesignLayersPanel } from '../CwDesignLayersPanel'
import type { CwTreeNode, CwTreeReorderPayload } from '../CwTree/types'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

export interface CwPageLayersBridgeProps {
  root: ComponentNode
  /** 页面浮层（layer 节点），作为树顶「浮层」分组展示 */
  layers?: LayerNode[]
  selectedId?: string | null
  /** 额外 class，合并到面板根节点 */
  className?: string
  /** Vue `select` */
  onSelect?: (id: string) => void
  /** Vue `contextmenu` */
  onContextMenu?: (id: string, event: ReactMouseEvent<HTMLElement>) => void
  /** Vue `reorder` */
  onReorder?: (nodeId: string, targetId: string, position: 'before' | 'after' | 'inside') => void
}

/** 命名 slot 分组节点的 key 标记，用于把「分组节点」和「真实组件节点」区分开 */
const GROUP_KEY_MARK = '#slot:'
/** 页面浮层分组节点的 key 标记（浮层本身仍是真实节点） */
const LAYER_GROUP_KEY = '#group:layers'

function toTreeNode(node: ComponentNode): CwTreeNode {
  const def = getComponentDefinition(node.type)
  const slots = Object.entries(node.slots ?? {})
  const children = (slots.find(([name]) => name === 'default')?.[1] ?? []).map(toTreeNode)
  // 非默认 slot 用不可选的分组节点包一层，保留槽位结构
  const groups: CwTreeNode[] = slots
    .filter(([name, list]) => name !== 'default' && list.length > 0)
    .map(([name, list]) => ({
      key: `${node.id}${GROUP_KEY_MARK}${name}`,
      label: `#${name}`,
      icon: '🔹',
      children: list.map(toTreeNode),
    }))
  return {
    key: node.id,
    label: def?.name ?? node.type,
    icon: def?.icon ?? '📦',
    children: [...children, ...groups],
  }
}

function isRealNodeKey(key: string | number): boolean {
  const k = String(key)
  return !k.includes(GROUP_KEY_MARK) && k !== LAYER_GROUP_KEY
}

/**
 * CwPageLayersBridge — page-dsl 图层树适配层
 *
 * 把 ComponentNode 转成通用的 CwTreeNode，复用 CwDesignLayersPanel
 * （搜索/折叠/拖拽排序/右键），避免两套设计器各维护一棵树。
 */
export function CwPageLayersBridge({
  root,
  layers,
  selectedId,
  className,
  onSelect,
  onContextMenu,
  onReorder,
}: CwPageLayersBridgeProps) {
  const t = useCwText()

  const treeData = useMemo<CwTreeNode[]>(() => {
    const list: CwTreeNode[] = [toTreeNode(root)]
    const layerList = layers ?? []
    if (layerList.length) {
      list.push({
        key: LAYER_GROUP_KEY,
        label: t('designer.layers.groupTitle', { count: layerList.length }),
        icon: '🪟',
        children: layerList.map((layer) => {
          const tree = toTreeNode(layer)
          return { ...tree, label: layer.shell?.title || layer.id, icon: '🪟' }
        }),
      })
    }
    return list
  }, [layers, root, t])

  const selectedKeys = selectedId ? [selectedId] : []

  const panelTexts = useMemo(
    () => ({
      title: t('designer.layers.title'),
      emptyLayers: t('designer.layers.empty'),
    }),
    [t],
  )

  function onSelectedKeys(keys: (string | number)[]): void {
    const key = keys.find(isRealNodeKey)
    onSelect?.(key == null ? '' : String(key))
  }

  function handleReorder(payload: CwTreeReorderPayload): void {
    if (!isRealNodeKey(payload.dragKey) || !isRealNodeKey(payload.dropKey)) return
    onReorder?.(
      String(payload.dragKey),
      String(payload.dropKey),
      payload.position,
    )
  }

  function handleContextMenu(node: CwTreeNode, event: ReactMouseEvent<HTMLElement>): void {
    if (!isRealNodeKey(node.key)) return
    onContextMenu?.(String(node.key), event)
  }

  return (
    <CwDesignLayersPanel
      data={treeData}
      selectedKeys={selectedKeys}
      selectable
      searchable={false}
      renameable={false}
      reorderable
      layerActions={false}
      layout="embedded"
      defaultExpandAll
      texts={panelTexts}
      className={className}
      onSelectedKeysChange={onSelectedKeys}
      onReorder={handleReorder}
      onNodeContextmenu={handleContextMenu}
    />
  )
}

export default CwPageLayersBridge