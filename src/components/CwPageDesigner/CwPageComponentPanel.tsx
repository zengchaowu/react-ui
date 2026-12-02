import { useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent as ReactDragEvent, MutableRefObject } from 'react'
import {
  componentPanelCategoryMeta,
  componentPanelCategoryOrder,
  listAllDefinitions,
  type ComponentDefinition,
  type ComponentPanelCategory,
} from '@zengchaowu/page-dsl'
import { panelDrag } from './dnd'
import { CwBadge } from '../CwBadge'
import { CwButton } from '../CwButton'
import { CwDiv } from '../CwDiv'
import { CwEmptyState } from '../CwEmptyState'
import { CwInput } from '../CwInput'
import { CwTabsStrip } from '../CwTabsStrip'
import type { CwTabsStripItem } from '../CwTabsStrip'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import './CwPageComponentPanel.css'

export interface CwPageComponentPanelProps {
  /** 交给动态浮窗的拖拽把手（标题栏 DOM） */
  dragHandleRef?: MutableRefObject<HTMLElement | null>
  /** Vue `close` 事件 */
  onClose?: () => void
}

const allDefinitions = listAllDefinitions()

/**
 * CwPageComponentPanel — 组件库浮窗
 *
 * 参考「产品组件库」浮窗样式：
 *   1. 悬浮卡片：标题栏（可关闭）+ 搜索框 + 分类 Tab 条 + 折叠分组 + 四列图标网格 + 底部提示
 *   2. 分类 Tab 条切换分组；搜索按名称、描述过滤，搜索时强制展开全部分组
 *   3. 每张卡片是 HTML5 draggable，dataTransfer 里塞 type 名（如 'CwButton'）
 *
 * 分类元数据（label / icon / order）与组件 category 全部由 page-dsl 生成产物提供，零硬编码。
 */
export function CwPageComponentPanel({ dragHandleRef, onClose }: CwPageComponentPanelProps) {
  const t = useCwText()

  const headerRef = useRef<HTMLElement | null>(null)

  const [keyword, setKeyword] = useState('')
  const [activeCategory, setActiveCategory] = useState<ComponentPanelCategory | 'all'>('all')
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  /** 拖拽中：浮窗淡出并让出指针事件，避免挡住画布落点 */
  const [isDragging, setIsDragging] = useState(false)

  const searching = keyword.trim().length > 0

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase()
    const byCategory = (def: ComponentDefinition) =>
      activeCategory === 'all' || def.category === activeCategory
    if (!k) return allDefinitions.filter(byCategory)
    return allDefinitions.filter(
      (def) =>
        byCategory(def) && `${def.name} ${def.description ?? ''}`.toLowerCase().includes(k),
    )
  }, [activeCategory, keyword])

  const grouped = useMemo(() => {
    const map = new Map<ComponentPanelCategory, ComponentDefinition[]>()
    for (const def of filtered) {
      const key = def.category as ComponentPanelCategory
      if (!componentPanelCategoryMeta[key]) continue
      const list = map.get(key) ?? []
      list.push(def)
      map.set(key, list)
    }
    return componentPanelCategoryOrder
      .filter((key) => map.has(key))
      .map((key) => ({
        key,
        ...componentPanelCategoryMeta[key],
        items: map.get(key) ?? [],
      }))
  }, [filtered])

  /**
   * CwTabsStrip 的 items：
   *  - 第一项是「全部」
   *  - 后续项按生成产物写死的 componentPanelCategoryOrder 顺序
   *  - 每项的数量 badge 按当前关键字在全部组件中过滤得出；计数为 0 时该项 disabled
   */
  const tabItems = useMemo<CwTabsStripItem[]>(() => {
    const k = keyword.trim().toLowerCase()
    const countOf = (key: ComponentPanelCategory | 'all') =>
      allDefinitions.filter(
        (def) =>
          (key === 'all' || def.category === key) &&
          (!k || `${def.name} ${def.description ?? ''}`.toLowerCase().includes(k)),
      ).length

    const items: CwTabsStripItem[] = []
    const allCount = countOf('all')
    items.push({
      label: t('designer.componentPanel.all'),
      value: 'all',
      disabled: allCount === 0,
      badge: { content: allCount, size: 'xsmall' },
    })

    for (const key of componentPanelCategoryOrder) {
      const count = countOf(key)
      items.push({
        label: componentPanelCategoryMeta[key].label,
        value: key,
        disabled: count === 0,
        badge: count > 0 ? { content: count, size: 'xsmall' } : undefined,
      })
    }
    return items
  }, [keyword, t])

  const totalVisible = filtered.length

  /** 搜索时强制展开，方便快速定位 */
  function isCollapsed(key: string): boolean {
    return !searching && collapsed.has(key)
  }

  function toggleGroup(key: string): void {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function shortName(name: string): string {
    return name.replace(/^Cw/, '')
  }

  function onDragStart(event: ReactDragEvent, type: string): void {
    // dragover 阶段读不到 dataTransfer 内容，用共享状态告诉画布「正在拖什么」
    panelDrag.type = type
    setIsDragging(true)
    if (!event.dataTransfer) return
    event.dataTransfer.setData('application/x-cw-component', type)
    event.dataTransfer.effectAllowed = 'copy'
  }

  function onDragEnd(): void {
    panelDrag.type = null
    setIsDragging(false)
  }

  useEffect(() => {
    // 让动态浮窗用标题栏当拖拽把手
    if (dragHandleRef) dragHandleRef.current = headerRef.current
  }, [dragHandleRef])

  useEffect(() => {
    // capture 阶段监听，避免被画布的 drop 处理挡住
    const onWindowDragEnd = () => onDragEnd()
    window.addEventListener('dragend', onWindowDragEnd, true)
    window.addEventListener('drop', onWindowDragEnd, true)
    return () => {
      window.removeEventListener('dragend', onWindowDragEnd, true)
      window.removeEventListener('drop', onWindowDragEnd, true)
    }
  }, [])

  return (
    <section
      className={['cw-comp-lib', isDragging ? 'is-dragging' : ''].filter(Boolean).join(' ')}
      aria-label={t('designer.componentPanel.ariaLabel')}
    >
      {/* 标题栏（同时作为浮窗拖拽把手） */}
      <header ref={headerRef} className="cw-comp-lib__head">
        <span className="cw-comp-lib__logo">🧩</span>
        <span className="cw-comp-lib__title">{t('designer.componentPanel.title')}</span>
        <CwBadge content={totalVisible} size="xsmall" className="cw-comp-lib__total" />
        <CwButton
          variant="text"
          size="compact"
          shape="square"
          tooltip={t('designer.componentPanel.close')}
          className="cw-comp-lib__close"
          onClick={() => onClose?.()}
        >
          ×
        </CwButton>
      </header>

      {/* 分类 tab 条（items 由生成产物驱动） */}
      <CwTabsStrip
        value={activeCategory}
        items={tabItems}
        size="small"
        className="cw-comp-lib__tabs"
        onChange={(_index, value) => {
          if (!value) return
          setActiveCategory(value as ComponentPanelCategory | 'all')
        }}
      />

      {/* 搜索 */}
      <CwInput
        className="cw-comp-lib__search"
        value={keyword}
        placeholder={t('designer.componentPanel.searchPlaceholder')}
        size="small"
        clearable
        spellCheck={false}
        iconSlot="🔍"
        onChange={(value) => setKeyword(value)}
      />

      {/* 分组 + 四列网格（滚动区统一用 CwDiv） */}
      <CwDiv className="cw-comp-lib__body">
        {grouped.map((group) => (
          <section key={group.key} className="cw-comp-lib__group">
            <button className="cw-comp-lib__group-head" onClick={() => toggleGroup(group.key)}>
              <span className="cw-comp-lib__chevron">
                {isCollapsed(group.key) ? '▸' : '▾'}
              </span>
              <span className="cw-comp-lib__group-label">{group.label}</span>
              <CwBadge
                content={group.items.length}
                size="xsmall"
                className="cw-comp-lib__group-count"
              />
            </button>

            <div
              className="cw-comp-lib__grid"
              style={{ display: isCollapsed(group.key) ? 'none' : undefined }}
            >
              {group.items.map((def) => (
                <div
                  key={def.name}
                  className="cw-comp-lib__card"
                  draggable="true"
                  title={def.description || def.name}
                  onDragStart={(event) => onDragStart(event, def.name)}
                  onDragEnd={onDragEnd}
                >
                  <span className="cw-comp-lib__card-icon">{def.icon || '📦'}</span>
                  <span className="cw-comp-lib__card-name">{shortName(def.name)}</span>
                </div>
              ))}
            </div>
          </section>
        ))}

        {grouped.length === 0 ? (
          <CwEmptyState className="cw-comp-lib__empty" size="small" showText />
        ) : null}
      </CwDiv>

      {/* 底部提示 */}
      <footer className="cw-comp-lib__foot">
        <span className="cw-comp-lib__foot-icon">ⓘ</span>
        <span>{t('designer.componentPanel.dragHint')}</span>
      </footer>
    </section>
  )
}

export default CwPageComponentPanel