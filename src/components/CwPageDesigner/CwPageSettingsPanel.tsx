import { useMemo, useState } from 'react'
import {
  listAllDefinitions,
  parseLiteral,
  type HandlerDefinition,
  type JsonValue,
  type LayerHost,
  type LayerNode,
} from '@zengchaowu/page-dsl'
import { leaf } from './story-helpers/dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import './CwPageSettingsPanel.css'

export interface CwPageSettingsPanelProps {
  state?: Record<string, JsonValue>
  handlers?: HandlerDefinition[]
  layers?: LayerNode[]
  readonly?: boolean
  /** Vue `update:state` */
  onUpdateState?: (next: Record<string, JsonValue>) => void
  /** Vue `update:handlers` */
  onUpdateHandlers?: (next: HandlerDefinition[]) => void
  /** Vue `update:layers` */
  onUpdateLayers?: (next: LayerNode[]) => void
  /** Vue `select` */
  onSelect?: (id: string) => void
}

/** 可选组件类型（层根节点 / 层内子组件） */
const allDefinitions = listAllDefinitions()

/**
 * CwPageSettingsPanel — 页面级 DSL 配置（state / handlers / layers）
 *
 * 为什么放在左栏：这三者都是页面级声明，属性面板只处理选中的组件。
 * 所有修改都向上抛新对象，由 DesignerShell 走 commit（撤销/重做/持久化）。
 */
export function CwPageSettingsPanel({
  state,
  handlers,
  layers,
  readonly = false,
  onUpdateState,
  onUpdateHandlers,
  onUpdateLayers,
  onSelect,
}: CwPageSettingsPanelProps) {
  const t = useCwText()

  const stateKeys = useMemo(() => Object.keys(state ?? {}), [state])

  // ---------------------------------------------------------------------------
  // state
  // ---------------------------------------------------------------------------

  const [newKey, setNewKey] = useState('')
  const [newValue, setNewValue] = useState('')

  function addStateField(): void {
    if (readonly) return
    const key = newKey.trim()
    if (!key || Object.prototype.hasOwnProperty.call(state ?? {}, key)) return
    onUpdateState?.({ ...(state ?? {}), [key]: parseLiteral(newValue) })
    setNewKey('')
    setNewValue('')
  }

  function setStateValue(key: string, raw: string): void {
    if (readonly) return
    onUpdateState?.({ ...(state ?? {}), [key]: parseLiteral(raw) })
  }

  function removeStateField(key: string): void {
    if (readonly) return
    const next = { ...(state ?? {}) }
    delete next[key]
    onUpdateState?.(next)
  }

  // ---------------------------------------------------------------------------
  // handlers
  // ---------------------------------------------------------------------------

  const [newHandlerName, setNewHandlerName] = useState('')
  const [newHandlerLabel, setNewHandlerLabel] = useState('')

  function addHandler(): void {
    if (readonly) return
    const name = newHandlerName.trim()
    const list = handlers ?? []
    if (!name || list.some((item) => item.name === name)) return
    const label = newHandlerLabel.trim()
    onUpdateHandlers?.([...list, label ? { name, label } : { name }])
    setNewHandlerName('')
    setNewHandlerLabel('')
  }

  function patchHandler(name: string, patch: Partial<HandlerDefinition>): void {
    if (readonly) return
    onUpdateHandlers?.(
      (handlers ?? []).map((item) => (item.name === name ? { ...item, ...patch } : item)),
    )
  }

  function removeHandler(name: string): void {
    if (readonly) return
    onUpdateHandlers?.((handlers ?? []).filter((item) => item.name !== name))
  }

  // ---------------------------------------------------------------------------
  // layers
  // ---------------------------------------------------------------------------

  /** 首个 boolean 状态字段，作为新建层的默认开关 */
  const defaultFlag = useMemo(
    () => Object.entries(state ?? {}).find(([, value]) => typeof value === 'boolean')?.[0],
    [state],
  )

  const booleanStateKeys = useMemo(
    () =>
      Object.entries(state ?? {})
        .filter(([, value]) => typeof value === 'boolean')
        .map(([key]) => key),
    [state],
  )

  function nextLayerId(): string {
    const used = new Set((layers ?? []).map((layer) => layer.id))
    let index = (layers?.length ?? 0) + 1
    while (used.has(`layer-${index}`)) index += 1
    return `layer-${index}`
  }

  function addLayer(): void {
    if (readonly) return
    const id = nextLayerId()
    const flag = defaultFlag
    onUpdateLayers?.([
      ...(layers ?? []),
      {
        id,
        type: 'CwFlex',
        host: 'dialog',
        shell: { title: t('designer.settings.newLayerTitle') },
        visible: flag ? { $state: flag } : false,
        props: {},
        slots: { default: [] },
      },
    ])
    onSelect?.(id)
  }

  function patchLayer(id: string, patch: Partial<LayerNode>): void {
    if (readonly) return
    onUpdateLayers?.(
      (layers ?? []).map((layer) =>
        layer.id === id ? ({ ...layer, ...patch } as LayerNode) : layer,
      ),
    )
  }

  function removeLayer(id: string): void {
    if (readonly) return
    onUpdateLayers?.((layers ?? []).filter((layer) => layer.id !== id))
  }

  function setLayerVisible(layer: LayerNode, raw: string): void {
    if (raw === 'true' || raw === 'false') {
      patchLayer(layer.id, { visible: raw === 'true' })
      return
    }
    patchLayer(layer.id, { visible: { $state: raw } })
  }

  function visibleValue(layer: LayerNode): string {
    if (typeof layer.visible === 'boolean') return String(layer.visible)
    return layer.visible?.$state ?? ''
  }

  function setLayerTitle(layer: LayerNode, title: string): void {
    patchLayer(layer.id, { shell: { ...(layer.shell ?? {}), title } })
  }

  function addLayerChild(layer: LayerNode, type: string): void {
    if (readonly || !type) return
    const children = layer.slots?.default ?? []
    patchLayer(layer.id, {
      slots: { ...(layer.slots ?? {}), default: [...children, leaf(type)] },
    })
  }

  return (
    <section className="cw-page-settings">
      {/* state */}
      <details className="cw-page-settings__group" open>
        <summary>{t('designer.settings.stateSummary', { count: stateKeys.length })}</summary>
        <div className="cw-page-settings__body">
          {stateKeys.map((key) => (
            <div key={key} className="cw-page-settings__row">
              <span className="cw-page-settings__key">{key}</span>
              <input
                className="cw-page-settings__input"
                type="text"
                value={state?.[key] === null ? 'null' : String(state?.[key] ?? '')}
                disabled={readonly}
                onChange={(event) => setStateValue(key, event.target.value)}
              />
              <button
                className="cw-page-settings__remove"
                disabled={readonly}
                title={t('designer.settings.removeStateField')}
                onClick={() => removeStateField(key)}
              >
                ×
              </button>
            </div>
          ))}
          {!stateKeys.length ? (
            <p className="cw-page-settings__hint">{t('designer.settings.stateEmptyHint')}</p>
          ) : null}
          <div className="cw-page-settings__add">
            <input
              className="cw-page-settings__input"
              placeholder={t('designer.settings.fieldName')}
              disabled={readonly}
              value={newKey}
              onChange={(event) => setNewKey(event.target.value)}
            />
            <input
              className="cw-page-settings__input"
              placeholder={t('designer.settings.initialValue')}
              disabled={readonly}
              value={newValue}
              onChange={(event) => setNewValue(event.target.value)}
            />
            <button disabled={readonly || !newKey.trim()} onClick={addStateField}>
              ＋
            </button>
          </div>
        </div>
      </details>

      {/* handlers */}
      <details className="cw-page-settings__group">
        <summary>{t('designer.settings.handlersSummary', { count: handlers?.length ?? 0 })}</summary>
        <div className="cw-page-settings__body">
          {(handlers ?? []).map((handler) => (
            <div
              key={handler.name}
              className="cw-page-settings__row cw-page-settings__row--stack"
            >
              <div className="cw-page-settings__row">
                <span className="cw-page-settings__key">{handler.name}</span>
                <button
                  className="cw-page-settings__remove"
                  disabled={readonly}
                  title={t('designer.settings.removeHandler')}
                  onClick={() => removeHandler(handler.name)}
                >
                  ×
                </button>
              </div>
              <input
                className="cw-page-settings__input"
                placeholder={t('designer.settings.displayName')}
                value={handler.label ?? ''}
                disabled={readonly}
                onChange={(event) => patchHandler(handler.name, { label: event.target.value })}
              />
              <input
                className="cw-page-settings__input"
                placeholder={t('designer.settings.descriptionOptional')}
                value={handler.description ?? ''}
                disabled={readonly}
                onChange={(event) =>
                  patchHandler(handler.name, { description: event.target.value })
                }
              />
            </div>
          ))}
          {!handlers?.length ? (
            <p className="cw-page-settings__hint">{t('designer.settings.handlersEmptyHint')}</p>
          ) : null}
          <div className="cw-page-settings__add">
            <input
              className="cw-page-settings__input"
              placeholder={t('designer.settings.handlerNamePlaceholder')}
              disabled={readonly}
              value={newHandlerName}
              onChange={(event) => setNewHandlerName(event.target.value)}
            />
            <input
              className="cw-page-settings__input"
              placeholder={t('designer.settings.displayName')}
              disabled={readonly}
              value={newHandlerLabel}
              onChange={(event) => setNewHandlerLabel(event.target.value)}
            />
            <button disabled={readonly || !newHandlerName.trim()} onClick={addHandler}>
              ＋
            </button>
          </div>
        </div>
      </details>

      {/* layers */}
      <details className="cw-page-settings__group" open>
        <summary>{t('designer.settings.layersSummary', { count: layers?.length ?? 0 })}</summary>
        <div className="cw-page-settings__body">
          {(layers ?? []).map((layer) => (
            <div key={layer.id} className="cw-page-settings__layer">
              <div className="cw-page-settings__row">
                <button
                  className="cw-page-settings__key cw-page-settings__key--link"
                  title={t('designer.settings.selectLayerInTree')}
                  onClick={() => onSelect?.(layer.id)}
                >
                  {layer.id}
                </button>
                <button
                  className="cw-page-settings__remove"
                  disabled={readonly}
                  title={t('designer.settings.removeLayer')}
                  onClick={() => removeLayer(layer.id)}
                >
                  ×
                </button>
              </div>
              <div className="cw-page-settings__row">
                <select
                  className="cw-page-settings__input"
                  value={layer.type}
                  disabled={readonly}
                  onChange={(event) => patchLayer(layer.id, { type: event.target.value })}
                >
                  {allDefinitions.map((definition) => (
                    <option key={definition.name} value={definition.name}>
                      {definition.name}
                    </option>
                  ))}
                </select>
                <select
                  className="cw-page-settings__input"
                  value={layer.host}
                  disabled={readonly}
                  onChange={(event) =>
                    patchLayer(layer.id, { host: event.target.value as LayerHost })
                  }
                >
                  <option value="dialog">dialog</option>
                  <option value="sheet">sheet</option>
                </select>
              </div>
              <div className="cw-page-settings__row">
                <input
                  className="cw-page-settings__input"
                  placeholder={t('designer.settings.layerTitlePlaceholder')}
                  value={layer.shell?.title ?? ''}
                  disabled={readonly}
                  onChange={(event) => setLayerTitle(layer, event.target.value)}
                />
                <select
                  className="cw-page-settings__input"
                  value={visibleValue(layer)}
                  disabled={readonly}
                  onChange={(event) => setLayerVisible(layer, event.target.value)}
                >
                  <option value="" disabled>
                    {t('designer.settings.visibility')}
                  </option>
                  <option value="false">{t('designer.settings.visibilityHidden')}</option>
                  <option value="true">{t('designer.settings.visibilityAlways')}</option>
                  {booleanStateKeys.map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </select>
              </div>
              <div className="cw-page-settings__row">
                <select
                  className="cw-page-settings__input"
                  value=""
                  disabled={readonly}
                  onChange={(event) => {
                    addLayerChild(layer, event.target.value)
                    // 保持「添加子组件」占位项被选中
                    event.target.value = ''
                  }}
                >
                  <option value="">{t('designer.settings.addChildComponent')}</option>
                  {allDefinitions.map((definition) => (
                    <option key={definition.name} value={definition.name}>
                      {definition.name}
                    </option>
                  ))}
                </select>
                <span className="cw-page-settings__count">
                  {t('designer.settings.childCount', {
                    count: (layer.slots?.default ?? []).length,
                  })}
                </span>
              </div>
            </div>
          ))}
          {!layers?.length ? (
            <p className="cw-page-settings__hint">{t('designer.settings.layersEmptyHint')}</p>
          ) : null}
          <div className="cw-page-settings__add">
            <button disabled={readonly} onClick={addLayer}>
              {t('designer.settings.addLayer')}
            </button>
          </div>
        </div>
      </details>
    </section>
  )
}

export default CwPageSettingsPanel