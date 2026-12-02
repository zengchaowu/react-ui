import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import type {
  ActionSpec,
  ComponentDefinition,
  ComponentNode,
  HandlerDefinition,
  JsonValue,
  PropSchema,
} from '@zengchaowu/page-dsl'
import { isStateRef, parseLiteral } from '@zengchaowu/page-dsl'
import { CwDesignInspector } from '../CwDesignInspector'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import './CwPagePropertyPanel.css'

export interface CwPagePropertyPanelProps {
  node: ComponentNode | null
  definition: ComponentDefinition | null
  /** 页面初始 state（属性面板用于列出可写入的状态字段与取值控件） */
  state?: Record<string, unknown>
  /** 页面声明的处理函数（属性面板下拉数据源） */
  handlers?: HandlerDefinition[]
  /** key: prop 名，value: 新值（Vue `update:prop`） */
  onUpdateProp?: (key: string, value: unknown) => void
  /** 更新某个事件的绑定；actions 为 null 表示解绑（Vue `update:event`） */
  onUpdateEvent?: (eventName: string, actions: ActionSpec[] | null) => void
}

function targetValue(event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
  return event.target.value
}

/**
 * CwPagePropertyPanel — 低代码页面组件属性面板
 *
 * 数据源：ComponentNode + ComponentDefinition（来自 page-dsl registry）
 * 外壳：复用 CwDesignInspector（标题栏 + 可折叠 section）
 * 渲染逻辑：按 PropsSchema.type 自动映射控件
 *   enum   → <select> 下拉（values 驱动选项）
 *   boolean → <input type="checkbox">
 *   number → <input type="number">
 *   string → <input type="text">
 *
 * 事件区：按 ComponentDefinition.emits 列出组件事件，每条事件绑定一组动作
 *   setState → 选页面 state 字段 + 写值（弹层开关等纯 UI 状态）
 *   handler  → 选页面声明过的处理函数（业务逻辑，实现由运行时注入）
 */
export function CwPagePropertyPanel({
  node,
  definition,
  state,
  handlers,
  onUpdateProp,
  onUpdateEvent,
}: CwPagePropertyPanelProps) {
  const t = useCwText()

  /** 绑定前的字面量，解除绑定时还原（仅本次会话） */
  const literalDraftRef = useRef(new Map<string, unknown>())
  /** 保留非法 JSON 的原文，避免输入过程中被覆盖成 DSL 里的旧值 */
  const lastPayloadDraftRef = useRef<Record<string, string>>({})
  /** payload 文本编辑的本地错误（key: `${event}:${index}`） */
  const [payloadErrors, setPayloadErrors] = useState<Record<string, string>>({})

  /** 需要渲染的 prop 列表（过滤 hidden 的） */
  const visibleProps = useMemo(() => {
    if (!definition) return []
    return Object.entries(definition.props)
      .filter(([, schema]) => !schema.hidden)
      .map(([key, schema]) => ({ key, schema }))
  }, [definition])

  /** 组件声明的事件 + DSL 里已有的自定义事件（手写 DSL 也可能绑别的） */
  const eventNames = useMemo(() => {
    const declared = definition?.emits ?? []
    const bound = Object.keys(node?.events ?? {})
    return Array.from(new Set([...declared, ...bound]))
  }, [definition, node?.events])

  /** 页面 state 的根字段（写值的下拉数据源） */
  const stateKeys = useMemo(() => Object.keys(state ?? {}), [state])

  const handlerOptions = useMemo(() => handlers ?? [], [handlers])

  const sections = useMemo(() => {
    if (!node || !definition) return []
    const list: { id: string; label: string; defaultExpanded: boolean }[] = []
    if (visibleProps.length) {
      list.push({
        id: 'props',
        label: t('designer.property.propsSection'),
        defaultExpanded: true,
      })
    }
    if (eventNames.length) {
      list.push({
        id: 'events',
        label: t('designer.property.eventsSection'),
        defaultExpanded: true,
      })
    }
    return list
  }, [definition, eventNames.length, node, t, visibleProps.length])

  const title = node
    ? definition
      ? `${definition.icon || '📦'} ${definition.name}`
      : `⚠️ ${node.type}`
    : t('designer.property.titleFallback')

  const emptyText = (() => {
    if (!node) return t('designer.property.emptyNoSelection')
    if (!definition) return t('designer.property.unregistered', { type: node.type })
    if (!visibleProps.length && !eventNames.length) return t('designer.property.noEditable')
    return ''
  })()

  /** 读取某个 prop 的当前值（优先 node.props，fallback schema.default） */
  function getPropValue(key: string, schema: PropSchema): unknown {
    const nodeValue = node?.props?.[key]
    if (nodeValue !== undefined) return nodeValue
    return schema.default
  }

  function onString(key: string, event: ChangeEvent<HTMLInputElement>): void {
    onUpdateProp?.(key, event.target.value)
  }

  function onNumber(key: string, event: ChangeEvent<HTMLInputElement>): void {
    const v = Number(event.target.value)
    onUpdateProp?.(key, Number.isFinite(v) ? v : null)
  }

  function onBoolean(key: string, event: ChangeEvent<HTMLInputElement>): void {
    onUpdateProp?.(key, event.target.checked)
  }

  function onEnum(key: string, event: ChangeEvent<HTMLSelectElement>): void {
    onUpdateProp?.(key, event.target.value)
  }

  // ---------------------------------------------------------------------------
  // prop ↔ state 绑定
  // ---------------------------------------------------------------------------

  /** 该 prop 当前绑定的状态路径；未绑定返回 null */
  function boundPath(key: string): string | null {
    const value = node?.props?.[key]
    return isStateRef(value) ? value.$state : null
  }

  function toggleBind(key: string, schema: PropSchema): void {
    const path = boundPath(key)
    if (path) {
      const draft = literalDraftRef.current.get(key)
      onUpdateProp?.(key, draft !== undefined ? draft : schema.default)
      literalDraftRef.current.delete(key)
      return
    }
    const target = stateKeys[0]
    if (!target) return
    literalDraftRef.current.set(key, getPropValue(key, schema))
    onUpdateProp?.(key, { $state: target })
  }

  function bindTo(key: string, path: string): void {
    onUpdateProp?.(key, { $state: path })
  }

  // ---------------------------------------------------------------------------
  // 事件绑定
  // ---------------------------------------------------------------------------

  /** 事件是否已绑定动作 */
  function actionsOf(eventName: string): ActionSpec[] {
    return node?.events?.[eventName] ?? []
  }

  function emitActions(eventName: string, actions: ActionSpec[]): void {
    onUpdateEvent?.(eventName, actions.length ? actions : null)
  }

  function patchAction(eventName: string, index: number, next: ActionSpec | null): void {
    const list = actionsOf(eventName).slice()
    if (next === null) list.splice(index, 1)
    else list[index] = next
    emitActions(eventName, list)
    setPayloadErrors((previous) => {
      const key = `${eventName}:${index}`
      if (!(key in previous)) return previous
      const nextErrors = { ...previous }
      delete nextErrors[key]
      return nextErrors
    })
  }

  /** 新建 setState 动作时按状态字段类型给一个合法初值 */
  function defaultValueOf(key: string): JsonValue {
    const value = state?.[key]
    if (typeof value === 'boolean') return false
    if (typeof value === 'number') return 0
    return null
  }

  function addAction(eventName: string, kind: ActionSpec['action']): void {
    const list = actionsOf(eventName).slice()
    if (kind === 'setState') {
      const key = stateKeys[0]
      if (!key) return
      list.push({ action: 'setState', path: key, value: defaultValueOf(key) })
    } else {
      const handler = handlerOptions[0]
      if (!handler) return
      list.push({ action: 'handler', name: handler.name })
    }
    emitActions(eventName, list)
  }

  function changeActionKind(
    eventName: string,
    index: number,
    kind: ActionSpec['action'],
  ): void {
    const current = actionsOf(eventName)[index]
    if (!current || current.action === kind) return
    const list = actionsOf(eventName).slice()
    if (kind === 'setState') {
      const key = stateKeys[0]
      list[index] = {
        action: 'setState',
        path: key ?? '',
        value: key ? defaultValueOf(key) : null,
      }
    } else {
      const handler = handlerOptions[0]
      list[index] = { action: 'handler', name: handler?.name ?? '' }
    }
    emitActions(eventName, list)
  }

  function setStatePath(eventName: string, index: number, path: string): void {
    const current = actionsOf(eventName)[index]
    if (!current || current.action !== 'setState') return
    patchAction(eventName, index, { ...current, path, value: defaultValueOf(path) })
  }

  function setStateValue(eventName: string, index: number, raw: string): void {
    const current = actionsOf(eventName)[index]
    if (!current || current.action !== 'setState') return
    patchAction(eventName, index, { ...current, value: parseLiteral(raw) })
  }

  function setStateFlag(eventName: string, index: number, checked: boolean): void {
    const current = actionsOf(eventName)[index]
    if (!current || current.action !== 'setState') return
    patchAction(eventName, index, { ...current, value: checked })
  }

  function setHandlerName(eventName: string, index: number, name: string): void {
    const current = actionsOf(eventName)[index]
    if (!current || current.action !== 'handler') return
    patchAction(eventName, index, { ...current, name, payload: undefined })
  }

  /** payload 文本 → JSON；非法时只在本地标红，不写 DSL */
  function setHandlerPayload(eventName: string, index: number, raw: string): void {
    const current = actionsOf(eventName)[index]
    if (!current || current.action !== 'handler') return
    const key = `${eventName}:${index}`
    const text = raw.trim()
    if (!text) {
      patchAction(eventName, index, { action: 'handler', name: current.name })
      return
    }
    try {
      const parsed: unknown = JSON.parse(text)
      patchAction(eventName, index, {
        action: 'handler',
        name: current.name,
        payload: parsed as JsonValue,
      })
    } catch {
      setPayloadErrors((previous) => ({
        ...previous,
        [key]: t('designer.property.payloadInvalid'),
      }))
    }
  }

  function payloadText(action: ActionSpec, eventName: string, index: number): string {
    if (action.action !== 'handler' || action.payload === undefined) return ''
    const key = `${eventName}:${index}`
    if (payloadErrors[key]) return lastPayloadDraftRef.current[key] ?? ''
    return JSON.stringify(action.payload, null, 2)
  }

  function onPayloadInput(eventName: string, index: number, raw: string): void {
    lastPayloadDraftRef.current[`${eventName}:${index}`] = raw
    setHandlerPayload(eventName, index, raw)
  }

  function handlerDefinition(name: string): HandlerDefinition | undefined {
    return handlerOptions.find((item) => item.name === name)
  }

  function stateKindOf(path: string): 'boolean' | 'number' | 'text' {
    const root = path.split('.')[0]
    const value = state?.[root]
    if (typeof value === 'boolean') return 'boolean'
    if (typeof value === 'number') return 'number'
    return 'text'
  }

  /** 切换节点时重挂载字面量控件，保证显示 DSM 里的真实值 */
  const fieldKeyPrefix = node?.id ?? 'none'

  const headerActions: ReactNode = node ? (
    <span className="cw-page-property-panel__id">#{node.id}</span>
  ) : null

  const sectionSlots: Record<string, ReactNode> = {
    props: (
      <div className="cw-page-property-panel__props">
        {visibleProps.map(({ key, schema }) => (
          <div key={key} className="cw-page-property-panel__field">
            <div className="cw-page-property-panel__field-head">
              <span className="cw-page-property-panel__label">{schema.label || key}</span>
              {stateKeys.length ? (
                <button
                  className={[
                    'cw-page-property-panel__bind',
                    boundPath(key) ? 'is-bound' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={
                    boundPath(key)
                      ? t('designer.property.unbindTitle')
                      : t('designer.property.bindTitle')
                  }
                  onClick={() => toggleBind(key, schema)}
                >
                  {boundPath(key) ? t('designer.property.unbind') : t('designer.property.bind')}
                </button>
              ) : null}
            </div>

            {/* 已绑定 → 选状态字段，字面量控件隐藏 */}
            {boundPath(key) ? (
              <select
                className="cw-page-property-panel__bind-select"
                value={boundPath(key) as string}
                onChange={(event) => bindTo(key, targetValue(event))}
              >
                {!stateKeys.includes(boundPath(key) as string) ? (
                  <option value={boundPath(key) as string}>
                    {boundPath(key)}
                    {t('designer.property.undeclared')}
                  </option>
                ) : null}
                {stateKeys.map((stateKey) => (
                  <option key={stateKey} value={stateKey}>
                    {stateKey}
                  </option>
                ))}
              </select>
            ) : (
              <>
                {/* enum → select */}
                {schema.type === 'enum' ? (
                  <select
                    value={String(getPropValue(key, schema) ?? '')}
                    onChange={(event) => onEnum(key, event)}
                  >
                    {(schema.values ?? []).map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                ) : schema.type === 'boolean' ? (
                  <input
                    key={`${fieldKeyPrefix}-${key}-bool`}
                    type="checkbox"
                    checked={Boolean(getPropValue(key, schema))}
                    onChange={(event) => onBoolean(key, event)}
                  />
                ) : schema.type === 'number' ? (
                  <input
                    key={`${fieldKeyPrefix}-${key}-number`}
                    type="number"
                    value={
                      getPropValue(key, schema) === null ||
                      getPropValue(key, schema) === undefined
                        ? ''
                        : String(getPropValue(key, schema))
                    }
                    onChange={(event) => onNumber(key, event)}
                  />
                ) : schema.type === 'string' ? (
                  <input
                    key={`${fieldKeyPrefix}-${key}-text`}
                    type="text"
                    value={String(getPropValue(key, schema) ?? '')}
                    onChange={(event) => onString(key, event)}
                  />
                ) : null}
              </>
            )}
          </div>
        ))}
      </div>
    ),
    events: (
      <div className="cw-page-property-panel__events">
        {eventNames.map((eventName) => (
          <div key={eventName} className="cw-page-property-panel__event">
            <div className="cw-page-property-panel__event-head">
              <span className="cw-page-property-panel__event-name">{eventName}</span>
              <span className="cw-page-property-panel__event-count">
                {t('designer.property.actionCount', { count: actionsOf(eventName).length })}
              </span>
            </div>

            {!actionsOf(eventName).length ? (
              <div className="cw-page-property-panel__event-empty">
                {t('designer.property.noActions')}
              </div>
            ) : null}

            {actionsOf(eventName).map((action, index) => (
              <div key={`${eventName}-${index}`} className="cw-page-property-panel__action">
                <div className="cw-page-property-panel__action-head">
                  <select
                    className="cw-page-property-panel__action-kind"
                    value={action.action}
                    onChange={(event) =>
                      changeActionKind(
                        eventName,
                        index,
                        targetValue(event) as ActionSpec['action'],
                      )
                    }
                  >
                    <option value="setState" disabled={!stateKeys.length}>
                      {t('designer.property.setStateAction')}
                    </option>
                    <option value="handler" disabled={!handlerOptions.length}>
                      {t('designer.property.handlerAction')}
                    </option>
                  </select>
                  <button
                    className="cw-page-property-panel__action-remove"
                    title={t('designer.property.removeAction')}
                    onClick={() => patchAction(eventName, index, null)}
                  >
                    ×
                  </button>
                </div>

                {/* setState：状态字段 + 值 */}
                {action.action === 'setState' ? (
                  <div className="cw-page-property-panel__action-body">
                    <select
                      value={action.path}
                      onChange={(event) => setStatePath(eventName, index, targetValue(event))}
                    >
                      <option value="" disabled>
                        {t('designer.property.selectStateField')}
                      </option>
                      {stateKeys.map((key) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ))}
                    </select>
                    {stateKindOf(action.path) === 'boolean' ? (
                      <label className="cw-page-property-panel__field--inline">
                        <input
                          type="checkbox"
                          checked={Boolean(action.value)}
                          onChange={(event) =>
                            setStateFlag(eventName, index, event.target.checked)
                          }
                        />
                        <span className="cw-page-property-panel__label">
                          {action.value ? 'true' : 'false'}
                        </span>
                      </label>
                    ) : (
                      <input
                        type={stateKindOf(action.path) === 'number' ? 'number' : 'text'}
                        value={action.value === null ? '' : String(action.value ?? '')}
                        placeholder={t('designer.property.valuePlaceholder')}
                        onChange={(event) =>
                          setStateValue(eventName, index, targetValue(event))
                        }
                      />
                    )}
                  </div>
                ) : (
                  <div className="cw-page-property-panel__action-body">
                    <select
                      value={action.name}
                      onChange={(event) =>
                        setHandlerName(eventName, index, targetValue(event))
                      }
                    >
                      <option value="" disabled>
                        {t('designer.property.selectHandler')}
                      </option>
                      {handlerOptions.map((item) => (
                        <option key={item.name} value={item.name}>
                          {item.label || item.name}
                        </option>
                      ))}
                    </select>
                    {handlerDefinition(action.name)?.description ? (
                      <p className="cw-page-property-panel__hint">
                        {handlerDefinition(action.name)?.description}
                      </p>
                    ) : null}
                    {handlerDefinition(action.name)?.params ? (
                      <textarea
                        key={`${fieldKeyPrefix}-${eventName}-${index}-payload`}
                        className="cw-page-property-panel__payload"
                        rows={3}
                        defaultValue={payloadText(action, eventName, index)}
                        placeholder='{"value":{"$event":0}}'
                        onChange={(event) =>
                          onPayloadInput(eventName, index, event.target.value)
                        }
                      />
                    ) : null}
                    {payloadErrors[`${eventName}:${index}`] ? (
                      <p className="cw-page-property-panel__error">
                        {payloadErrors[`${eventName}:${index}`]}
                      </p>
                    ) : handlerDefinition(action.name)?.params ? (
                      <p className="cw-page-property-panel__hint">
                        {t('designer.property.payloadHint', {
                          state: '{$state:"key"}',
                          event: '{$event:0}',
                        })}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            ))}

            <div className="cw-page-property-panel__event-add">
              <button
                disabled={!stateKeys.length}
                title={
                  stateKeys.length
                    ? t('designer.property.bindStateWriteTitle')
                    : t('designer.property.noStateFieldsTitle')
                }
                onClick={() => addAction(eventName, 'setState')}
              >
                {t('designer.property.addState')}
              </button>
              <button
                disabled={!handlerOptions.length}
                title={
                  handlerOptions.length
                    ? t('designer.property.bindHandlerTitle')
                    : t('designer.property.noHandlersTitle')
                }
                onClick={() => addAction(eventName, 'handler')}
              >
                {t('designer.property.addHandler')}
              </button>
            </div>
          </div>
        ))}

        {!stateKeys.length && !handlerOptions.length ? (
          <p className="cw-page-property-panel__hint">{t('designer.property.declareHint')}</p>
        ) : null}
      </div>
    ),
  }

  return (
    <CwDesignInspector
      className="cw-page-property-panel"
      sections={sections}
      texts={{ title, empty: emptyText }}
      headerActions={headerActions}
      sectionSlots={sectionSlots}
    />
  )
}

export default CwPagePropertyPanel