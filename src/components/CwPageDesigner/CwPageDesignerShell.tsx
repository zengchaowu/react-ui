import { forwardRef, useEffect, useImperativeHandle, useReducer, useRef, useState } from 'react'
import type { ForwardedRef } from 'react'
import { createPortal } from 'react-dom'
import type {
  ActionSpec,
  ComponentNode,
  HandlerDefinition,
  HandlerRegistry,
  JsonValue,
  LayerNode,
  PageDocument,
  ProjectDocument,
} from '@zengchaowu/page-dsl'
import {
  PAGE_DSL_VERSION,
  PROJECT_DSL_VERSION,
  addEmptyPage,
  cloneProject,
  ensurePageId,
  findPage,
  findPageNode,
  getComponentDefinition,
  validatePageDocument,
} from '@zengchaowu/page-dsl'
import { CwDesignEditorShell } from '../CwDesignEditorShell'
import { CwIcon } from '../CwIcon'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import { CwPageDesigner } from './CwPageDesigner'
import { CwPageComponentPanel } from './CwPageComponentPanel'
import { CwPagePropertyPanel } from './CwPagePropertyPanel'
import { CwPageLayersBridge } from './CwPageLayersBridge'
import { CwPageSettingsPanel } from './CwPageSettingsPanel'
import type { LayerHostAdapters } from './layer-hosts'
import { cloneNode, countNodes, findNodeById, getSlot, locateNode } from './story-helpers/dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import './DesignerShell.css'

export interface SceneAction {
  label: string
  tip?: string
  variant?: 'primary' | 'danger' | 'ghost'
  run: (ctx: DesignerShellContext) => void | Promise<void>
}

export interface DesignerShellContext {
  document: PageDocument
  selectedId: { value: string | null }
  flashToast: (text: string, kind?: 'ok' | 'warn') => void
  appendToRoot: (node: ComponentNode) => void
  insertAtRoot: (index: number, node: ComponentNode) => void
  replaceNode: (id: string, next: ComponentNode) => void
  patchProps: (id: string, patch: Record<string, unknown>) => void
  removeNode: (id: string) => void
  clearRoot: () => void
  reset: () => void
  showJson: () => void
}

/** `defineExpose` 对外方法 */
export interface CwPageDesignerShellHandle {
  getProject: () => ProjectDocument
  applyPageDocument: (page: PageDocument, opts?: { title?: string }) => boolean
  replaceProject: (next: ProjectDocument) => boolean
}

export interface CwPageDesignerShellProps {
  /**
   * 单页模式：传入一个 PageDocument，画布只渲染这一页。
   * 适合纯展示 / 单页 Demo。
   */
  template?: PageDocument
  /**
   * 多页模式：传入 ProjectDocument，画布根据 project.activePageId 渲染对应页面。
   * 会显示页面 tabbar，支持新增/删除/切换页面。
   *
   * 不传 template 和 project 会自动用一个空 PageDocument 兜底。
   */
  project?: ProjectDocument
  /** 场景专属工具栏按钮 */
  sceneActions?: SceneAction[]
  /** 画布宽度 class，默认 full */
  canvasWidthClass?: string
  /**
   * 画布上真实 React 组件的事件 handler 工厂函数。
   * 接收 shell 上下文（含 document / flashToast），返回 { [nodeIdOrType]: { event: fn } }。
   */
  handlers?: (ctx: DesignerShellContext) => Record<string, Record<string, (...args: any[]) => void>>
  /**
   * DSL 里 handler 动作的真实实现表（key === HandlerDefinition.name）。
   * 由宿主注入；画布预览与真实事件都通过它执行。
   */
  handlerRegistry?: HandlerRegistry
  /** 浮层宿主适配器覆盖项（缺省 dialog/sheet 走 showDynamicDialog / showDynamicSheet） */
  layerAdapters?: LayerHostAdapters
  /** 只读：禁用所有编辑操作（页面增删、拖拽、快捷键、右键菜单） */
  readonly?: boolean
  /** 项目内容变化（含页面、节点、属性），宿主用于持久化（Vue `update:project`） */
  onUpdateProject?: (project: ProjectDocument) => void
}

type MenuTarget = { id: string; x: number; y: number }

interface HistoryEntry {
  label: string
  before: string
  after: string
}

const HISTORY_LIMIT = 60

function createEmptyProject(template?: PageDocument, projectName?: string, pageTitle?: string) {
  return {
    version: PROJECT_DSL_VERSION,
    id: 'single-page-project',
    name: projectName ?? '',
    pages: [
      ensurePageId(
        JSON.parse(
          JSON.stringify(
            template ?? {
              version: 'page-dsl-v1' as const,
              id: 'empty',
              title: pageTitle ?? '',
              root: {
                id: 'root',
                type: 'CwFlex',
                props: { direction: 'column', gap: 12, padding: 24 },
                slots: { default: [] },
              },
            },
          ),
        ),
      ),
    ],
    activePageId: '',
  } as ProjectDocument
}

/**
 * CwPageDesignerShell（Vue DesignerShell.vue 的 React 版本）
 *
 * 低代码设计器壳组件。左侧页面列表 + 图层树 + 中间工具栏/画布 + 右侧属性面板，
 * 组件库以浮窗形式从工具栏打开（CwPageComponentPanel）。
 *
 * 职责：
 *   1. DSL 状态管理（project / 当前页 / selectedId / clipboard）
 *   2. 工具栏：场景专属按钮 + 选中节点操作 + 导出 DSL + 重置
 *   3. 画布拖拽（drop-component / move-node）
 *   4. 右键菜单（画布节点 / 组件树节点 / 画布空白）
 *   5. 键盘快捷键（Delete / Ctrl+CXVDA / 方向键 / Tab）
 *   6. handlers 工厂 → 画布上组件真实事件透传
 *   7. toast 反馈
 */
function CwPageDesignerShellInner(
  {
    template,
    project: projectProp,
    sceneActions,
    canvasWidthClass = '',
    handlers: handlersFactory,
    handlerRegistry,
    layerAdapters,
    readonly = false,
    onUpdateProject,
  }: CwPageDesignerShellProps,
  ref: ForwardedRef<CwPageDesignerShellHandle>,
) {
  const t = useCwText()

  const [, bump] = useReducer((tick: number) => tick + 1, 0)

  /** 是多页模式（传了 project）还是单页模式（传 template / 兜底空页） */
  const isMultiPage = !!projectProp

  const projectRef = useRef<ProjectDocument>(
    projectProp
      ? cloneProject(projectProp)
      : createEmptyProject(
          template,
          template?.title ?? t('designer.shell.defaultProject'),
          t('designer.shell.emptyPage'),
        ),
  )
  const project = projectRef.current

  const [selectedId, setSelectedIdState] = useState<string | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  /** 组件库浮窗句柄 */
  const componentLibCloseRef = useRef<(() => void) | null>(null)
  const [componentLibOpen, setComponentLibOpen] = useState(false)
  /** 组件库标题栏 DOM，交给 dialog 当拖拽把手 */
  const componentLibHeaderRef = useRef<HTMLElement | null>(null)

  const [leftPanelSize, setLeftPanelSize] = useState<string | number>('14.5rem')
  const [inspectorPanelSize, setInspectorPanelSize] = useState<string | number>('18rem')
  const [showJsonPanel, setShowJsonPanel] = useState(false)
  /** DSL 导出范围：单页 PageDocument 还是整个 ProjectDocument */
  const [jsonPanelScope, setJsonPanelScope] = useState<'page' | 'project'>('page')
  const [toast, setToast] = useState<{ text: string; kind?: 'ok' | 'warn' } | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [menu, setMenu] = useState<MenuTarget | null>(null)

  const clipboardRef = useRef<ComponentNode | null>(null)

  const undoStackRef = useRef<HistoryEntry[]>([])
  const redoStackRef = useRef<HistoryEntry[]>([])

  const canvasScrollRef = useRef<HTMLDivElement | null>(null)

  function setSelectedId(id: string | null) {
    selectedIdRef.current = id
    setSelectedIdState(id)
  }

  // 确保 activePageId 有效
  if (!project.activePageId || !findPage(project, project.activePageId)) {
    project.activePageId = project.pages[0].id!
  }

  /** 当前正在编辑的页面 */
  const page = findPage(project, project.activePageId) ?? project.pages[0]
  /** 与 Vue 版同名的镜像对象（页面切换后自动跟随 page） */
  const document = page

  /** 任何内容变化（节点、属性、页面）都通知宿主持久化 */
  function notifyChange() {
    onUpdateProject?.(cloneProject(project))
  }

  // ---------------------------------------------------------------------------
  // Toast
  // ---------------------------------------------------------------------------

  function flashToast(text: string, kind: 'ok' | 'warn' = 'ok') {
    setToast({ text, kind })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 1800)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  // ---------------------------------------------------------------------------
  // 撤销 / 重做（显式提交）
  // ---------------------------------------------------------------------------

  /** 序列化整个项目的页面数据；不含 activePageId，避免切换页面产生历史 */
  function serializeHistory(): string {
    return JSON.stringify(projectRef.current.pages)
  }

  function restoreHistory(json: string): void {
    const current = projectRef.current
    const activeId = current.activePageId
    current.pages.splice(0, current.pages.length, ...(JSON.parse(json) as PageDocument[]))
    if (!findPage(current, activeId)) {
      current.activePageId = current.pages[0]?.id ?? ''
    }
    const activePage = findPage(current, current.activePageId)
    if (selectedIdRef.current && !(activePage && findPageNode(activePage, selectedIdRef.current))) {
      setSelectedId(null)
    }
    bump()
  }

  /**
   * 在操作边界包一层：操作前后各序列化一次，真的改了才记一步。
   * 这样一次拖拽 / 一次输入只产生一条历史，不需要深度 watch。
   */
  function commit(label: string, apply: () => void): void {
    const before = serializeHistory()
    apply()
    const after = serializeHistory()
    if (after === before) return
    const undoStack = undoStackRef.current
    undoStack.push({ label, before, after })
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift()
    redoStackRef.current.length = 0
  }

  const canUndo = undoStackRef.current.length > 0
  const canRedo = redoStackRef.current.length > 0
  const undoLabel = undoStackRef.current[undoStackRef.current.length - 1]?.label ?? ''
  const redoLabel = redoStackRef.current[redoStackRef.current.length - 1]?.label ?? ''

  function undo(): void {
    if (readonly) return
    const entry = undoStackRef.current.pop()
    if (!entry) return
    redoStackRef.current.push(entry)
    restoreHistory(entry.before)
    notifyChange()
    flashToast(
      t('designer.shell.toastUndo', {
        label: entry.label || t('designer.shell.fallbackAction'),
      }),
    )
  }

  function redo(): void {
    if (readonly) return
    const entry = redoStackRef.current.pop()
    if (!entry) return
    undoStackRef.current.push(entry)
    restoreHistory(entry.after)
    notifyChange()
    flashToast(
      t('designer.shell.toastRedo', {
        label: entry.label || t('designer.shell.fallbackAction'),
      }),
    )
  }

  /** 所有 commit 之后统一触发重渲染 + 持久化通知 */
  function applyChange(label: string, apply: () => void): void {
    commit(label, apply)
    bump()
    notifyChange()
  }

  // ---------------------------------------------------------------------------
  // 派生
  // ---------------------------------------------------------------------------

  const selectedNode = selectedId ? findPageNode(document, selectedId) : null
  const selectedDefinition = selectedNode
    ? (getComponentDefinition(selectedNode.type) ?? null)
    : null
  const nodeCount = countNodes(document.root)
  const dslJson =
    jsonPanelScope === 'project'
      ? JSON.stringify(project, null, 2)
      : JSON.stringify(document, null, 2)
  const canDeleteSelected =
    !!selectedId && selectedId !== document.root.id && !!findNodeById(document.root, selectedId)
  /** 选中节点是否在页面 root 子树内：层节点不支持复制/移动类画布操作 */
  const selectedInRootTree = !!selectedId && !!findNodeById(document.root, selectedId)

  // ---------------------------------------------------------------------------
  // Shell 上下文（传给 SceneAction.run 和 handlers 工厂）
  // ---------------------------------------------------------------------------

  const ctx: DesignerShellContext = {
    document,
    selectedId: {
      get value() {
        return selectedIdRef.current
      },
      set value(next: string | null) {
        setSelectedId(next)
      },
    },
    flashToast,
    appendToRoot(node) {
      if (readonly) return
      applyChange(t('designer.shell.commitAddComponent'), () => {
        getSlot(document.root, 'default').push(node)
      })
      flashToast(t('designer.shell.toastAdded', { type: node.type }))
    },
    insertAtRoot(index, node) {
      if (readonly) return
      applyChange(t('designer.shell.commitInsertComponent'), () => {
        const list = getSlot(document.root, 'default')
        list.splice(Math.min(index, list.length), 0, node)
      })
    },
    replaceNode(id, next) {
      if (readonly) return
      const found = locateNode(document.root, id)
      if (!found) return
      applyChange(t('designer.shell.commitReplaceComponent'), () => {
        found.list.splice(found.index, 1, next)
      })
      if (selectedIdRef.current === id) setSelectedId(next.id)
    },
    patchProps(id, patch) {
      if (readonly) return
      const node = findNodeById(document.root, id)
      if (!node) return
      applyChange(t('designer.shell.commitUpdateProps'), () => {
        node.props = { ...(node.props ?? {}), ...patch }
      })
    },
    removeNode(id) {
      if (readonly) return
      if (id === document.root.id) return
      const found = locateNode(document.root, id)
      if (!found) return
      applyChange(t('designer.shell.commitDeleteComponent'), () => {
        found.list.splice(found.index, 1)
      })
      if (selectedIdRef.current === id) setSelectedId(null)
      flashToast(t('designer.shell.toastDeletedComponent'))
    },
    clearRoot() {
      if (readonly) return
      applyChange(t('designer.shell.commitClearCanvas'), () => {
        const list = getSlot(document.root, 'default')
        list.splice(0, list.length)
      })
      setSelectedId(null)
      flashToast(t('designer.shell.toastCanvasCleared'))
    },
    reset() {
      if (readonly) return
      applyChange(t('designer.shell.commitResetPage'), () => {
        const nextRoot: ComponentNode = {
          id: 'root-' + Math.random().toString(36).slice(2, 8),
          type: 'CwFlex',
          props: { direction: 'column', gap: 12, padding: 24 },
          slots: { default: [] },
        }
        // document.root 平时与 project.pages[activePageId].root 共享引用，重新赋值时要同步写回页面
        document.root = nextRoot
        const target = findPage(project, project.activePageId)
        if (target) target.root = nextRoot
      })
      setSelectedId(null)
      flashToast(t('designer.shell.toastReset'))
    },
    showJson() {
      setShowJsonPanel(true)
    },
  }

  /** handlers 工厂 → 画布上的事件透传 */
  const handlers = handlersFactory ? handlersFactory(ctx) : {}

  // ---------------------------------------------------------------------------
  // 页面操作
  // ---------------------------------------------------------------------------

  function switchToPage(pageId: string) {
    if (pageId === projectRef.current.activePageId) return
    setSelectedId(null)
    clipboardRef.current = null
    projectRef.current.activePageId = pageId
    bump()
    notifyChange()
  }

  function addPage() {
    if (readonly) return
    const title = t('designer.shell.newPage', { index: projectRef.current.pages.length + 1 })
    commit(t('designer.shell.commitAddPage'), () => {
      const created = addEmptyPage(projectRef.current, title)
      projectRef.current.activePageId = created.id!
    })
    setSelectedId(null)
    clipboardRef.current = null
    bump()
    notifyChange()
    flashToast(t('designer.shell.pageAdded', { title }))
  }

  function deletePage(pageId: string) {
    if (readonly) return
    const current = projectRef.current
    if (current.pages.length <= 1) {
      flashToast(t('designer.shell.keepOnePage'), 'warn')
      return
    }
    const idx = current.pages.findIndex((p) => p.id === pageId)
    if (idx < 0) return
    const title = current.pages[idx].title ?? t('designer.shell.page')
    commit(t('designer.shell.commitDeletePage'), () => {
      current.pages.splice(idx, 1)
      if (current.activePageId === pageId) {
        // 切到相邻页面
        const nextIdx = Math.min(idx, current.pages.length - 1)
        current.activePageId = current.pages[nextIdx].id!
        setSelectedId(null)
        clipboardRef.current = null
      }
    })
    bump()
    notifyChange()
    flashToast(t('designer.shell.pageDeleted', { title }))
  }

  function renamePage(pageId: string, newTitle: string) {
    if (readonly) return
    const target = findPage(projectRef.current, pageId)
    if (!target) return
    applyChange(t('designer.shell.commitRenamePage'), () => {
      target.title = newTitle.trim() || t('designer.shell.untitledPage')
    })
  }

  function renamePageInteractive(pageId: string) {
    const target = findPage(projectRef.current, pageId)
    if (!target) return
    const nextTitle = window.prompt(t('designer.shell.renamePage'), target.title ?? '')
    if (nextTitle) renamePage(pageId, nextTitle)
  }

  // ---------------------------------------------------------------------------
  // 组件库浮窗（hud 无遮罩 + 可拖动）
  // ---------------------------------------------------------------------------

  function closeComponentLib(): void {
    componentLibCloseRef.current?.()
    componentLibCloseRef.current = null
    componentLibHeaderRef.current = null
    setComponentLibOpen(false)
  }

  function openComponentLib(): void {
    if (componentLibCloseRef.current) return
    const { close } = showDynamicDialog({
      component: (
        <CwPageComponentPanel
          dragHandleRef={componentLibHeaderRef}
          onClose={() => closeComponentLib()}
        />
      ),
      config: {
        variant: 'hud',
        hudMask: false,
        draggable: true,
        dragHandleRef: componentLibHeaderRef,
        bodyPadding: false,
        bodyScroll: false,
        content: { class: 'max-w-none' },
        dismissStack: false,
      },
    })
    componentLibCloseRef.current = close
    setComponentLibOpen(true)
  }

  function toggleComponentLib(): void {
    if (componentLibOpen) closeComponentLib()
    else openComponentLib()
  }

  // ---------------------------------------------------------------------------
  // 右键菜单
  // ---------------------------------------------------------------------------

  function closeMenu() {
    setMenu(null)
  }

  function openMenuAt(id: string, event: { clientX: number; clientY: number }) {
    if (readonly) return
    if (id !== selectedIdRef.current) setSelectedId(id)
    const x = Math.min(event.clientX, window.innerWidth - 200)
    const y = Math.min(event.clientY, window.innerHeight - 280)
    setMenu({ id, x, y })
  }

  function openRootMenu(event: { clientX: number; clientY: number }) {
    if (readonly) return
    setSelectedId(document.root.id)
    openMenuAt(document.root.id, event)
  }

  // ---------------------------------------------------------------------------
  // 图层定位 / 桥接
  // ---------------------------------------------------------------------------

  /** 左侧图层选中后，把画布里对应节点滚动到视口正中 */
  function centerNodeInCanvas(id: string | null): void {
    requestAnimationFrame(() => {
      const scrollEl = canvasScrollRef.current
      if (!scrollEl || !id) return
      const target = Array.from(
        scrollEl.querySelectorAll<HTMLElement>('[data-page-node-id]'),
      ).find((el) => el.dataset.pageNodeId === id)
      if (!target) return
      const scrollRect = scrollEl.getBoundingClientRect()
      const rect = target.getBoundingClientRect()
      scrollEl.scrollTo({
        left:
          scrollEl.scrollLeft + rect.left - scrollRect.left - (scrollRect.width - rect.width) / 2,
        top:
          scrollEl.scrollTop + rect.top - scrollRect.top - (scrollRect.height - rect.height) / 2,
        behavior: 'smooth',
      })
    })
  }

  function selectFromLayers(id: string | null | undefined): void {
    setSelectedId(id || null)
    if (id) centerNodeInCanvas(id)
  }

  // ---------------------------------------------------------------------------
  // 画布事件
  // ---------------------------------------------------------------------------

  function handleDrop(payload: {
    node: ComponentNode
    parentId: string
    slotName: string
    index: number
  }) {
    if (readonly) return
    const parent = findNodeById(document.root, payload.parentId)
    if (!parent) return
    applyChange(t('designer.shell.commitDropComponent'), () => {
      const list = getSlot(parent, payload.slotName)
      list.splice(Math.min(payload.index, list.length), 0, payload.node)
    })
    setSelectedId(payload.node.id)
    flashToast(t('designer.shell.toastDropped', { type: payload.node.type }))
  }

  function handleMove(payload: {
    nodeId: string
    parentId: string
    slotName: string
    index: number
  }) {
    if (readonly) return
    const parent = findNodeById(document.root, payload.parentId)
    if (!parent) return
    const from = locateNode(document.root, payload.nodeId)
    if (!from) return
    applyChange(t('designer.shell.commitMoveComponent'), () => {
      const [node] = from.list.splice(from.index, 1)
      const list = getSlot(parent, payload.slotName)
      const insertIdx =
        from.list === list && from.index < payload.index ? payload.index - 1 : payload.index
      list.splice(Math.min(insertIdx, list.length), 0, node)
    })
    flashToast(t('designer.shell.toastMoved'))
  }

  /** 图层树拖拽：把 before/after/inside 换算成 handleMove 的 parent/slot/index */
  function handleTreeReorder(
    nodeId: string,
    targetId: string,
    position: 'before' | 'after' | 'inside',
  ): void {
    if (!nodeId || !targetId || nodeId === targetId) return
    // 根节点不可移动
    if (nodeId === document.root.id) return
    // 不能把节点拖进自己的子树
    const moving = findNodeById(document.root, nodeId)
    if (moving && findNodeById(moving, targetId)) return

    if (position === 'inside') {
      const targetNode = findNodeById(document.root, targetId)
      if (!targetNode) return
      handleMove({
        nodeId,
        parentId: targetId,
        slotName: 'default',
        index: getSlot(targetNode, 'default').length,
      })
      return
    }

    const target = locateNode(document.root, targetId)
    if (!target) return
    const slotName =
      Object.entries(target.parent.slots ?? {}).find(([, list]) => list === target.list)?.[0] ??
      'default'
    handleMove({
      nodeId,
      parentId: target.parent.id,
      slotName,
      index: position === 'before' ? target.index : target.index + 1,
    })
  }

  function updateProp(key: string, value: unknown) {
    if (readonly) return
    if (!selectedNode) return
    const node = selectedNode
    applyChange(t('designer.shell.commitUpdateProps'), () => {
      node.props = { ...(node.props ?? {}), [key]: value }
    })
  }

  /** 属性面板「事件」区：写回节点的事件绑定；actions 为 null 表示解绑 */
  function updateEvent(eventName: string, actions: ActionSpec[] | null) {
    if (readonly) return
    const node = selectedNode
    if (!node) return
    applyChange(t('designer.shell.commitUpdateEvent'), () => {
      const events = { ...(node.events ?? {}) }
      if (actions && actions.length) events[eventName] = actions
      else delete events[eventName]
      node.events = Object.keys(events).length ? events : undefined
    })
  }

  // ---- 页面级配置（左栏 CwPageSettingsPanel）----

  /** 当前页面的 page 对象；document 是它的镜像，写入要两边同步 */
  function activePage(): PageDocument | null {
    return findPage(projectRef.current, projectRef.current.activePageId)
  }

  function updatePageState(next: Record<string, JsonValue>) {
    if (readonly) return
    const target = activePage()
    if (!target) return
    applyChange(t('designer.shell.commitPageState'), () => {
      target.state = next
      document.state = next
    })
  }

  function updatePageHandlers(next: HandlerDefinition[]) {
    if (readonly) return
    const target = activePage()
    if (!target) return
    applyChange(t('designer.shell.commitPageHandlers'), () => {
      target.handlers = next
      document.handlers = next
    })
  }

  function updatePageLayers(next: LayerNode[]) {
    if (readonly) return
    const target = activePage()
    if (!target) return
    applyChange(t('designer.shell.commitPageLayers'), () => {
      target.layers = next
      document.layers = next
    })
    // 选中的层/节点可能已被删除
    if (selectedIdRef.current && !findPageNode(document, selectedIdRef.current)) {
      setSelectedId(null)
    }
  }

  // ---------------------------------------------------------------------------
  // 宿主集成：AI 助手应用生成结果
  // ---------------------------------------------------------------------------

  function applyPageDocument(next: PageDocument, opts?: { title?: string }): boolean {
    if (readonly) return false
    if (validatePageDocument(next, { getDefinition: getComponentDefinition }).length > 0) {
      return false
    }
    const target = findPage(projectRef.current, projectRef.current.activePageId)
    if (!target) return false
    commit(t('designer.shell.commitAiPage'), () => {
      target.version = PAGE_DSL_VERSION
      target.title = opts?.title ?? next.title ?? target.title
      target.root = JSON.parse(JSON.stringify(next.root))
      target.state = next.state ? JSON.parse(JSON.stringify(next.state)) : undefined
      target.stateSchema = next.stateSchema
        ? JSON.parse(JSON.stringify(next.stateSchema))
        : undefined
      target.handlers = next.handlers ? JSON.parse(JSON.stringify(next.handlers)) : undefined
      target.layers = next.layers ? JSON.parse(JSON.stringify(next.layers)) : undefined
    })
    setSelectedId(null)
    bump()
    notifyChange()
    flashToast(t('designer.shell.toastAppliedPage'))
    return true
  }

  function replaceProject(next: ProjectDocument): boolean {
    if (readonly) return false
    if (!next || next.version !== PROJECT_DSL_VERSION) return false
    if (!Array.isArray(next.pages) || next.pages.length === 0) return false
    if (next.pages.some((p) => validatePageDocument(p).length > 0)) return false
    commit(t('designer.shell.commitAiProject'), () => {
      const current = projectRef.current
      if (next.id) current.id = next.id
      if (next.name) current.name = next.name
      const cloned = (JSON.parse(JSON.stringify(next.pages)) as PageDocument[]).map((p) =>
        ensurePageId(p),
      )
      current.pages.splice(0, current.pages.length, ...cloned)
      current.activePageId = findPage(current, next.activePageId)
        ? next.activePageId
        : cloned[0].id!
    })
    setSelectedId(null)
    clipboardRef.current = null
    bump()
    notifyChange()
    flashToast(t('designer.shell.toastAppliedProject'))
    return true
  }

  function getProject(): ProjectDocument {
    return cloneProject(projectRef.current)
  }

  useImperativeHandle(ref, () => ({ getProject, applyPageDocument, replaceProject }))

  // ---------------------------------------------------------------------------
  // 节点操作
  // ---------------------------------------------------------------------------

  function deleteSelected() {
    if (readonly) return
    if (!canDeleteSelected || !selectedIdRef.current) return
    const type = selectedNode?.type
    ctx.removeNode(selectedIdRef.current)
    flashToast(t('designer.shell.toastDeleted', { type: type ?? '' }))
  }

  function copySelected() {
    if (!selectedNode) return
    clipboardRef.current = cloneNode(selectedNode)
    flashToast(t('designer.shell.toastCopied', { type: selectedNode.type }))
  }

  function pasteAfterSelected() {
    if (readonly) return
    if (!selectedIdRef.current || !clipboardRef.current) return
    const found = locateNode(document.root, selectedIdRef.current)
    if (!found) return
    const node = cloneNode(clipboardRef.current)
    applyChange(t('designer.shell.commitPasteComponent'), () => {
      found.list.splice(found.index + 1, 0, node)
    })
    setSelectedId(node.id)
    flashToast(t('designer.shell.toastPasted', { type: node.type }))
  }

  function cutSelected() {
    if (readonly) return
    if (!selectedNode || !canDeleteSelected) return
    clipboardRef.current = cloneNode(selectedNode)
    const type = selectedNode.type
    deleteSelected()
    flashToast(t('designer.shell.toastCut', { type }))
  }

  function duplicateSelected() {
    if (readonly) return
    if (!selectedNode || !selectedIdRef.current) return
    const found = locateNode(document.root, selectedIdRef.current)
    if (!found) return
    const node = cloneNode(selectedNode)
    applyChange(t('designer.shell.commitDuplicateNode'), () => {
      found.list.splice(found.index + 1, 0, node)
    })
    setSelectedId(node.id)
    flashToast(t('designer.shell.toastDuplicated', { type: node.type }))
  }

  // ---------------------------------------------------------------------------
  // 键盘导航
  // ---------------------------------------------------------------------------

  function findParentOf(nodeId: string): ComponentNode | null {
    if (nodeId === document.root.id) return null
    const found = locateNode(document.root, nodeId)
    return found ? findNodeById(document.root, found.parent.id) : null
  }

  function getSiblingInfo(nodeId: string) {
    if (nodeId === document.root.id) return null
    return locateNode(document.root, nodeId)
  }

  function goPrevSibling() {
    if (!selectedIdRef.current) {
      setSelectedId(document.root.id)
      return
    }
    const cur = getSiblingInfo(selectedIdRef.current)
    if (!cur) return
    if (cur.index === 0) {
      const parent = findParentOf(selectedIdRef.current)
      if (parent) setSelectedId(parent.id)
      return
    }
    setSelectedId(cur.list[cur.index - 1].id)
  }

  function goNextSibling() {
    if (!selectedIdRef.current) {
      setSelectedId(document.root.id)
      return
    }
    const cur = getSiblingInfo(selectedIdRef.current)
    if (!cur) return
    // 有子节点先进第一个
    const node = cur.list[cur.index]
    const kids = node.slots?.default ?? []
    if (kids.length > 0) {
      setSelectedId(kids[0].id)
      return
    }
    if (cur.index < cur.list.length - 1) {
      setSelectedId(cur.list[cur.index + 1].id)
      return
    }
    // 最后一个 → 向上找父级的下一个兄弟
    let walk: ComponentNode | null = node
    while (walk) {
      const parent = findParentOf(walk.id)
      if (!parent) break
      const parentSibs = getSiblingInfo(parent.id)
      if (parentSibs && parentSibs.index < parentSibs.list.length - 1) {
        setSelectedId(parentSibs.list[parentSibs.index + 1].id)
        return
      }
      walk = parent
    }
  }

  function goFirstChild() {
    if (!selectedIdRef.current) return
    const cur = findNodeById(document.root, selectedIdRef.current)
    const kids = cur?.slots?.default ?? []
    if (kids.length > 0) setSelectedId(kids[0].id)
  }

  function goParent() {
    if (!selectedIdRef.current || selectedIdRef.current === document.root.id) return
    const parent = findParentOf(selectedIdRef.current)
    if (parent) setSelectedId(parent.id)
  }

  // ---------------------------------------------------------------------------
  // 键盘 / 全局事件
  // ---------------------------------------------------------------------------

  function onKeyDown(e: KeyboardEvent) {
    if (readonly) return
    const target = e.target as HTMLElement | null
    const tag = target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (target?.isContentEditable) return

    if (menu) {
      if (e.key === 'Escape') {
        closeMenu()
        e.preventDefault()
      }
      return
    }

    const mod = e.metaKey || e.ctrlKey

    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (canDeleteSelected) {
        e.preventDefault()
        deleteSelected()
      } else if (selectedIdRef.current === document.root.id) {
        e.preventDefault()
        flashToast(t('designer.shell.toastRootUndeletable'), 'warn')
      }
    } else if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault()
      redo()
    } else if (mod && e.key.toLowerCase() === 'c') {
      if (selectedNode) {
        e.preventDefault()
        copySelected()
      }
    } else if (mod && e.key.toLowerCase() === 'd') {
      if (selectedNode) {
        e.preventDefault()
        duplicateSelected()
      }
    } else if (mod && e.key.toLowerCase() === 'v') {
      if (clipboardRef.current && selectedNode) {
        e.preventDefault()
        pasteAfterSelected()
      }
    } else if (mod && e.key.toLowerCase() === 'x') {
      if (canDeleteSelected) {
        e.preventDefault()
        cutSelected()
      }
    } else if (mod && e.key.toLowerCase() === 'a') {
      e.preventDefault()
      setSelectedId(document.root.id)
    } else if (e.key === 'Escape') {
      // 先关组件库浮窗，再清选中
      if (componentLibOpen) closeComponentLib()
      else setSelectedId(null)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      goPrevSibling()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      goNextSibling()
    } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault()
      goFirstChild()
    } else if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault()
      goParent()
    }
  }

  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => onKeyDownRef.current(event)
    const handleDocClick = (event: MouseEvent) => {
      const el = event.target as HTMLElement | null
      if (!el?.closest('.cw-page-context-menu')) setMenu(null)
    }
    const handleDocContext = (event: Event) => {
      const el = event.target as HTMLElement | null
      if (!el?.closest('.cw-designer-root') && !el?.closest('.cw-page-context-menu')) return
      if (!el?.closest('.cw-page-context-menu')) event.preventDefault()
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mousedown', handleDocClick)
    window.addEventListener('contextmenu', handleDocContext)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mousedown', handleDocClick)
      window.removeEventListener('contextmenu', handleDocContext)
    }
  }, [])

  // 卸载时关闭组件库浮窗
  useEffect(() => {
    return () => {
      componentLibCloseRef.current?.()
      componentLibCloseRef.current = null
    }
  }, [])

  // ---------------------------------------------------------------------------
  // 渲染
  // ---------------------------------------------------------------------------

  const leftPanel = (
    <>
      {/* 页面 */}
      <section className="cw-block cw-block--pages">
        <header className="cw-block__head">
          <span className="cw-block__title">{t('designer.shell.page')}</span>
          {isMultiPage ? (
            <span className="cw-block__meta" title={project.name}>
              {project.name}
            </span>
          ) : null}
          <div className="cw-block__actions">
            {!readonly ? (
              <button
                className="cw-icon-btn"
                title={t('designer.shell.addPage')}
                onClick={addPage}
              >
                ＋
              </button>
            ) : null}
            {isMultiPage ? (
              <button
                className="cw-icon-btn"
                title={t('designer.shell.exportProjectDsl')}
                onClick={() => {
                  setJsonPanelScope('project')
                  setShowJsonPanel(true)
                }}
              >
                ⤓
              </button>
            ) : null}
          </div>
        </header>
        <div className="cw-block__body cw-page-list">
          {project.pages.map((item) => (
            <div
              key={item.id}
              className={[
                'cw-page-item',
                item.id === project.activePageId ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={t('designer.shell.renameHint', { title: item.title ?? '' })}
              onClick={() => switchToPage(item.id!)}
              onDoubleClick={() => renamePageInteractive(item.id!)}
            >
              <span className="cw-page-item__icon">📄</span>
              <span className="cw-page-item__name">
                {item.title ?? t('designer.shell.untitledPage')}
              </span>
              {project.pages.length > 1 && !readonly ? (
                <button
                  className="cw-page-item__remove"
                  title={t('designer.shell.deletePage')}
                  onClick={(event) => {
                    event.stopPropagation()
                    deletePage(item.id!)
                  }}
                >
                  ×
                </button>
              ) : null}
            </div>
          ))}
          {!readonly ? (
            <button className="cw-page-add" onClick={addPage}>
              {t('designer.shell.newPageButton')}
            </button>
          ) : null}
        </div>
      </section>

      {/* 页面级 DSL 配置：state / handlers / layers */}
      <CwPageSettingsPanel
        state={document.state}
        handlers={document.handlers}
        layers={document.layers}
        readonly={readonly}
        onUpdateState={updatePageState}
        onUpdateHandlers={updatePageHandlers}
        onUpdateLayers={updatePageLayers}
        onSelect={(id) => selectFromLayers(id)}
      />

      {/* 图层：复用通用图层面板 */}
      <CwPageLayersBridge
        className="cw-layers"
        root={document.root}
        layers={document.layers}
        selectedId={selectedId}
        onSelect={(id) => selectFromLayers(id)}
        onContextMenu={(id, event) => openMenuAt(id, event)}
        onReorder={handleTreeReorder}
      />
    </>
  )

  const stage = (
    <div className="cw-stage">
      {/* 顶部工具栏 */}
      <div className="cw-toolbar">
        {/* 场景专属按钮 */}
        {sceneActions?.length ? (
          <>
            {sceneActions.map((action, index) => (
              <button
                key={index}
                onClick={() => {
                  void action.run(ctx)
                }}
                title={action.tip || ''}
                className={[
                  'cw-tool-btn',
                  action.variant === 'primary' ? 'is-primary' : '',
                  action.variant === 'danger' ? 'is-danger' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {action.label}
              </button>
            ))}
            <span className="cw-tool-divider" />
          </>
        ) : null}

        {/* 选中节点操作 */}
        {selectedNode && !readonly ? (
          <>
            <span className="cw-selected-chip">{selectedNode.type}</span>
            <button
              className="cw-tool-btn"
              onClick={copySelected}
              title={t('designer.shell.copyTitle')}
            >
              {t('designer.shell.copy')}
            </button>
            <button
              className="cw-tool-btn"
              onClick={cutSelected}
              disabled={!canDeleteSelected}
              title={t('designer.shell.cutTitle')}
            >
              {t('designer.shell.cut')}
            </button>
            <button
              className="cw-tool-btn"
              onClick={pasteAfterSelected}
              disabled={!clipboardRef.current || !selectedInRootTree}
              title={t('designer.shell.pasteTitle')}
            >
              {t('designer.shell.paste')}
            </button>
            <button
              className="cw-tool-btn"
              onClick={duplicateSelected}
              disabled={!selectedInRootTree}
              title={t('designer.shell.duplicateTitle')}
            >
              {t('designer.shell.duplicate')}
            </button>
            <button
              className="cw-tool-btn is-danger"
              onClick={deleteSelected}
              disabled={!canDeleteSelected}
              title={t('designer.shell.deleteTitle')}
            >
              {t('designer.shell.delete')}
            </button>
            <span className="cw-tool-divider" />
          </>
        ) : null}

        {/* 统计 / 通用 */}
        <span className="cw-toolbar__meta">
          {t('designer.shell.nodeCount', { count: nodeCount })}
          {selectedNode ? ` · ${t('designer.shell.selected', { type: selectedNode.type })}` : null}
        </span>
        <div className="cw-toolbar__right">
          <button
            className="cw-tool-btn is-icon"
            disabled={!canUndo}
            title={
              canUndo
                ? t('designer.shell.undoWithLabel', { label: undoLabel })
                : t('designer.shell.undoPlain')
            }
            aria-label={t('designer.shell.undo')}
            onClick={undo}
          >
            <CwIcon name="common--action--revert-line" prefix="icon" size={1.125} />
          </button>
          <button
            className="cw-tool-btn is-icon"
            disabled={!canRedo}
            title={
              canRedo
                ? t('designer.shell.redoWithLabel', { label: redoLabel })
                : t('designer.shell.redoPlain')
            }
            aria-label={t('designer.shell.redo')}
            onClick={redo}
          >
            <CwIcon
              name="common--action--revert-line"
              prefix="icon"
              size={1.125}
              style={{ transform: 'scaleX(-1)' }}
            />
          </button>
          <span className="cw-tool-divider" />
          {!readonly ? (
            <button
              className={['cw-tool-btn is-primary', componentLibOpen ? 'is-active' : '']
                .filter(Boolean)
                .join(' ')}
              title={t('designer.shell.openComponentLibrary')}
              onClick={toggleComponentLib}
            >
              {t('designer.shell.componentLibrary')}
            </button>
          ) : null}
          <button
            className="cw-tool-btn"
            onClick={() => {
              setJsonPanelScope('page')
              setShowJsonPanel(true)
            }}
          >
            {t('designer.shell.exportDsl')}
          </button>
          {!readonly ? (
            <button className="cw-tool-btn" onClick={() => ctx.reset()} title={t('designer.shell.resetTitle')}>
              {t('designer.shell.reset')}
            </button>
          ) : null}
        </div>
      </div>

      {/* 画布区 */}
      <div
        ref={canvasScrollRef}
        className={['cw-canvas-scroll', canvasWidthClass].filter(Boolean).join(' ')}
        onContextMenu={(event) => {
          if (event.target !== event.currentTarget) return
          event.preventDefault()
          openRootMenu(event)
        }}
      >
        <CwPageDesigner
          document={document}
          selectedId={selectedId}
          handlers={handlers}
          handlerRegistry={handlerRegistry}
          layerAdapters={layerAdapters}
          onSelect={(id) => setSelectedId(id)}
          onDropComponent={handleDrop}
          onMoveNode={handleMove}
          onNodeContextMenu={(id, event) => openMenuAt(id, event)}
        />
      </div>

      {/* 底部提示 */}
      <div className="cw-canvas-hint">{t('designer.shell.canvasHint')}</div>
    </div>
  )

  const inspector = (
    <div className="cw-right-body">
      <CwPagePropertyPanel
        node={selectedNode}
        definition={selectedDefinition}
        state={document.state}
        handlers={document.handlers}
        onUpdateProp={updateProp}
        onUpdateEvent={updateEvent}
      />
    </div>
  )

  return (
    <div className="cw-designer-root">
      <CwDesignEditorShell
        showToolRail={false}
        leftPanelSize={leftPanelSize}
        inspectorPanelSize={inspectorPanelSize}
        leftPanelMinSize="13rem"
        inspectorPanelMinSize="16rem"
        leftPanelSlot={leftPanel}
        inspectorSlot={inspector}
        onLeftPanelSizeChange={setLeftPanelSize}
        onInspectorPanelSizeChange={setInspectorPanelSize}
      >
        {stage}
      </CwDesignEditorShell>

      {/* Toast */}
      {toast ? (
        <div
          className={[
            'fixed left-1/2 top-16 -translate-x-1/2 z-[var(--z-index-toast)] px-3 py-1.5 rounded-md text-sm text-[var(--text-color-anti)] shadow-lg transition-all pointer-events-none',
            toast.kind === 'warn' ? 'bg-[var(--error-color-6)]' : 'bg-[var(--brand-color-6)]',
          ].join(' ')}
        >
          {toast.text}
        </div>
      ) : null}

      {/* DSL JSON 导出弹窗 */}
      {showJsonPanel ? (
        <div
          className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-black/40"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowJsonPanel(false)
          }}
        >
          <div className="w-[640px] max-h-[80vh] flex flex-col rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] text-sm font-medium text-[var(--text-color-primary)]">
              {jsonPanelScope === 'project' ? (
                <span>
                  {t('designer.shell.projectDslTitle', {
                    name: project.name,
                    pages: project.pages.length,
                  })}
                </span>
              ) : (
                <span>{t('designer.shell.pageDslTitle', { title: document.title ?? '' })}</span>
              )}
              <button
                onClick={() => setShowJsonPanel(false)}
                className="h-6 w-6 rounded hover:bg-[var(--bg-color-component-hover)] text-[var(--text-color-secondary)]"
              >
                ×
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-[0.6875rem] leading-relaxed font-mono text-[var(--text-color-secondary)] bg-[var(--bg-color-page)]">
              {dslJson}
            </pre>
          </div>
        </div>
      ) : null}

      {/* 右键菜单（Portal 到 body，避免被 overflow:hidden 裁剪） */}
      {menu && selectedNode && !readonly
        ? createPortal(
            <div
              className="cw-page-context-menu fixed z-[var(--z-index-toast)] w-[190px] py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-xl text-sm"
              style={{ left: `${menu.x}px`, top: `${menu.y}px` }}
              onContextMenu={(event) => event.preventDefault()}
            >
              {/* 头部 */}
              <div className="px-3 py-1.5 border-b border-[var(--border-color)] text-[0.6875rem] text-[var(--text-color-placeholder)] select-none">
                <span className="font-medium text-[var(--text-color-primary)]">
                  {selectedNode.type}
                </span>
                <span className="ml-1 opacity-60">{selectedNode.id?.slice(-6)}</span>
              </div>

              {/* 基础操作 */}
              <button
                className="cw-ctx-item"
                disabled={!clipboardRef.current || !selectedInRootTree}
                onClick={() => {
                  pasteAfterSelected()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuPaste')}</span>
                <span className="cw-ctx-shortcut">Ctrl+V</span>
              </button>
              <button
                className="cw-ctx-item"
                onClick={() => {
                  copySelected()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuCopy')}</span>
                <span className="cw-ctx-shortcut">Ctrl+C</span>
              </button>
              <button
                className="cw-ctx-item"
                disabled={!selectedInRootTree}
                onClick={() => {
                  duplicateSelected()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuDuplicate')}</span>
                <span className="cw-ctx-shortcut">Ctrl+D</span>
              </button>
              <button
                className="cw-ctx-item"
                disabled={!canDeleteSelected}
                onClick={() => {
                  cutSelected()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuCut')}</span>
                <span className="cw-ctx-shortcut">Ctrl+X</span>
              </button>

              <div className="my-1 h-px bg-[var(--border-color)]" />

              <button
                className="cw-ctx-item"
                onClick={() => {
                  setSelectedId(document.root.id)
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuSelectRoot')}</span>
                <span className="cw-ctx-shortcut">Ctrl+A</span>
              </button>

              <div className="my-1 h-px bg-[var(--border-color)]" />

              <button
                className="cw-ctx-item is-danger"
                disabled={!canDeleteSelected}
                onClick={() => {
                  deleteSelected()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuDelete')}</span>
                <span className="cw-ctx-shortcut">Delete</span>
              </button>

              <div className="my-1 h-px bg-[var(--border-color)]" />

              <button
                className="cw-ctx-item"
                onClick={() => {
                  ctx.clearRoot()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuClear')}</span>
              </button>
              <button
                className="cw-ctx-item"
                onClick={() => {
                  ctx.reset()
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuReset')}</span>
              </button>
              <button
                className="cw-ctx-item"
                onClick={() => {
                  setJsonPanelScope('page')
                  setShowJsonPanel(true)
                  closeMenu()
                }}
              >
                <span>{t('designer.shell.menuExport')}</span>
              </button>
            </div>,
            window.document.body,
          )
        : null}
    </div>
  )
}

export const CwPageDesignerShell = forwardRef<
  CwPageDesignerShellHandle,
  CwPageDesignerShellProps
>(CwPageDesignerShellInner)

export default CwPageDesignerShell