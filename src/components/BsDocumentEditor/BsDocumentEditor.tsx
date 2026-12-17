import {
  Fragment,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import { docPlainText } from '@zengchaowu/shared/functions/editor/doc/docTree'
import { docPointAtStart } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { docToHtml } from '@zengchaowu/shared/functions/editor/doc/docHtml'
import { computeScrollIntoViewDelta } from '@zengchaowu/shared/functions/dom/computeScrollIntoViewDelta'
import { isEditableTarget } from '@zengchaowu/shared/vue-hooks/dom/useModKeyShortcut'
import {
  createDocInsertItems,
  type DocMenuTranslate,
} from '@zengchaowu/shared/functions/editor/doc/docMenuItems'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import type {
  BsDocumentEditorActions,
  BsDocumentEditorState,
  BsDocumentRemoteCursor,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'
import { CwIcon } from '../CwIcon/CwIcon'
import { BsDocumentEditorContext } from './context'
import { BsDocumentHeader } from './BsDocumentHeader'
import { BsDocumentToolbar } from './BsDocumentToolbar'
import { BsDocumentNode } from './BsDocumentNode'
import { BsDocumentSlashPanel } from './BsDocumentSlashPanel'
import { BsDocumentInsertPanel } from './BsDocumentInsertPanel'
import { BsDocumentLinkPopup } from './BsDocumentLinkPopup'
import { BsDocumentLinkBubble } from './BsDocumentLinkBubble'
import { useDocEditorInput } from './useDocEditorInput'
import { useDocEditorSlash } from './useDocEditorSlash'
import { useDocEditorLink } from './useDocEditorLink'
import { useDocEditorPlugins } from './useDocEditorPlugins'
import type { DocEditorPluginContext } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import { docCaretMetrics, docPathKey, docSelectionRect, docSelectionRects, findDocBlockElement } from './useDocEditorDom'
import type { DocCaretRect } from './useDocEditorDom'
import './bs-document-body.css'

/** 工具栏布局：单行 / 双行 / 隐藏 */
type ToolbarLayout = 'single' | 'double' | 'hidden'

const TOOLBAR_LAYOUT_KEY = 'cw-doc-toolbar-layout'

/** 光标滚进可视区域时上下保留的余量 */
const CARET_SCROLL_MARGIN = 24

/** 读宿主上次选择的工具栏布局：读不到按单行处理 */
function readStoredLayout(): ToolbarLayout {
  try {
    const stored = localStorage.getItem(TOOLBAR_LAYOUT_KEY)
    if (stored === 'double' || stored === 'hidden') return stored
  } catch {
    // 隐私模式禁用 localStorage 时按单行处理
  }
  return 'single'
}

export interface BsDocumentEditorProps {
  state: BsDocumentEditorState
  /**
   * 头部元信息（编辑者 / 成员 / 创建时间）整块替换。
   *
   * 对应 Vue 端的 `#header-meta` 槽位；不传时用组件库的默认实现（数据来自 `state.header`）。
   */
  headerMeta?: ReactNode
}

/**
 * 自研文档编辑器（React 端）。
 *
 * 宿主持有控制器（`state.controller`）并把文档状态交给本组件渲染；
 * 组件只做「DOM 事件 → 命令」与「状态 → DOM」两件事，编辑语义全在
 * `@zengchaowu/shared` 的 `functions/editor/doc` 里。
 *
 * 与 Vue 端的映射关系：控制器订阅 → `useState` + `useEffect`（等价 `watch`），
 * `provide/inject` → React context，`defineExpose` → `useImperativeHandle`。
 */
export const BsDocumentEditor = forwardRef<BsDocumentEditorActions, BsDocumentEditorProps>(
  function BsDocumentEditor({ state, headerMeta }, ref) {
    const t = useCommonDocEditorText()
    const controller = state.controller
    const [editorState, setEditorState] = useState<DocEditorState>(() => controller.getState())

    const bodyRef = useRef<HTMLDivElement | null>(null)
    /** 正文外层滚动容器：光标越界时由它负责滚动 */
    const scrollRef = useRef<HTMLDivElement | null>(null)
    /** 正在输入法合成的块路径：合成期间该块不重新渲染，避免打断 IME */
    const composingKeyRef = useRef<string | null>(null)
    /**
     * 块的重挂版本号：浏览器直接改 DOM 后（输入法提交）把它 +1，
     * 该块会用新 key 重新挂载，DOM 与模型强制一致，不会残留浏览器写进去的文字。
     */
    const [blockEpoch, setBlockEpoch] = useState<Record<string, number>>({})
    const blockEpochRef = useRef(blockEpoch)
    blockEpochRef.current = blockEpoch

    const blockRenderKey = useCallback(
      (path: readonly number[]): string => {
        const key = docPathKey(path)
        return `${key}#${blockEpochRef.current[key] ?? 0}`
      },
      [],
    )

    const refreshDocBlock = useCallback((path: readonly number[]) => {
      const key = docPathKey(path)
      setBlockEpoch((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }))
    }, [])
    /**
     * 鼠标拖选期间不写回 DOM 选区，避免和浏览器的拖选打架。
     *
     * 这是唯一需要「先别写」的时刻：指针手势结束（pointerup）时把 DOM 选区一次性采纳进模型。
     */
    const pointerSelectingRef = useRef(false)

    const isReadonly = state.readonly === true || state.captureMode === true
    const placeholder = state.placeholder || t('commonDocEditor.editorPlaceholder')
    /**
     * 焦点是否在正文里。
     *
     * 标题 / 元信息是正文之外的输入框，它们拿到焦点时正文选区不会变，
     * 工具栏若继续跟随正文选区就会显示「上次停留那一行」的块类型与格式。
     */
    const [bodyFocused, setBodyFocused] = useState(false)
    const [aiFlashing, setAiFlashing] = useState(false)
    const [cursorRects, setCursorRects] = useState<
      Array<{
        cursor: BsDocumentRemoteCursor
        initial: string
        style: CSSProperties
        /** 远端选区高亮块：跨行 / 全选时每行一块，折叠光标时为空 */
        selections: CSSProperties[]
      }>
    >([])
    const cursorLayerRef = useRef<HTMLDivElement | null>(null)

    /* -------------------------------------------------------------- 状态订阅 */

    useEffect(() => {
      setEditorState(controller.getState())
      return controller.subscribe((next) => setEditorState(next))
    }, [controller])

    /* -------------------------------------------------------------- 输入接管 */

    const input = useDocEditorInput({
      bodyRef,
      controller,
      state: editorState,
      readonly: isReadonly,
      composingKey: composingKeyRef,
      refreshBlock: refreshDocBlock,
      uploadImage: state.uploadImage,
    })

    const slash = useDocEditorSlash({
      bodyRef,
      controller,
      readonly: isReadonly,
    })

    const link = useDocEditorLink({
      controller,
      state: editorState,
      readonly: isReadonly,
    })

    function execute(command: DocEditorCommand) {
      controller.execute(command)
    }

    /* -------------------------------------------------------------- 插件运行时 */

    /**
     * 插件上下文：插件通过它读写编辑器，永远取最新的控制器与状态。
     *
     * React 没有 Vue 的 getter 对象，这里把 props / 状态 / 控制器都放进 ref，
     * 再用 getter 拼上下文：控制器被宿主替换（切换文档）后插件仍拿到最新实例。
     */
    const stateRef = useRef(state)
    stateRef.current = state
    const controllerRef = useRef(controller)
    controllerRef.current = controller
    const editorStateRef = useRef(editorState)
    editorStateRef.current = editorState

    const pluginContext: DocEditorPluginContext = {
      get controller() {
        return controllerRef.current
      },
      getState: () => editorStateRef.current,
      isReadonly: () => stateRef.current.readonly === true || stateRef.current.captureMode === true,
      getRoot: () => bodyRef.current,
      getBlockElement: (path) => findDocBlockElement(bodyRef.current, path),
      refreshBlock: refreshDocBlock,
      execute: (command) => controllerRef.current.execute(command),
      get uploadImage() {
        return stateRef.current.uploadImage
      },
      get insert() {
        return stateRef.current.insert
      },
    }

    /**
     * 插件运行时：斜杠菜单（50）先于基础输入（100），链接气泡（200）只做悬停展示。
     * 新增能力只要再写一个 `DocEditorPlugin` 加进这个数组。
     */
    const plugins = useDocEditorPlugins({
      plugins: [input.plugin, slash.plugin, link.plugin],
      context: pluginContext,
    })

    /** 挂载 / 卸载各广播一次：插件通过上下文 getter 拿最新状态，不需要跟随重渲染重挂 */
    useEffect(() => {
      plugins.mount()
      return () => plugins.destroy()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    /* -------------------------------------------------------------- 光标滚动 */

    /**
     * 光标跑出可视区域时把编辑区滚回来。
     *
     * 回车在最下方新建一行、粘贴长内容、撤销跳到远处块都会越界；
     * 滚动量由 shared 的纯函数计算，这里只负责取矩形并执行。
     *
     * 坐标一律用视口坐标：`docCaretMetrics` 来自 `Range.getBoundingClientRect()`，
     * 不要再叠加正文自身的 `rootRect.top` —— 正文在滚动容器里上移后它的视口 top 是负值，
     * 叠加会把光标算得比实际高一截，末行就越界也判不出来（表现为「滚不到最后一行」）。
     */
    function keepCaretVisible(metrics: DocCaretRect | null): void {
      const scroller = scrollRef.current
      if (!metrics || !scroller) return
      const viewRect = scroller.getBoundingClientRect()
      const delta = computeScrollIntoViewDelta(
        { top: metrics.top, bottom: metrics.top + metrics.height },
        { top: viewRect.top, bottom: viewRect.bottom },
        CARET_SCROLL_MARGIN,
      )
      if (delta) scroller.scrollBy({ top: delta })
    }

    /**
     * 模型是选区的唯一来源：状态一变就把选区投影回 DOM。
     *
     * 拖选期间不能写（会把用户刚拖出来的范围改掉），输入法合成期间由浏览器自己管光标。
     * editorState 是唯一触发源：插件、选区投影、滚动都从同一份快照推导。
     */
    useEffect(() => {
      plugins.update()
      if (pointerSelectingRef.current || composingKeyRef.current) return
      input.syncSelectionToDom()
      scrollCaretIntoView()
      // 新块插入 / 字体回流会让行盒高度在下一帧才稳定，落帧后再量一次
      requestAnimationFrame(() => scrollCaretIntoView())
    }, [editorState])

    /** 光标跑出可视区域时把编辑区滚回来 */
    function scrollCaretIntoView(): void {
      const root = bodyRef.current
      if (!root || isReadonly) return
      const active = document.activeElement
      if (!active || !root.contains(active)) return
      keepCaretVisible(docCaretMetrics(root, editorStateRef.current.selection))
    }

    /* -------------------------------------------------------------- 远端光标 */

    /**
     * 视口尺寸版本号。
     *
     * 远端竖线是按 DOM 矩形量出来的，窗口 resize 后所有块的位置都会变，
     * 必须重量一次；不参与渲染，只用来把测量 effect 重新触发。
     */
    const [resizeEpoch, setResizeEpoch] = useState(0)

    useEffect(() => {
      const onResize = () => setResizeEpoch((value) => value + 1)
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
    }, [])

    /** 把远端协作者的光标位置换算成相对正文的像素坐标 */
    useEffect(() => {
      const root = bodyRef.current
      const layer = cursorLayerRef.current
      const cursors = state.cursors ?? []
      if (!root || !layer || !cursors.length) {
        setCursorRects((current) => (current.length ? [] : current))
        return
      }
      // 以光标图层自身的矩形为基准：图层是 `absolute inset-0`，相对哪个祖先定位都不影响换算
      const layerRect = layer.getBoundingClientRect()
      const next: Array<{
        cursor: BsDocumentRemoteCursor
        initial: string
        style: CSSProperties
        selections: CSSProperties[]
      }> = []
      for (const cursor of cursors) {
        // 光标画在选区的「活动端」：远端拖选时 anchor 是起点、head 才是他拖到的地方，
        // 按 anchor 画就会把光标摆到选区前面
        const head = cursor.selection.head
        const metrics = docCaretMetrics(root, { anchor: head, head })
        if (!metrics) continue
        // 远端拉选 / 全选：把每一行的选区矩形画成半透明色块，和本地选区观感一致
        const selections = docSelectionRects(root, cursor.selection)
          .filter((rect) => rect.width > 1)
          .map((rect) => ({
            left: `${rect.left - layerRect.left}px`,
            top: `${rect.top - layerRect.top}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            backgroundColor: cursor.color,
          }))
        next.push({
          cursor,
          initial: (cursor.name || '?').slice(0, 1).toUpperCase(),
          style: {
            left: `${metrics.left - layerRect.left}px`,
            top: `${metrics.top - layerRect.top}px`,
            height: `${metrics.height}px`,
            backgroundColor: cursor.color,
          },
          selections,
        })
      }
      setCursorRects((current) => {
        const keyOf = (list: Array<{ style: CSSProperties; selections: CSSProperties[] }>) =>
          JSON.stringify(list.map((item) => [item.style, item.selections]))
        return keyOf(current) === keyOf(next) ? current : next
      })
    }, [state.cursors, editorState, resizeEpoch])

    /* -------------------------------------------------------------- AI 改动 */

    /** AI 改动提示：正文整体闪一下，提示「这段内容被 AI 改过」 */
    useEffect(() => {
      const flash = state.aiFlash
      if (!flash || isReadonly) return
      if (flash.before === flash.after) return
      setAiFlashing(true)
      const timer = setTimeout(() => setAiFlashing(false), 1600)
      return () => clearTimeout(timer)
    }, [state.aiFlash, isReadonly])

    /* -------------------------------------------------------------- 工具栏布局 */

    const [toolbarLayout, setToolbarLayoutState] = useState<ToolbarLayout>(
      () => state.toolbarLayout ?? readStoredLayout(),
    )
    const [lastVisibleLayout, setLastVisibleLayout] = useState<'single' | 'double'>(
      toolbarLayout === 'double' ? 'double' : 'single',
    )

    function setToolbarLayout(layout: ToolbarLayout) {
      setToolbarLayoutState(layout)
      if (layout !== 'hidden') setLastVisibleLayout(layout)
      try {
        localStorage.setItem(TOOLBAR_LAYOUT_KEY, layout)
      } catch {
        // 忽略写入失败：只在本次会话生效
      }
    }

    /* -------------------------------------------------------------- 插入面板 */

    const [insertOpen, setInsertOpen] = useState(false)
    const [insertReference, setInsertReference] = useState<VirtualElement | undefined>(undefined)
    const insertAnchorRef = useRef<HTMLElement | null>(null)

    function openInsertPanel(anchor: HTMLElement | null) {
      insertAnchorRef.current = anchor
      setInsertReference({
        getBoundingClientRect: () => anchor?.getBoundingClientRect() ?? new DOMRect(),
      })
      setInsertOpen(true)
    }

    /** 插入面板条目：宿主没给图片来源时图片项置灰 */
    const insertItems = createDocInsertItems(t as DocMenuTranslate, {
      hasImage: Boolean(state.insert?.image || state.uploadImage),
      hasTable: Boolean(state.insert?.table),
      hasLink: true,
    })

    /** 宿主没提供选图能力时，退回到自带文件选择 + 上传 */
    function pickLocalImage() {
      const upload = state.uploadImage
      if (!upload) return
      const picker = document.createElement('input')
      picker.type = 'file'
      picker.accept = 'image/*'
      picker.multiple = true
      picker.onchange = async () => {
        const files = Array.from(picker.files ?? [])
        const nodes: Array<{ type: string; attrs: Record<string, unknown> }> = []
        for (const file of files) {
          const result = await upload(file)
          nodes.push({ type: 'image', attrs: { src: result.publicUrl, alt: file.name } })
        }
        if (nodes.length) execute({ type: 'insertBlocks', nodes })
      }
      picker.click()
    }

    /** 插入面板选中：先关面板，再按条目类型分流到宿主能力或数据化命令 */
    function onInsertSelect(item: { action?: string; command?: unknown }) {
      setInsertOpen(false)
      if (item.action === 'image') {
        if (state.insert?.image) state.insert.image()
        else pickLocalImage()
        return
      }
      if (item.action === 'table') {
        state.insert?.table?.(3, 3)
        return
      }
      if (item.action === 'link') {
        link.openEditor(insertAnchorRef.current)
        return
      }
      if (item.command) execute(item.command as DocEditorCommand)
    }

    function onInsertTable(rows: number, cols: number) {
      setInsertOpen(false)
      state.insert?.table?.(rows, cols)
    }

    /* -------------------------------------------------------------- 页面级快捷键 */

    /**
     * 焦点不在正文时（点过工具栏、页面空白处）仍让撤销 / 重做生效；
     * Ctrl/Cmd+S 对协同文档没有真实保存动作，拦截浏览器「保存网页」并提示同步状态。
     */
    function onWindowKeydown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 's') {
        event.preventDefault()
        if (isReadonly) return
        const syncState = state.syncState
        if (state.collabError || syncState === 'offline') {
          showMessage(t('commonDocEditor.saveOffline'), 'error')
        } else if (syncState === 'connecting' || syncState === undefined) {
          showMessage(t('commonDocEditor.savePending'), 'warning')
        } else {
          showMessage(t('commonDocEditor.saveSynced'), 'success')
        }
        return
      }
      if (isEditableTarget(event.target)) return
      if (isReadonly) return
      if (key === 'z' && event.shiftKey) {
        event.preventDefault()
        execute({ type: 'redo' })
      } else if (key === 'z') {
        event.preventDefault()
        execute({ type: 'undo' })
      } else if (key === 'y') {
        event.preventDefault()
        execute({ type: 'redo' })
      }
    }

    /**
     * 全局监听（window keydown / 原生 beforeinput / pointerup）
     * 只注册一次，通过 ref 转发到最新一次渲染的函数，避免闭包读到旧状态。
     */
    const latestRef = useRef({
      commitSelectionFromDom: () => {},
      syncSelectionToDom: () => {},
      onWindowKeydown: (_event: KeyboardEvent) => {},
      onBeforeInput: (_event: InputEvent) => {},
    })

    useEffect(() => {
      latestRef.current = {
        commitSelectionFromDom: () => {
          input.commitSelectionFromDom()
        },
        syncSelectionToDom: () => {
          input.syncSelectionToDom()
        },
        onWindowKeydown,
        onBeforeInput: (event: InputEvent) => {
          plugins.beforeInput(event)
        },
      }
    })

    /** 从标题进入正文：光标落到正文第一块开头，并把焦点交给正文容器 */
    function focusBodyStart() {
      const point = docPointAtStart(controller.getState().doc)
      controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
      // 先聚焦再投影：选区投影要求焦点已经在正文里
      requestAnimationFrame(() => {
        bodyRef.current?.focus()
        latestRef.current.syncSelectionToDom()
      })
    }

    useEffect(() => {
      const onWindowKeydownCapture = (event: KeyboardEvent) => {
        latestRef.current.onWindowKeydown(event)
      }
      /**
       * 拖选过程中把 DOM 选区实时同步进模型。
       *
       * 这一步不能省：工具栏的加粗 / 高亮状态由模型选区推导，
       * 只在 pointerup 同步会让整段拖选期间的高亮状态停在上一次落点上。
       * 只读模型、不写 DOM，所以不会打断浏览器的拖选。
       */
      let selectionSyncFrame = 0
      const onWindowPointerMove = () => {
        if (!pointerSelectingRef.current || selectionSyncFrame) return
        selectionSyncFrame = requestAnimationFrame(() => {
          selectionSyncFrame = 0
          if (!pointerSelectingRef.current) return
          latestRef.current.commitSelectionFromDom()
        })
      }
      /**
       * 指针手势结束：DOM 光标这时才是用户真正想去的位置，一次性采纳进模型。
       * 挂在 window 捕获阶段，拖选到正文外松手也能收尾。
       */
      const onWindowPointerUp = () => {
        if (!pointerSelectingRef.current) return
        pointerSelectingRef.current = false
        if (selectionSyncFrame) {
          cancelAnimationFrame(selectionSyncFrame)
          selectionSyncFrame = 0
        }
        latestRef.current.commitSelectionFromDom()
      }
      window.addEventListener('keydown', onWindowKeydownCapture, true)
      window.addEventListener('pointerup', onWindowPointerUp, true)
      window.addEventListener('pointermove', onWindowPointerMove, true)
      return () => {
        window.removeEventListener('keydown', onWindowKeydownCapture, true)
        window.removeEventListener('pointerup', onWindowPointerUp, true)
        window.removeEventListener('pointermove', onWindowPointerMove, true)
        if (selectionSyncFrame) cancelAnimationFrame(selectionSyncFrame)
      }
    }, [])

    /** 原生 beforeinput：React 的合成事件对 inputType 覆盖不全，这里直接挂在正文上 */
    useEffect(() => {
      const node = bodyRef.current
      if (!node) return
      const handler = (event: Event) => {
        if (!(event instanceof InputEvent)) return
        latestRef.current.onBeforeInput(event)
      }
      node.addEventListener('beforeinput', handler)
      return () => node.removeEventListener('beforeinput', handler)
    }, [])

    /* -------------------------------------------------------------- 对外动作 */

    useImperativeHandle(
      ref,
      () => ({
        focus: () => bodyRef.current?.focus(),
        execute: (command: DocEditorCommand) => {
          controller.execute(command)
        },
        scrollSelectionIntoView: () => {
          const root = bodyRef.current
          const rect = docSelectionRect(root, controller.getState().selection)
          if (!rect || !root) return
          root.scrollBy({ top: rect.top - 120, behavior: 'smooth' })
        },
        getHtml: () => docToHtml(controller.getState().doc),
        getText: () => docPlainText(controller.getState().doc),
      }),
      [controller],
    )

    /* -------------------------------------------------------------- 渲染 */

    /** 标题区：宿主只提供数据与保存动作 */
    const headerState = state.header
      ? {
          ...state.header,
          readonly: state.header.readonly === true || isReadonly,
          hideMeta: state.header.hideMeta === true || state.captureMode === true,
        }
      : null

    return (
      <BsDocumentEditorContext.Provider
        value={{
          controller,
          state: editorState,
          readonly: isReadonly,
          placeholder,
          highlightCode: state.highlightCode,
          uploadImage: state.uploadImage,
          composingKey: composingKeyRef,
          blockRenderKey,
        }}
      >
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-color-container)]">
          {state.collabError ? (
            <p className="mx-3 mt-2 shrink-0 rounded border border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-2 py-1.5 text-xs text-[var(--text-color-primary)]">
              {state.collabError}
            </p>
          ) : null}

          {!isReadonly && !state.captureMode && toolbarLayout !== 'hidden' ? (
            <BsDocumentToolbar
              state={editorState}
              readonly={isReadonly}
              layout={toolbarLayout === 'double' ? 'double' : 'single'}
              active={bodyFocused}
              linkActive={bodyFocused && link.linkActive}
              canCreateLink={bodyFocused && link.canCreateLink}
              onCommand={execute}
              onOpenInsert={openInsertPanel}
              onOpenLink={link.openEditor}
              onRemoveLink={link.remove}
              onLayoutChange={setToolbarLayout}
            />
          ) : null}

          {!isReadonly && !state.captureMode && toolbarLayout === 'hidden' ? (
            <button
              type="button"
              className="absolute right-3 top-2 z-[var(--z-index-sticky)] inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-primary)] shadow-sm hover:bg-[var(--bg-color-component-hover)]"
              title={t('commonDocEditor.toolbarShow')}
              aria-label={t('commonDocEditor.toolbarShow')}
              onClick={() => setToolbarLayout(lastVisibleLayout)}
            >
              <CwIcon name="common--dir--arrow-down-line" prefix="icon" size={1} className="rotate-180" />
            </button>
          ) : null}

          <div
            ref={scrollRef}
            className={`min-h-0 flex-1 overflow-auto${state.captureMode ? ' !overflow-hidden' : ''}`}
          >
            <div
              className={[
                'mx-auto max-w-[52rem] px-6 pb-16 pt-10 sm:px-12',
                state.captureMode ? 'max-w-none px-14 pb-4 pt-6' : '',
              ].join(' ')}
            >
              {headerState ? <BsDocumentHeader state={headerState} headerMeta={headerMeta} onFocusBody={focusBodyStart} /> : null}
              <div className="relative">
                <div
                  ref={bodyRef}
                  className={[
                    'bs-doc-body',
                    aiFlashing ? 'bs-doc-ai-flash' : '',
                  ].join(' ')}
                  contentEditable={!isReadonly}
                  suppressContentEditableWarning
                  spellCheck={false}
                  role="textbox"
                  aria-multiline="true"
                  tabIndex={0}
                  onFocus={() => setBodyFocused(true)}
                  onBlur={(event) => {
                    const next = event.relatedTarget
                    if (next instanceof Node && bodyRef.current?.contains(next)) return
                    input.clearEdgeCaretOnBlur()
                    setBodyFocused(false)
                  }}
                  onKeyDown={(event) => plugins.keydown(event.nativeEvent)}
                  onPaste={(event) => plugins.paste(event.nativeEvent)}
                  onCopy={(event) => plugins.copy(event.nativeEvent)}
                  onCut={(event) => plugins.cut(event.nativeEvent)}
                  onDrop={(event) => plugins.drop(event.nativeEvent)}
                  onCompositionStart={(event) => plugins.compositionStart(event.nativeEvent)}
                  onCompositionEnd={(event) => plugins.compositionEnd(event.nativeEvent)}
                  onPointerDown={(event) => {
                    pointerSelectingRef.current = true
                    input.beginPointerGesture()
                    input.onBodyPointerDown(event)
                  }}
                  onDoubleClick={(event) => input.onDoubleClick(event.nativeEvent)}
                  onMouseOver={(event) => plugins.mouseOver(event.nativeEvent)}
                  onMouseOut={(event) => plugins.mouseOut(event.nativeEvent)}
                >
                  {editorState.doc.content.map((node, index) => (
                    <BsDocumentNode key={blockRenderKey([index])} node={node} path={[index]} />
                  ))}
                </div>

                {/* 正文右侧交互区：不占布局，点击可把光标放到对应行行尾 */}
                <div
                  className="bs-doc-right-gutter"
                  aria-hidden="true"
                  onPointerDown={(event) => {
                    event.preventDefault()
                    input.placeCaretAtRightEdge(event.clientY)
                  }}
                />

                {/* 远端协作者光标：位置由文档点换算，纯展示不参与编辑 */}
                <div ref={cursorLayerRef} className="pointer-events-none absolute inset-0" aria-hidden="true">
                  {cursorRects.map((item) => (
                    <Fragment key={item.cursor.clientId}>
                      {/* 远端选区（拉选 / 全选）：每行一块半透明底色 */}
                      {item.selections.map((selectionStyle, index) => (
                        <span
                          key={`${item.cursor.clientId}-selection-${index}`}
                          className="absolute rounded-[2px] opacity-[0.18]"
                          style={selectionStyle}
                        />
                      ))}
                      <div
                        className="absolute w-0.5 rounded-full"
                        style={item.style}
                      >
                        {/* 光标顶部只露头像，昵称放到悬停气泡里 */}
                        <span className="group pointer-events-auto absolute left-[-0.85rem] top-[-1.8rem] h-[1.8rem] w-[1.8rem]">
                          {item.cursor.avatar ? (
                            <img
                              src={item.cursor.avatar}
                              alt=""
                              className="h-full w-full rounded-full object-cover ring-2 ring-white"
                            />
                          ) : (
                            <span
                              className="flex h-full w-full items-center justify-center rounded-full text-[0.825rem] font-medium text-white ring-2 ring-white"
                              style={{ backgroundColor: item.cursor.color }}
                            >
                              {item.initial}
                            </span>
                          )}
                          <span
                            className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded px-1 py-0.5 text-[0.6875rem] leading-none text-white opacity-0 transition-opacity group-hover:opacity-100"
                            style={{ backgroundColor: item.cursor.color }}
                          >
                            {item.cursor.name || t('commonDocEditor.collabAnonymous')}
                          </span>
                        </span>
                      </div>
                    </Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <BsDocumentSlashPanel
            modelValue={slash.open}
            items={slash.items}
            activeIndex={slash.activeIndex}
            virtualReference={slash.reference}
            onChange={slash.setOpen}
            onSelect={(item) => slash.apply(item.id)}
            onHighlight={slash.setActiveIndex}
          />

          <BsDocumentInsertPanel
            modelValue={insertOpen}
            items={insertItems}
            virtualReference={insertReference}
            onChange={setInsertOpen}
            onSelect={onInsertSelect}
            onTableSelect={onInsertTable}
          />

          <BsDocumentLinkPopup
            modelValue={link.open}
            reference={link.reference}
            editing={link.editing}
            title={link.title}
            url={link.url}
            linkStyle="link"
            onChange={link.setOpen}
            onTitleChange={link.setTitle}
            onUrlChange={link.setUrl}
            onLinkStyleChange={() => {}}
            onSave={link.save}
            onRemove={link.remove}
          />

          <BsDocumentLinkBubble
            modelValue={link.bubbleOpen}
            reference={link.bubbleReference}
            readonly={isReadonly}
            onChange={link.setBubbleOpen}
            onOpen={link.openBubbleLink}
            onEdit={() => link.openEditor()}
            onCopy={link.copyBubbleLink}
            onRemove={link.remove}
            onHover={link.setLinkBubbleHovered}
          />
        </div>
      </BsDocumentEditorContext.Provider>
    )
  },
)

export default BsDocumentEditor
