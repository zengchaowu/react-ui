/**
 * 插件运行时（React 端）。
 *
 * 根组件只把 DOM 事件交给这里，由运行时按 `priority` 升序依次询问插件，
 * 谁先返回 `true` 谁消费该事件；组件本身不再关心「有哪些能力、顺序如何」。
 *
 * 与 Vue 端的差异：React 每次渲染都会重新生成插件闭包（插件内部读到的是当次渲染的状态），
 * 因此本函数按调用方的渲染节奏被调用；插件写入编辑器走 `context` 的 getter，
 * 即使控制器被宿主替换（切换文档）也能取到最新实例。
 */
import type {
  DocEditorPlugin,
  DocEditorPluginContext,
  DocEditorPluginHost,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'

/** 运行时依赖 */
export interface DocEditorPluginsOptions {
  /** 安装的插件（构造时排序一次） */
  plugins: DocEditorPlugin[]
  /** 插件回写编辑器用的上下文 */
  context: DocEditorPluginContext
}

/** 未声明 priority 的插件排在中间 */
const DEFAULT_PRIORITY = 100

/** 需要返回布尔值的「可消费事件」钩子 */
type ConsumableHook =
  | 'keydown'
  | 'beforeInput'
  | 'paste'
  | 'copy'
  | 'cut'
  | 'drop'
  | 'compositionStart'
  | 'compositionEnd'

/** 只做副作用的钩子 */
type NotifyHook = 'mouseOver' | 'mouseOut'

/** 创建插件宿主：排序、挂载、事件分发 */
export function useDocEditorPlugins(options: DocEditorPluginsOptions): DocEditorPluginHost {
  const plugins = [...options.plugins].sort(
    (a, b) => (a.priority ?? DEFAULT_PRIORITY) - (b.priority ?? DEFAULT_PRIORITY),
  )
  const context = options.context
  let mounted = false

  function dispatch(hook: ConsumableHook, event: Event): boolean {
    for (const plugin of plugins) {
      const handler = plugin[hook] as unknown as
        | ((ctx: DocEditorPluginContext, ev: Event) => boolean | void)
        | undefined
      if (!handler) continue
      if (handler(context, event) === true) return true
    }
    return false
  }

  function notify(hook: NotifyHook, event: Event): void {
    for (const plugin of plugins) {
      const handler = plugin[hook] as unknown as
        | ((ctx: DocEditorPluginContext, ev: Event) => void)
        | undefined
      handler?.(context, event)
    }
  }

  function mount(): void {
    if (mounted) return
    mounted = true
    for (const plugin of plugins) plugin.mount?.(context)
  }

  function destroy(): void {
    if (!mounted) return
    mounted = false
    for (const plugin of [...plugins].reverse()) plugin.destroy?.(context)
  }

  function update(): void {
    for (const plugin of plugins) plugin.update?.(context)
  }

  return {
    plugins,
    mount,
    destroy,
    update,
    keydown: (event) => dispatch('keydown', event),
    beforeInput: (event) => dispatch('beforeInput', event),
    paste: (event) => dispatch('paste', event),
    copy: (event) => dispatch('copy', event),
    cut: (event) => dispatch('cut', event),
    drop: (event) => dispatch('drop', event),
    compositionStart: (event) => dispatch('compositionStart', event),
    compositionEnd: (event) => dispatch('compositionEnd', event),
    mouseOver: (event) => notify('mouseOver', event),
    mouseOut: (event) => notify('mouseOut', event),
  }
}
