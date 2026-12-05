import { forwardRef, useEffect, useImperativeHandle, useReducer, useRef, useState } from 'react'
import type { ForwardedRef } from 'react'
import type {
  ActionSpec,
  ComponentNode,
  HandlerRegistry,
  PageDocument,
  ProjectDocument,
} from '@zengchaowu/page-dsl'
import { cloneProject, findPage, findPageNode, getComponentDefinition } from '@zengchaowu/page-dsl'
import { CwDesignEditorShell } from '../CwDesignEditorShell'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import { CwPageDesigner } from './CwPageDesigner'
import { CwPageComponentPanel } from './CwPageComponentPanel'
import { CwPagePropertyPanel } from './CwPagePropertyPanel'
import { CwPageLayersBridge } from './CwPageLayersBridge'
import { CwPageSettingsPanel } from './CwPageSettingsPanel'
import type { LayerHostAdapters } from './layer-hosts'
import { countNodes, findNodeById, getSlot, locateNode } from './story-helpers/dsl'
import { createEmptyProject } from './createEmptyProject'
import { useDesignerHistory } from './useDesignerHistory'
import { useDesignerNodeOperations } from './useDesignerNodeOperations'
import { useDesignerKeyboardNav } from './useDesignerKeyboardNav'
import { useDesignerPageActions } from './useDesignerPageActions'
import { useDesignerDocumentCommands } from './useDesignerDocumentCommands'
import { useDesignerDnd } from './useDesignerDnd'
import { DesignerShellPageList } from './DesignerShellPageList'
import { DesignerShellToolbar } from './DesignerShellToolbar'
import { DesignerShellContextMenu } from './DesignerShellContextMenu'
import { DesignerShellJsonDialog, DesignerShellToast } from './DesignerShellOverlays'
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
 *
 * 具体能力已按领域拆到同目录 hook 与可视区块：
 * useDesignerHistory / useDesignerNodeOperations / useDesignerKeyboardNav /
 * useDesignerPageActions / useDesignerDocumentCommands / useDesignerDnd，
 * 以及 DesignerShellPageList / DesignerShellToolbar / DesignerShellContextMenu /
 * DesignerShellOverlays。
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
      : createEmptyProject({
          template,
          projectName: template?.title ?? t('designer.shell.defaultProject'),
          pageTitle: t('designer.shell.emptyPage'),
        }),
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
  // 领域能力（撤销 / 节点 / 导航 / 页面 / 宿主集成 / 拖拽）
  // ---------------------------------------------------------------------------

  const history = useDesignerHistory({
    readonly,
    getPages: () => projectRef.current.pages,
    restorePages(next) {
      const current = projectRef.current
      const activeId = current.activePageId
      current.pages.splice(0, current.pages.length, ...next)
      if (!findPage(current, activeId)) {
        current.activePageId = current.pages[0]?.id ?? ''
      }
      const activePage = findPage(current, current.activePageId)
      if (
        selectedIdRef.current &&
        !(activePage && findPageNode(activePage, selectedIdRef.current))
      ) {
        setSelectedId(null)
      }
    },
    onChange() {
      bump()
      notifyChange()
    },
  })

  const { applyChange, commit } = history

  const nodeOps = useDesignerNodeOperations({
    readonly,
    getRoot: () => document.root,
    getSelectedNode: () => selectedNode,
    getSelectedId: () => selectedIdRef.current,
    setSelectedId,
    canDeleteSelected,
    removeNode,
    applyChange,
    flashToast,
  })

  const nav = useDesignerKeyboardNav({
    getRoot: () => document.root,
    getSelectedId: () => selectedIdRef.current,
    setSelectedId,
  })

  const pageActions = useDesignerPageActions({
    readonly,
    projectRef,
    getDocument: () => document,
    commit,
    applyChange,
    getSelectedId: () => selectedIdRef.current,
    setSelectedId,
    clearClipboard: nodeOps.clearClipboard,
    flashToast,
    onChange: () => {
      bump()
      notifyChange()
    },
  })

  const docCommands = useDesignerDocumentCommands({
    readonly,
    projectRef,
    commit,
    setSelectedId,
    clearClipboard: nodeOps.clearClipboard,
    flashToast,
    onChange: () => {
      bump()
      notifyChange()
    },
  })

  const dnd = useDesignerDnd({
    readonly,
    getRoot: () => document.root,
    applyChange,
    setSelectedId,
    flashToast,
  })

  useImperativeHandle(ref, () => ({
    getProject: docCommands.getProject,
    applyPageDocument: docCommands.applyPageDocument,
    replaceProject: docCommands.replaceProject,
  }))

  function undo() {
    const result = history.undo()
    if (!result) return
    flashToast(
      t('designer.shell.toastUndo', {
        label: result.label || t('designer.shell.fallbackAction'),
      }),
    )
  }

  function redo() {
    const result = history.redo()
    if (!result) return
    flashToast(
      t('designer.shell.toastRedo', {
        label: result.label || t('designer.shell.fallbackAction'),
      }),
    )
  }

  // ---------------------------------------------------------------------------
  // 节点写入（Shell 上下文与属性面板共用）
  // ---------------------------------------------------------------------------

  function appendToRoot(node: ComponentNode) {
    if (readonly) return
    applyChange(t('designer.shell.commitAddComponent'), () => {
      getSlot(document.root, 'default').push(node)
    })
    flashToast(t('designer.shell.toastAdded', { type: node.type }))
  }

  function insertAtRoot(index: number, node: ComponentNode) {
    if (readonly) return
    applyChange(t('designer.shell.commitInsertComponent'), () => {
      const list = getSlot(document.root, 'default')
      list.splice(Math.min(index, list.length), 0, node)
    })
  }

  function replaceNode(id: string, next: ComponentNode) {
    if (readonly) return
    const found = locateNode(document.root, id)
    if (!found) return
    applyChange(t('designer.shell.commitReplaceComponent'), () => {
      found.list.splice(found.index, 1, next)
    })
    if (selectedIdRef.current === id) setSelectedId(next.id)
  }

  function patchProps(id: string, patch: Record<string, unknown>) {
    if (readonly) return
    const node = findNodeById(document.root, id)
    if (!node) return
    applyChange(t('designer.shell.commitUpdateProps'), () => {
      node.props = { ...(node.props ?? {}), ...patch }
    })
  }

  function removeNode(id: string) {
    if (readonly) return
    if (id === document.root.id) return
    const found = locateNode(document.root, id)
    if (!found) return
    applyChange(t('designer.shell.commitDeleteComponent'), () => {
      found.list.splice(found.index, 1)
    })
    if (selectedIdRef.current === id) setSelectedId(null)
    flashToast(t('designer.shell.toastDeletedComponent'))
  }

  function clearRoot() {
    if (readonly) return
    applyChange(t('designer.shell.commitClearCanvas'), () => {
      const list = getSlot(document.root, 'default')
      list.splice(0, list.length)
    })
    setSelectedId(null)
    flashToast(t('designer.shell.toastCanvasCleared'))
  }

  function resetPage() {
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
  }

  function showJson() {
    setShowJsonPanel(true)
  }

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
    appendToRoot,
    insertAtRoot,
    replaceNode,
    patchProps,
    removeNode,
    clearRoot,
    reset: resetPage,
    showJson,
  }

  /** handlers 工厂 → 画布上的事件透传 */
  const handlers = handlersFactory ? handlersFactory(ctx) : {}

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
        nodeOps.deleteSelected()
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
        nodeOps.copySelected()
      }
    } else if (mod && e.key.toLowerCase() === 'd') {
      if (selectedNode) {
        e.preventDefault()
        nodeOps.duplicateSelected()
      }
    } else if (mod && e.key.toLowerCase() === 'v') {
      if (nodeOps.clipboardRef.current && selectedNode) {
        e.preventDefault()
        nodeOps.pasteAfterSelected()
      }
    } else if (mod && e.key.toLowerCase() === 'x') {
      if (canDeleteSelected) {
        e.preventDefault()
        nodeOps.cutSelected()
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
      nav.goPrevSibling()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      nav.goNextSibling()
    } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault()
      nav.goFirstChild()
    } else if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault()
      nav.goParent()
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
      <DesignerShellPageList
        project={project}
        isMultiPage={isMultiPage}
        readonly={readonly}
        onSelect={pageActions.switchToPage}
        onRename={pageActions.renamePageInteractive}
        onDelete={pageActions.deletePage}
        onAdd={pageActions.addPage}
        onExportProject={() => {
          setJsonPanelScope('project')
          setShowJsonPanel(true)
        }}
      />

      {/* 页面级 DSL 配置：state / handlers / layers */}
      <CwPageSettingsPanel
        state={document.state}
        handlers={document.handlers}
        layers={document.layers}
        readonly={readonly}
        onUpdateState={pageActions.updatePageState}
        onUpdateHandlers={pageActions.updatePageHandlers}
        onUpdateLayers={pageActions.updatePageLayers}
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
        onReorder={dnd.handleTreeReorder}
      />
    </>
  )

  const stage = (
    <div className="cw-stage">
      <DesignerShellToolbar
        sceneActions={sceneActions}
        onRunSceneAction={(action) => {
          void action.run(ctx)
        }}
        selectedNodeType={selectedNode?.type ?? null}
        readonly={readonly}
        canDeleteSelected={canDeleteSelected}
        canPaste={!!nodeOps.clipboardRef.current && selectedInRootTree}
        selectedInRootTree={selectedInRootTree}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        undoLabel={history.undoLabel}
        redoLabel={history.redoLabel}
        componentLibOpen={componentLibOpen}
        nodeCount={nodeCount}
        onCopy={nodeOps.copySelected}
        onCut={nodeOps.cutSelected}
        onPaste={nodeOps.pasteAfterSelected}
        onDuplicate={nodeOps.duplicateSelected}
        onDelete={nodeOps.deleteSelected}
        onUndo={undo}
        onRedo={redo}
        onToggleComponentLib={toggleComponentLib}
        onExportPage={() => {
          setJsonPanelScope('page')
          setShowJsonPanel(true)
        }}
        onReset={resetPage}
      />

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
          onDropComponent={dnd.handleDrop}
          onMoveNode={dnd.handleMove}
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

      {toast ? <DesignerShellToast text={toast.text} kind={toast.kind} /> : null}

      {showJsonPanel ? (
        <DesignerShellJsonDialog
          scope={jsonPanelScope}
          projectName={project.name}
          pageCount={project.pages.length}
          pageTitle={document.title ?? ''}
          json={dslJson}
          onClose={() => setShowJsonPanel(false)}
        />
      ) : null}

      {/* 右键菜单（Portal 到 body，避免被 overflow:hidden 裁剪） */}
      {menu && selectedNode && !readonly ? (
        <DesignerShellContextMenu
          x={menu.x}
          y={menu.y}
          nodeType={selectedNode.type}
          nodeId={selectedNode.id ?? ''}
          canPaste={!!nodeOps.clipboardRef.current && selectedInRootTree}
          selectedInRootTree={selectedInRootTree}
          canDeleteSelected={canDeleteSelected}
          onPaste={() => {
            nodeOps.pasteAfterSelected()
            closeMenu()
          }}
          onCopy={() => {
            nodeOps.copySelected()
            closeMenu()
          }}
          onDuplicate={() => {
            nodeOps.duplicateSelected()
            closeMenu()
          }}
          onCut={() => {
            nodeOps.cutSelected()
            closeMenu()
          }}
          onSelectRoot={() => {
            setSelectedId(document.root.id)
            closeMenu()
          }}
          onDelete={() => {
            nodeOps.deleteSelected()
            closeMenu()
          }}
          onClear={() => {
            ctx.clearRoot()
            closeMenu()
          }}
          onReset={() => {
            ctx.reset()
            closeMenu()
          }}
          onExport={() => {
            setJsonPanelScope('page')
            setShowJsonPanel(true)
            closeMenu()
          }}
        />
      ) : null}
    </div>
  )
}

export const CwPageDesignerShell = forwardRef<
  CwPageDesignerShellHandle,
  CwPageDesignerShellProps
>(CwPageDesignerShellInner)

export default CwPageDesignerShell