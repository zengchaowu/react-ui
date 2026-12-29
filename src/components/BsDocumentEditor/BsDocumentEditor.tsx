import {
  Fragment,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ElementType, ReactNode } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { DocDocument, DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  createDocSyncBlockNode,
  DOC_SYNC_GROUP_ID_ATTR,
  DOC_SYNC_SCOPE_ATTR,
} from '@zengchaowu/shared/functions/editor/doc/docSyncBlock'
import {
  createDocRefBlockRuntime,
  type DocRefBlockRuntime,
} from '@zengchaowu/shared/functions/editor/doc/docRefBlockRuntime'
import { docPlainText } from '@zengchaowu/shared/functions/editor/doc/docTree'
import { docTopLevelBlockStartPoint } from '@zengchaowu/shared/functions/editor/doc/docVirtualization'
import { docToHtml } from '@zengchaowu/shared/functions/editor/doc/docHtmlWriter'
import type {
  BsDocumentEditorActions,
  BsDocumentEditorState,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwDiv, type CwDivHandle } from '../CwDiv'
import { BsDocumentEditorContext, type BsDocumentEditorCellScope } from './context'
import { BsDocumentHeader } from './BsDocumentHeader'
import { BsDocumentToolbar } from './BsDocumentToolbar'
import { BsDocumentNode } from './BsDocumentNode'
import { BsDocumentSlashPanel } from './BsDocumentSlashPanel'
import { BsDocumentInsertPanel } from './BsDocumentInsertPanel'
import { BsDocumentRefBlockPicker } from './BsDocumentRefBlockPicker'
import { BsDocumentTemplatePicker } from './BsDocumentTemplatePicker'
import { BsDocumentAssetLibraryPicker } from './BsDocumentAssetLibraryPicker'
import { BsDocumentSyncGroupDialog } from './BsDocumentSyncGroupDialog'
import { BsDocumentLinkPopup } from './BsDocumentLinkPopup'
import { BsDocumentLinkBubble } from './BsDocumentLinkBubble'
import { BsDocumentOutline } from './BsDocumentOutline'
import { BsDocumentBlockMenu } from './BsDocumentBlockMenu'
import { BsDocumentFindReplace } from './BsDocumentFindReplace'
import { BsDocumentCommentBubble } from './BsDocumentCommentBubble'
import { BsDocumentCommentPanel } from './BsDocumentCommentPanel'
import { BsDocumentAiSuggestionPanel } from './BsDocumentAiSuggestionPanel'
import { BsDocumentSidePanel } from './BsDocumentSidePanel'
import type { VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { DocGlyphIcon } from './DocGlyphIcon'
import { DocToolbarIcon } from './DocToolbarIcon'
import { useDocEditorInput } from './useDocEditorInput'
import { useDocEditorBlockHandle } from './useDocEditorBlockHandle'
import { useDocEditorSlash } from './useDocEditorSlash'
import { useDocEditorLink } from './useDocEditorLink'
import { useDocEditorSelectionSync } from './useDocEditorSelectionSync'
import { useDocEditorToolbarLayout } from './useDocEditorToolbarLayout'
import { useDocEditorInsertPanel } from './useDocEditorInsertPanel'
import { useDocEditorOverlay } from './useDocEditorOverlay'
import { useDocEditorOutline } from './useDocEditorOutline'
import { useDocEditorWindowShortcuts } from './useDocEditorWindowShortcuts'
import { useDocEditorVirtualScroll } from './useDocEditorVirtualScroll'
import { createDocEditorPlugins } from '@zengchaowu/ui-shared/components/BsDocumentEditor/pluginRuntime'
import type { DocEditorPluginContext } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import { docSelectionRect, docSelectionRects } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomCaret'
import {
  measureDocFindHighlight,
  type DocFindHighlightRender,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/find/docFindHighlight'
import {
  measureDocCommentHighlight,
  type DocCommentHighlightItem,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/comment/docCommentHighlight'
import type { DocCommentSnapshot } from '@zengchaowu/ui-shared/components/BsDocumentEditor/comment/docCommentController'
import type { DocAiSuggestionSnapshot } from '@zengchaowu/ui-shared/components/BsDocumentEditor/suggestion/docAiSuggestionController'
import {
  docAiSuggestionBlockPath,
  measureDocAiSuggestionHighlight,
  type DocAiSuggestionHighlightItem,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/suggestion/docAiSuggestionHighlight'
import { isDocSelectionEmpty } from '@zengchaowu/shared/functions/editor/doc/docSelection'
import { resolveDocBlockLocator } from '@zengchaowu/shared/functions/editor/doc/docBlockIdentity'
import { docBlockStartPoint } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import type { DocTextMatch } from '@zengchaowu/shared/functions/editor/doc/docFindReplace'
import { docPathKey, findDocBlockElement } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import './bs-document-body.css'

export interface BsDocumentEditorProps {
  state: BsDocumentEditorState
  /** 嵌入模式：只渲染正文编辑区（用于表格单元格内的迷你编辑器），不带头部 / 工具栏等页面壳 */
  embedded?: boolean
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
 * 组件只做装配：订阅控制器、提供上下文、把各领域 hook 绑到 JSX 上。
 * 编辑语义在 `@zengchaowu/shared` 的 `functions/editor/doc`，
 * DOM 内核与跨框架纯逻辑在 `@zengchaowu/ui-shared` 的 `BsDocumentEditor/*`。
 *
 * 与 Vue 端的映射关系：控制器订阅 → `useState` + `useEffect`（等价 `watch`），
 * `provide/inject` → React context，`defineExpose` → `useImperativeHandle`。
 */
/** 侧栏 tab key：评论与 AI 建议共用右侧容器 */
const SIDE_PANEL_COMMENTS = 'comments'
const SIDE_PANEL_AI = 'ai-suggestions'

export const BsDocumentEditor = forwardRef<BsDocumentEditorActions, BsDocumentEditorProps>(
  function BsDocumentEditor({ state, headerMeta, embedded = false }, ref) {    const t = useCommonDocEditorText()
    const controller = state.controller
    const [editorState, setEditorState] = useState<DocEditorState>(() => controller.getState())
    /** 表格单元格内嵌编辑器的当前作用域：外层工具栏 / 链接弹窗据此路由到正在编辑的格子 */
    const [activeCellScope, setActiveCellScope] = useState<BsDocumentEditorCellScope | null>(null)

    /** 编辑器根元素：Ctrl+F 时在里面找工具栏「查找替换」按钮当弹层锚点 */
    const rootRef = useRef<HTMLDivElement | null>(null)
    const bodyRef = useRef<HTMLDivElement | null>(null)
    /** 正文外层：块手柄的定位基准（与正文文字左边界同一条线） */
    const bodyWrapRef = useRef<HTMLDivElement | null>(null)
    /** 块手柄拖拽中：窗口化临时关闭，保证 DOM 顺序即模型下标 */
    const blockDraggingRef = useRef(false)
    /** 正文外层滚动容器：光标越界时由它负责滚动 */
    const scrollRef = useRef<HTMLDivElement | null>(null)
    /** 非嵌入态 CwDiv 实例：自绘滚动条，视口元素同步到 scrollRef */
    const scrollBoxRef = useRef<CwDivHandle | null>(null)
    const bindScrollBox = useCallback((handle: CwDivHandle | null) => {
      scrollBoxRef.current = handle
      scrollRef.current = (handle?.viewport ?? null) as HTMLDivElement | null
    }, [])
    /** 远端光标叠加层：独立图层，测量以它的矩形为基准 */
    const cursorLayerRef = useRef<HTMLDivElement | null>(null)
    /** 查找命中叠加层：面板持有焦点时正文原生选区不可见，命中底色由它自己铺 */
    const findLayerRef = useRef<HTMLDivElement | null>(null)
    /** 查找命中：全部命中 + 当前序号 */
    const findMatchesRef = useRef<DocTextMatch[]>([])
    const findActiveIndexRef = useRef(0)
    const [findHighlight, setFindHighlight] = useState<DocFindHighlightRender>({ active: [], others: [] })
    /** 正在输入法合成的块路径：合成期间该块不重新渲染，避免打断 IME */
    const composingKeyRef = useRef<string | null>(null)
    /**
     * 块的重挂版本号：浏览器直接改 DOM 后（输入法提交）把它 +1，
     * 该块会用新 key 重新挂载，DOM 与模型强制一致，不会残留浏览器写进去的文字。
     */
    const [blockEpoch, setBlockEpoch] = useState<Record<string, number>>({})
    const blockEpochRef = useRef(blockEpoch)
    blockEpochRef.current = blockEpoch

    /** 评论锚点叠加层 */
    const commentLayerRef = useRef<HTMLDivElement | null>(null)
    const commentController = state.comments?.controller ?? null
    const [commentSnapshot, setCommentSnapshot] = useState<DocCommentSnapshot | null>(
      () => commentController?.getSnapshot() ?? null,
    )
    const commentSnapshotRef = useRef(commentSnapshot)
    commentSnapshotRef.current = commentSnapshot
    const [commentHighlight, setCommentHighlight] = useState<DocCommentHighlightItem[]>([])
    /** 选中文字后「评论」气泡的位置（相对正文外层）；null 表示不显示 */
    const [commentBubble, setCommentBubble] = useState<{ left: number; top: number } | null>(null)
    /** 只在非嵌入、非截图模式且宿主注入了评论能力时展示 */
    const commentEnabled = !embedded && state.comments != null && state.captureMode !== true
    /** 工具栏评论入口：宿主注入评论能力后才下发，角标即未解决条数 */
    const commentToolbar = commentEnabled
      ? {
          enabled: true,
          count: commentSnapshot?.unresolved ?? 0,
          open: commentSnapshot?.open === true,
        }
      : undefined

    /* ------------------------------------------------------- AI 改写建议 */

    /** 建议控制器同样由宿主注入：没有注入时不渲染建议面板 */
    const aiSuggestionController = state.aiSuggestions?.controller ?? null
    const [aiSuggestionSnapshot, setAiSuggestionSnapshot] =
      useState<DocAiSuggestionSnapshot | null>(
        () => aiSuggestionController?.getSnapshot() ?? null,
      )
    const aiSuggestionEnabled =
      !embedded && state.aiSuggestions != null && state.captureMode !== true

    /** 建议目标段落的底色：与评论高亮同一套测量方式，铺在独立叠加层上 */
    const aiSuggestionLayerRef = useRef<HTMLDivElement | null>(null)
    const [aiSuggestionHighlight, setAiSuggestionHighlight] = useState<
      DocAiSuggestionHighlightItem[]
    >([])

    useEffect(() => {
      if (!aiSuggestionController) {
        setAiSuggestionSnapshot(null)
        return
      }
      setAiSuggestionSnapshot(aiSuggestionController.getSnapshot())
      const unsubscribe = aiSuggestionController.subscribe(setAiSuggestionSnapshot)
      // 进入文档时拉一次：AI 可能在用户上一次离开后才提交建议
      void aiSuggestionController.ensureLoaded()
      return unsubscribe
    }, [aiSuggestionController])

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

    const isReadonly = state.readonly === true || state.captureMode === true
    /**
     * 协同异常（断线 / 鉴权失效）：正文已锁，但工具栏要保留 ——
     * 高度一消失正文整块重排；保留并禁用后恢复连接也不再跳。表格工具栏同一个策略。
     */
    const collabBlocked = state.collabError != null || state.syncState === 'offline'
    const placeholder = state.placeholder ?? t('commonDocEditor.editorPlaceholder')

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

    function execute(command: DocEditorCommand) {
      controller.execute(command)
    }

    /**
     * 顶层块窗口化：只挂载视口附近的块，窗口外用等高占位顶住滚动高度。
     *
     * 与 Vue 端一致：模型是唯一事实来源，DOM 只是投影，所以窗口外的块可以整体卸载。
     */
    const virtual = useDocEditorVirtualScroll({
      bodyRef,
      scrollRef,
      state: editorState,
      // 块手柄拖拽期间临时关掉窗口化：全量渲染后 DOM 顺序才等于模型下标
      enabled: !embedded && !blockDraggingRef.current,      composingKeyRef,
      // 点在未挂载区域（占位块）上：光标落到那一块的块首，窗口随即移过去
      onSelectBlock: (index) => {
        const point = docTopLevelBlockStartPoint(controller.getState().doc, index)
        if (!point) return
        bodyRef.current?.focus({ preventScroll: true })
        controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
      },
    })

    // 换文档时重置虚拟高度索引：旧文档的高度不能套到新文档上
    useEffect(() => {
      virtual.reset()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [controller])

    /* ------------------------------------------- 跨文档引用：选择弹窗与同步运行时 */
    const [refBlockPickerOpen, setRefBlockPickerOpen] = useState(false)
    const [refBlockReplacePath, setRefBlockReplacePath] = useState<number[] | null>(null)
    const [slashTemplatePickerOpen, setSlashTemplatePickerOpen] = useState(false)
    const [slashAssetPickerOpen, setSlashAssetPickerOpen] = useState(false)
    const [syncGroupDialogOpen, setSyncGroupDialogOpen] = useState(false)
    const [syncGroupTarget, setSyncGroupTarget] = useState<{
      path: number[]
      syncId: string
      blockId?: string
    } | null>(null)
    const refBlockRuntimeRef = useRef<DocRefBlockRuntime | null>(null)
    const refBlockSourcePort = state.refBlockSource
    useEffect(() => {
      // 宿主未注入来源端口（如匿名分享 / 未登录）时不创建运行时
      if (!controller || !refBlockSourcePort) {
        refBlockRuntimeRef.current?.destroy()
        refBlockRuntimeRef.current = null
        return
      }
      const runtime = createDocRefBlockRuntime({
        controller,
        port: refBlockSourcePort,
      })
      refBlockRuntimeRef.current = runtime
      return () => {
        runtime.destroy()
        if (refBlockRuntimeRef.current === runtime) refBlockRuntimeRef.current = null
      }
    }, [controller, refBlockSourcePort])

    const retryRefBlock = useCallback((sourceDocId: string, sourceBlockId: string) => {
      refBlockRuntimeRef.current?.retrySource(sourceDocId, sourceBlockId)
    }, [])

    /** 工具栏命令：正在编辑表格单元格时应用到单元格控制器，否则应用到外层正文 */
    function executeToolbar(command: DocEditorCommand) {
      ;(activeCellScope?.controller ?? controller).execute(command)
    }

    /** 选中来源块后走常规插入命令落模（与插入面板其它条目同一路径） */
    function insertRefBlockNode(node: DocNode) {
      if (refBlockReplacePath) {
        executeToolbar({ type: 'replaceBlock', path: refBlockReplacePath, node })
        setRefBlockReplacePath(null)
        return
      }
      executeToolbar({ type: 'insertBlocks', nodes: [node] })
    }

    function openRefBlockPickerForBlock(path: number[]) {
      setRefBlockReplacePath(path)
      setRefBlockPickerOpen(true)
    }

    function handleRefBlockPickerOpenChange(open: boolean) {
      setRefBlockPickerOpen(open)
      if (!open) setRefBlockReplacePath(null)
    }

    function findSyncBlockPath(
      doc: DocDocument,
      syncId: string,
      path: number[] = [],
    ): number[] | null {
      const children = doc.content ?? []
      for (const [index, child] of children.entries()) {
        const nextPath = [...path, index]
        if (child.type === 'syncBlock' && String(child.attrs?.syncId ?? '') === syncId) {
          return nextPath
        }
        const nested = findSyncBlockPath(child as DocDocument, syncId, nextPath)
        if (nested) return nested
      }
      return null
    }

    /** 斜杠菜单创建同步块后直接打开跨文档同步组配置 */
    function insertSyncGroupBlockFromSlash() {
      if (!state.syncGroups || isReadonly) return
      const node = createDocSyncBlockNode()
      executeToolbar({ type: 'insertBlocks', nodes: [node] })
      const syncId = String(node.attrs?.syncId ?? '')
      if (!syncId) return
      const path = findSyncBlockPath(controller.getState().doc, syncId)
      if (!path) return
      setSyncGroupTarget({
        path,
        syncId,
        blockId: String(node.attrs?.blockId ?? '') || undefined,
      })
      setSyncGroupDialogOpen(true)
    }

    function bindRootSyncGroup(payload: { path: number[]; groupId: string }) {
      executeToolbar({
        type: 'setNodeAttrs',
        path: payload.path,
        attrs: {
          [DOC_SYNC_SCOPE_ATTR]: 'group',
          [DOC_SYNC_GROUP_ID_ATTR]: payload.groupId,
        },
      })
    }

    /** 工具栏要展示的状态：单元格编辑中取单元格的实时状态 */
    const toolbarState = activeCellScope ? activeCellScope.state : editorState

    /** 拖选收尾要刷新评论气泡：回调定义在下方，用可变引用延迟绑定 */
    const selectEndRef = useRef<() => void>(() => {})

    const selectionSync = useDocEditorSelectionSync({
      bodyRef,
      scrollRef,
      state: editorState,
      readonly: isReadonly,
      input,
      execute,
      onSelectEnd: () => selectEndRef.current(),
    })

    /** 正文焦点变化透传给宿主：协同层只在本地有可见光标时广播远端光标 */
    const focusChangeRef = useRef(state.onFocusChange)
    focusChangeRef.current = state.onFocusChange
    useEffect(() => {
      focusChangeRef.current?.(selectionSync.bodyFocused)
    }, [selectionSync.bodyFocused])

    const link = useDocEditorLink({
      controller: activeCellScope?.controller ?? controller,
      state: toolbarState,
      readonly: isReadonly,
    })

    const insertState = activeCellScope
      ? { ...state, controller: activeCellScope.controller, insert: undefined }
      : state
    const insert = useDocEditorInsertPanel({
      state: insertState,
      execute: executeToolbar,
      openLink: (anchor) => link.openEditor(anchor),
      onRefBlock: () => setRefBlockPickerOpen(true),
      onTemplate: () => setSlashTemplatePickerOpen(true),
      onAssetLibrary: () => setSlashAssetPickerOpen(true),
      onSyncGroup: insertSyncGroupBlockFromSlash,
    })

    const slash = useDocEditorSlash({
      bodyRef,
      controller,
      readonly: isReadonly,
      hasImage: Boolean(state.insert?.image || state.uploadImage),
      hasFile: Boolean(state.insert?.file || state.uploadAttachment),
      hasRefBlock: Boolean(state.refBlockSource),
      hasTable: Boolean(state.insert?.table),
      hasLink: true,
      hasAssetLibrary: Boolean(state.assetLibrary),
      hasSyncGroup: Boolean(state.syncGroups),
      onAction: (action) => insert.onSelect({ action }),
    })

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
    const plugins = createDocEditorPlugins({
      plugins: [input.plugin, slash.plugin, link.plugin],
      context: pluginContext,
    })

    /** 挂载 / 卸载各广播一次：插件通过上下文 getter 拿最新状态，不需要跟随重渲染重挂 */
    useEffect(() => {
      plugins.mount()
      return () => plugins.destroy()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    /* -------------------------------------------------------------- 各领域装配 */

    const overlay = useDocEditorOverlay({
      bodyRef,
      layerRef: cursorLayerRef,
      state: editorState,
      readonly: isReadonly,
      cursors: state.cursors,
      aiFlash: state.aiFlash,
      // 单元格内嵌编辑器不显示协作者光标与 AI 改动闪动：省掉每次状态变化的 DOM 测量
      enabled: !embedded,
    })

    const toolbar = useDocEditorToolbarLayout({ initial: state.toolbarLayout })

    /** 大纲：默认折叠成右侧浮动图标按钮；标题清单与滚动高亮由这里统一维护 */
    const outline = useDocEditorOutline({
      bodyRef,
      scrollRef,
      doc: editorState.doc,
      // 窗口外的标题没有 DOM，位置与跳转都由虚拟高度索引换算
      blockTop: virtual.blockTopVirtual,
      scrollToBlock: virtual.scrollToBlock,
    })

    useDocEditorWindowShortcuts({ embedded, state, readonly: isReadonly, execute })

    /** 块手柄：悬停文本块左侧的胶囊 + 点击弹出的块菜单 */
    const blockHandleElementRef = useRef<HTMLButtonElement | null>(null)
    const blockHandle = useDocEditorBlockHandle({
      bodyRef,
      wrapRef: bodyWrapRef,
      handleRef: blockHandleElementRef,
      doc: editorState.doc,
      readonly: isReadonly,
      // 标题并入正文时（宿主 hideTitle）首块不出块手柄
      hasDocTitle: state.header?.hideTitle === true,
      selecting: selectionSync.selecting,
      draggingRef: blockDraggingRef,
      onMoveBlock: (fromIndex, toIndex) => controller.execute({ type: 'moveBlock', fromIndex, toIndex }),
    })

    /** 块菜单执行的命令：块级操作串行跑在同一个控制器上 */
    const runBlockMenuCommands = useCallback(
      (commands: DocEditorCommand[]) => {
        for (const command of commands) controller.execute(command)
      },
      [controller],
    )

    /* -------------------------------------------------------------- 查找替换 */

    const [findOpen, setFindOpen] = useState(false)
    const [findReference, setFindReference] = useState<VirtualElement | undefined>(undefined)
    /** 查找替换打开计数：面板已打开时再按 Ctrl+F / 再点按钮也要把焦点送回输入框 */
    const [findFocusKey, setFindFocusKey] = useState(0)

    /**
     * 工具栏「查找替换」按钮 / Ctrl+F：弹层锚在按钮正下方。
     *
     * Ctrl+F 时按钮可能还没被点过，按 `data-role` 在编辑器内查一次；
     * 工具栏被收起（layout hidden）时退回视口右上角的固定点。
     * 每次打开都把计数 +1，让面板把焦点重新送回查询输入框。
     */
    const openFind = useCallback((anchor: HTMLElement | null) => {
      const el = anchor ?? rootRef.current?.querySelector<HTMLElement>('[data-role="toolbar-find"]') ?? null
      setFindReference(
        el
          ? { getBoundingClientRect: () => el.getBoundingClientRect() }
          : {
              getBoundingClientRect: () => {
                const width = typeof window === 'undefined' ? 0 : window.innerWidth
                return new DOMRect(Math.max(width - 24, 24), 56, 0, 0)
              },
            },
      )
      setFindOpen(true)
      setFindFocusKey((key) => key + 1)
    }, [])

    /** 重铺查找高亮：命中区域靠文档点换算，目标块未挂载时该处自然跳过 */
    const measureFindHighlight = useCallback(() => {
      const matches = findMatchesRef.current
      if (!matches.length) {
        setFindHighlight((prev) =>
          prev.active.length || prev.others.length ? { active: [], others: [] } : prev,
        )
        return
      }
      setFindHighlight(
        measureDocFindHighlight({
          root: bodyRef.current,
          layer: findLayerRef.current,
          matches,
          activeIndex: findActiveIndexRef.current,
        }),
      )
    }, [])

    const onFindMatchesChange = useCallback(
      (payload: { matches: DocTextMatch[]; activeIndex: number }) => {
        findMatchesRef.current = payload.matches
        findActiveIndexRef.current = payload.activeIndex
        requestAnimationFrame(measureFindHighlight)
      },
      [measureFindHighlight],
    )

    /** 命中定位：先把虚拟窗口滚到该块，再按矩形精确对齐并重铺高亮 */
    const locateFindSelection = useCallback(
      (path: number[]) => {
        virtual.scrollToBlock(path)
        requestAnimationFrame(() => {
          const root = bodyRef.current
          if (!root) return
          const rect = docSelectionRect(root, controller.getState().selection)
          if (rect) {
            // rect 是视口坐标，scrollBy 要的是相对当前位置的增量
            const box = root.getBoundingClientRect()
            const margin = 120
            if (!(rect.top >= box.top + margin && rect.bottom <= box.bottom - margin)) {
              root.scrollBy({ top: rect.top - box.top - margin, behavior: 'smooth' })
            }
          }
          measureFindHighlight()
        })
      },
      [controller, measureFindHighlight],
    )

    /* -------------------------------------------------------------- 评论（批注） */

    /** 重铺评论高亮：锚点失效的线程不出现在结果里，正文不会标错位置 */
    const measureComments = useCallback(() => {
      const snapshot = commentSnapshotRef.current
      if (!commentEnabled || !snapshot?.threads.length) {
        setCommentHighlight((prev) => (prev.length ? [] : prev))
        return
      }
      setCommentHighlight(
        measureDocCommentHighlight({
          root: bodyRef.current,
          layer: commentLayerRef.current,
          doc: controller.getState().doc,
          threads: snapshot.threads,
        }),
      )
    }, [commentEnabled, controller])

    /* ------------------------------------------------------- AI 改写建议 */

    /** 重铺建议底色：锚点按当前正文重新定位，定位不到的建议不铺（侧栏里仍可见） */
    const measureAiSuggestions = useCallback(() => {
      const snapshot = aiSuggestionSnapshot
      if (!aiSuggestionEnabled || !snapshot?.items.length) {
        setAiSuggestionHighlight((prev) => (prev.length ? [] : prev))
        return
      }
      setAiSuggestionHighlight(
        measureDocAiSuggestionHighlight({
          root: bodyRef.current,
          layer: aiSuggestionLayerRef.current,
          doc: controller.getState().doc,
          suggestions: snapshot.items,
        }),
      )
    }, [aiSuggestionEnabled, aiSuggestionSnapshot, controller])

    /** 建议 id → 目标段落锚点视口纵坐标：建议卡片据此与正文位置对齐 */
    const aiSuggestionAnchors = useMemo(() => {
      const anchors: Record<string, number> = {}
      for (const item of aiSuggestionHighlight) {
        if (item.anchorTop != null) anchors[item.suggestionId] = item.anchorTop
      }
      return anchors
    }, [aiSuggestionHighlight])

    /** 选区变化时把「评论」气泡贴到最后一行选区的右上方 */
    const refreshCommentBubble = useCallback(() => {
      if (!commentEnabled || isReadonly || !commentController) {
        setCommentBubble(null)
        return
      }
      const wrap = bodyWrapRef.current
      const selection = controller.getState().selection
      if (!wrap || isDocSelectionEmpty(selection)) {
        setCommentBubble(null)
        return
      }
      const rects = docSelectionRects(bodyRef.current, selection)
      const rect = rects[rects.length - 1]
      if (!rect) {
        setCommentBubble(null)
        return
      }
      const wrapRect = wrap.getBoundingClientRect()
      setCommentBubble({
        left: rect.right - wrapRect.left + 8,
        top: Math.max(rect.top - wrapRect.top - 34, 0),
      })
    }, [commentController, commentEnabled, controller, isReadonly])

    /** 拖选松手后模型选区可能与最后一帧相同，不会再有状态变化，这里主动刷新气泡 */
    selectEndRef.current = refreshCommentBubble

    /**
     * 正文尺寸变化（窗口缩放、侧栏开合、分屏拖动）后重算评论高亮与气泡。
     *
     * 锚点矩形是按上一次布局量出来的，栏宽一变就会错位；
     * 观察正文元素自身的尺寸而不是 window：宿主侧栏不改变窗口宽度但会挤窄正文栏。
     */
    useEffect(() => {
      const body = bodyRef.current
      if (!body || typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(() => {
        measureComments()
        refreshCommentBubble()
      })
      observer.observe(body)
      return () => observer.disconnect()
    }, [measureComments, refreshCommentBubble])

    /** 订阅评论控制器：状态变化后同时重铺高亮 */
    useEffect(() => {
      if (!commentController) {
        setCommentSnapshot(null)
        return
      }
      setCommentSnapshot(commentController.getSnapshot())
      return commentController.subscribe((snapshot) => {
        setCommentSnapshot(snapshot)
        requestAnimationFrame(measureComments)
      })
    }, [commentController, measureComments])

    /** 评论列表进文档即预取：角标与侧栏打开都要用到 */
    useEffect(() => {
      void commentController?.ensureLoaded()
    }, [commentController])

    /** 选中文字后点「评论」：以当前选区建草稿并展开侧栏 */
    const onCommentAdd = useCallback(() => {
      commentController?.startDraft()
      setCommentBubble(null)
    }, [commentController])

    /** 工具栏评论按钮：展开 / 收起评论侧栏 */
    const onToggleComments = useCallback(() => {
      commentController?.setOpen(commentSnapshotRef.current?.open !== true)
    }, [commentController])

    /* ------------------------------------------------------- 右侧栏（评论 / 建议） */

    /** 侧栏 tabs：评论在前，AI 建议在后；只有一个能力时仍然只显示一条 */
    const sidePanelTabs = useMemo(() => {
      const tabs: { key: string; label: string; count?: number }[] = []
      if (commentEnabled) {
        tabs.push({
          key: SIDE_PANEL_COMMENTS,
          label: t('commonDocEditor.commentTitle'),
          count: commentSnapshot?.unresolved ?? 0,
        })
      }
      if (aiSuggestionEnabled) {
        tabs.push({
          key: SIDE_PANEL_AI,
          label: t('commonDocEditor.aiSuggestionTitle'),
          count: aiSuggestionSnapshot?.items.length ?? 0,
        })
      }
      return tabs
    }, [aiSuggestionEnabled, aiSuggestionSnapshot, commentEnabled, commentSnapshot, t])

    const sidePanelOpen =
      commentSnapshot?.open === true || aiSuggestionSnapshot?.open === true

    /** 当前 tab：谁处于展开态就显示谁，两个都关时回到评论 */
    const sidePanelActive =
      aiSuggestionEnabled && aiSuggestionSnapshot?.open === true
        ? SIDE_PANEL_AI
        : commentEnabled
          ? SIDE_PANEL_COMMENTS
          : SIDE_PANEL_AI

    /** 切换 tab：同一容器里只保留一个展开态，避免两块面板抢同一列宽 */
    const openSidePanelTab = useCallback(
      (key: string) => {
        if (key === SIDE_PANEL_COMMENTS) {
          aiSuggestionController?.setOpen(false)
          commentController?.setOpen(true)
          return
        }
        commentController?.setOpen(false)
        aiSuggestionController?.setOpen(true)
      },
      [aiSuggestionController, commentController],
    )

    const closeSidePanel = useCallback(() => {
      commentController?.setOpen(false)
      aiSuggestionController?.setOpen(false)
    }, [aiSuggestionController, commentController])

    /** 线程 id → 锚点视口纵坐标：评论卡片据此与正文位置对齐 */
    const commentAnchors = useMemo(() => {
      const anchors: Record<string, number> = {}
      for (const item of commentHighlight) {
        if (item.anchorTop != null) anchors[item.threadId] = item.anchorTop
      }
      return anchors
    }, [commentHighlight])

    /** 点击线程：把正文选区落到锚点上并滚过去（锚点失效时保持原位置） */
    /**
     * 定位到某条建议的目标段落：按当前正文重新算块路径（建议记的下标可能已漂移），
     * 滚到该块并把光标放到段首，用户可以直接对照差异手改。
     */
    const locateAiSuggestion = useCallback(
      (suggestionId: string) => {
        const item = aiSuggestionSnapshot?.items.find(
          (suggestion) => suggestion.id === suggestionId,
        )
        if (!item) return
        const path = docAiSuggestionBlockPath(controller.getState().doc, item)
        if (!path) return
        virtual.scrollToBlock(path)
        const selection = { anchor: { path, offset: 0 }, head: { path, offset: 0 } }
        controller.execute({ type: 'setSelection', selection })
        requestAnimationFrame(() => {
          const root = bodyRef.current
          const rect = root ? docSelectionRect(root, selection) : null
          if (!root || !rect) return
          const box = root.getBoundingClientRect()
          const margin = 120
          if (rect.top >= box.top + margin && rect.bottom <= box.bottom - margin) return
          root.scrollBy({ top: rect.top - box.top - margin, behavior: 'smooth' })
        })
      },
      [aiSuggestionSnapshot, controller, virtual],
    )

    const locateComment = useCallback(
      (threadId: string) => {
        const selection = commentController?.selectionOf(threadId)
        if (!selection) return
        virtual.scrollToBlock(selection.anchor.path)
        controller.execute({ type: 'setSelection', selection })
        requestAnimationFrame(() => {
          const root = bodyRef.current
          const rect = root ? docSelectionRect(root, controller.getState().selection) : null
          if (!root || !rect) return
          const box = root.getBoundingClientRect()
          const margin = 120
          if (rect.top >= box.top + margin && rect.bottom <= box.bottom - margin) return
          root.scrollBy({ top: rect.top - box.top - margin, behavior: 'smooth' })
        })
      },
      [commentController, controller, virtual],
    )

    /** Ctrl/Cmd + F：打开查找替换，接管浏览器原生查找 */
    useEffect(() => {
      if (embedded) return
      const onKeydown = (event: KeyboardEvent) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return
        if (event.key.toLowerCase() !== 'f') return
        event.preventDefault()
        // 捕获阶段先吃掉：页面上其它查找实现（宿主 / 旧编辑器）挂在冒泡阶段时不再弹自己的面板
        event.stopPropagation()
        openFind(null)
      }
      window.addEventListener('keydown', onKeydown, { capture: true })
      return () => window.removeEventListener('keydown', onKeydown, { capture: true })
    }, [embedded, openFind])

    /**
     * 模型是选区的唯一来源：状态一变就把选区投影回 DOM。
     *
     * 拖选期间不能写（会把用户刚拖出来的范围改掉），输入法合成期间由浏览器自己管光标。
     * editorState 是唯一触发源：插件、选区投影、滚动都从同一份快照推导。
     */
    useEffect(() => {
      plugins.update()
      if (selectionSync.isSelecting() || composingKeyRef.current) return
      selectionSync.projectSelection()
      measureComments()
      measureAiSuggestions()
      refreshCommentBubble()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editorState])

    /* -------------------------------------------------------------- 挂载期监听 */

    /**
     * 原生 beforeinput：React 的合成事件对 inputType 覆盖不全，这里直接挂在正文上。
     * 监听只注册一次，通过 ref 转发到最新一次渲染的插件运行时。
     */
    const latestPlugins = useRef({ plugins, selectionSync })
    latestPlugins.current = { plugins, selectionSync }

    useEffect(() => {
      const node = bodyRef.current
      if (!node) return
      const handler = (event: Event) => {
        if (!(event instanceof InputEvent)) return
        const { plugins: host, selectionSync: sync } = latestPlugins.current
        if (sync.isNestedTarget(event.target)) return
        host.beforeInput(event)
      }
      node.addEventListener('beforeinput', handler)
      return () => node.removeEventListener('beforeinput', handler)
    }, [])

    // 嵌入模式：挂载后自动聚焦正文（表格单元格点击后直接开始输入）
    useEffect(() => {
      if (!embedded) return
      const frame = requestAnimationFrame(() => {
        bodyRef.current?.focus({ preventScroll: true })
        selectionSync.syncSelectionToDom()
      })
      return () => cancelAnimationFrame(frame)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [embedded])

    /* ---------------------------------------------------------- 块深链定位 */

    const deepLinkTarget = state.deepLink ?? null
    const deepLinkNonce = deepLinkTarget?.nonce
    const deepLinkBlockId = deepLinkTarget?.blockId
    const deepLinkPathKey = deepLinkTarget?.blockPath?.join('.') ?? ''

    useEffect(() => {
      if (!deepLinkTarget || (!deepLinkTarget.blockId && !deepLinkTarget.blockPath?.length)) return undefined
      let attempts = 0
      let timer: number | null = null
      let cancelled = false

      const flash = (path: readonly number[]) => {
        const element = findDocBlockElement(bodyRef.current ?? rootRef.current, path)
        if (!element || typeof element.animate !== 'function') return
        element.animate(
          [
            { backgroundColor: 'rgba(59, 130, 246, 0)', boxShadow: '0 0 0 0 rgba(59, 130, 246, 0)' },
            { backgroundColor: 'rgba(59, 130, 246, 0.12)', boxShadow: '0 0 0 3px rgba(59, 130, 246, 0.20)', offset: 0.25 },
            { backgroundColor: 'rgba(59, 130, 246, 0)', boxShadow: '0 0 0 0 rgba(59, 130, 246, 0)' },
          ],
          { duration: 1800, easing: 'ease-out' },
        )
      }

      const locate = () => {
        if (cancelled || !deepLinkTarget) return false
        const located = resolveDocBlockLocator(controller.getState().doc, {
          ...(deepLinkTarget.blockId ? { blockId: deepLinkTarget.blockId } : {}),
          ...(deepLinkTarget.blockPath?.length ? { blockPath: deepLinkTarget.blockPath } : {}),
        })
        if (located.status === 'missing' || !located.path) return false
        const path = located.path
        const point = docBlockStartPoint(path)
        controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
        virtual.scrollToBlock(path)
        requestAnimationFrame(() => {
          virtual.scrollToBlock(path)
          flash(path)
        })
        deepLinkTarget.onResult?.({
          status: 'located',
          blockId: deepLinkTarget.blockId,
          blockPath: [...path],
        })
        return true
      }

      if (locate()) return undefined
      timer = window.setInterval(() => {
        attempts += 1
        if (locate()) {
          if (timer !== null) window.clearInterval(timer)
          return
        }
        if (attempts >= 30) {
          if (timer !== null) window.clearInterval(timer)
          deepLinkTarget.onResult?.({
            status: 'missing',
            blockId: deepLinkTarget.blockId,
            blockPath: deepLinkTarget.blockPath,
          })
        }
      }, 100)

      return () => {
        cancelled = true
        if (timer !== null) window.clearInterval(timer)
      }
      // virtual/controller 为装配层稳定对象；nonce 与目标标识变化时重新定位
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [deepLinkNonce, deepLinkBlockId, deepLinkPathKey])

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
          if (!root) return
          const rect = docSelectionRect(root, controller.getState().selection)
          if (!rect) return
          // rect 是视口坐标，scrollBy 要的是相对当前位置的增量，且命中已在视野内时不要动
          const box = root.getBoundingClientRect()
          const margin = 120
          if (rect.top >= box.top + margin && rect.bottom <= box.bottom - margin) return
          root.scrollBy({ top: rect.top - box.top - margin, behavior: 'smooth' })
        },
        // 宿主自己摆放大纲时（outlineMode: 'none'）用它跳转，滚动计算不重复实现
        scrollToBlock: (path: readonly number[]) => {
          virtual.scrollToBlock(path)
        },
        getHtml: () => docToHtml(controller.getState().doc),
        getText: () => docPlainText(controller.getState().doc),
        beginPointerGestureAt: (point) => selectionSync.beginPointerGestureAt(point),
    cancelPointerGesture: () => selectionSync.cancelPointerGesture(),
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

    /**
     * 标题元信息条带：标题并入正文首块后，元信息要紧跟标题、
     * 排在正文流里（宿主 `hideTitle` 时才这样渲染）。
     */
    const titleMetaState = headerState?.hideTitle === true ? headerState : null

    /** 非嵌入态用 CwDiv 自绘滚动条（工作台全局隐藏了原生滚动条）；嵌入态表格单元格保持普通滚动 div */
    const ScrollContainer = (embedded ? 'div' : CwDiv) as ElementType
    /** 正文滚动：同时驱动大纲高亮、窗口重算与查找 / 评论高亮 */
    const onBodyScroll = () => {
      outline.syncActive()
      virtual.onScroll()
      blockHandle.refresh()
      measureFindHighlight()
      measureComments()
      refreshCommentBubble()
    }
    const scrollContainerProps = embedded
      ? { ref: scrollRef, className: 'bs-doc-cell-scroll', onScroll: onBodyScroll }
      : {
          ref: bindScrollBox,
          className: `bs-doc-scroll min-h-0 min-w-0 flex-1${state.captureMode ? ' bs-doc-capture-mode' : ''}`,
          persistScrollbar: true,
          hideScrollbar: state.captureMode === true,
          onScroll: onBodyScroll,
        }

    return (
      <BsDocumentEditorContext.Provider
        value={{
          controller,
          state: editorState,
          readonly: isReadonly,
          selecting: selectionSync.selecting,
          placeholder,
          highlightCode: state.highlightCode,
          renderFormula: state.renderFormula,
          renderMermaid: state.renderMermaid,
          codeExport: state.codeExport,
          uploadImage: state.uploadImage,
          imageOcr: state.imageOcr,
          comments: state.comments,
          composingKey: composingKeyRef,
          blockRenderKey,
          scrollToBlock: (path) => {
            virtual.scrollToBlock(path)
          },
          activeCellScope,
          setActiveCellScope,
          reportTablePresence: (presence) => state.onTablePresenceChange?.(presence),
          refBlockSource: state.refBlockSource,
          retryRefBlock,
          syncGroups: state.syncGroups,
          docId: state.docId,
        }}
      >
        <div
          ref={rootRef}
          className={embedded
            ? 'bs-doc-cell-editor-root relative'
            : 'relative flex min-h-0 min-w-0 flex-1 overflow-hidden bg-[var(--bg-color-container)]'}
        >
          <div
            className={embedded
              ? 'contents'
              : 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden'}
          >
          {!embedded && state.collabError ? (
            <p className="mx-3 mt-2 shrink-0 rounded border border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-2 py-1.5 text-xs text-[var(--text-color-primary)]">
              {state.collabError}
            </p>
          ) : null}

          {!embedded
          && !state.captureMode
          && toolbar.layout !== 'hidden'
          && (!isReadonly || collabBlocked) ? (
            <BsDocumentToolbar
              state={toolbarState}
              readonly={isReadonly}
              layout={toolbar.layout === 'double' ? 'double' : 'single'}
              active={activeCellScope != null || selectionSync.bodyFocused}
              titleBlock={titleMetaState != null}
              linkActive={(activeCellScope != null || selectionSync.bodyFocused) && link.linkActive}
              canCreateLink={(activeCellScope != null || selectionSync.bodyFocused) && link.canCreateLink}
              aiSuggestionCount={aiSuggestionEnabled ? (aiSuggestionSnapshot?.items.length ?? 0) : 0}
              comments={commentToolbar}
              onCommand={executeToolbar}
              onOpenInsert={insert.openPanel}
              onOpenLink={link.openEditor}
              onOpenFind={openFind}
              onOpenAiSuggestions={() => openSidePanelTab(SIDE_PANEL_AI)}
              onToggleComments={onToggleComments}
              onRemoveLink={link.remove}
              onLayoutChange={toolbar.set}
            />
          ) : null}

          {!embedded && !isReadonly && !state.captureMode && toolbar.layout === 'hidden' ? (
            <button
              type="button"
              className="absolute right-3 top-2 z-[var(--z-index-sticky)] inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-primary)] shadow-sm hover:bg-[var(--bg-color-component-hover)]"
              title={t('commonDocEditor.toolbarShow')}
              aria-label={t('commonDocEditor.toolbarShow')}
              onClick={toolbar.show}
            >
              <CwIcon name="common--dir--arrow-down-line" prefix="icon" size={1} className="rotate-180" />
            </button>
          ) : null}

          {/* 只读模式没有工具栏：评论入口单独浮在右上角，阅读者也能打开评论侧栏 */}
          {!embedded && isReadonly && !state.captureMode && commentEnabled ? (
            <button
              type="button"
              className="absolute right-3 top-2 z-[var(--z-index-sticky)] inline-flex h-7 items-center gap-1 rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 text-xs text-[var(--text-color-primary)] shadow-sm hover:bg-[var(--bg-color-component-hover)]"
              title={t('commonDocEditor.commentTitle')}
              aria-label={t('commonDocEditor.commentTitle')}
              aria-pressed={commentSnapshot?.open === true}
              data-role="comments-toggle"
              onClick={onToggleComments}
            >
              <DocToolbarIcon name="comment" />
              {commentSnapshot?.unresolved ? <span>{commentSnapshot.unresolved}</span> : null}
            </button>
          ) : null}

          <ScrollContainer {...scrollContainerProps}>
            <div
              className={embedded
                ? 'bs-doc-cell-inner'
                : [
                  'mx-auto max-w-[52rem] px-6 sm:px-12',
                  state.captureMode ? 'pb-4 pt-6' : 'pb-16 pt-10',
                ].join(' ')}
            >
              {!embedded && headerState && !state.captureMode && !headerState.hideTitle ? <BsDocumentHeader state={headerState} headerMeta={headerMeta} onFocusBody={selectionSync.focusBodyStart} /> : null}
              <div
                ref={bodyWrapRef}
                className="relative"
                onPointerMove={blockHandle.onPointerMove}
                onPointerLeave={blockHandle.onPointerLeave}
              >
                <div
                  ref={bodyRef}
                  className={[
                    'bs-doc-body',
                    overlay.aiFlashing ? 'bs-doc-ai-flash' : '',
                  ].join(' ')}
                  contentEditable={!isReadonly}
                  suppressContentEditableWarning
                  spellCheck={false}
                  role="textbox"
                  aria-multiline="true"
                  tabIndex={0}
                  onFocus={selectionSync.onBodyFocus}
                  onBlur={selectionSync.onBodyBlur}
                  onKeyDown={(event) => plugins.keydown(event.nativeEvent)}
                  onPaste={(event) => plugins.paste(event.nativeEvent)}
                  onCopy={(event) => plugins.copy(event.nativeEvent)}
                  onCut={(event) => plugins.cut(event.nativeEvent)}
                  onDrop={(event) => plugins.drop(event.nativeEvent)}
                  onCompositionStart={(event) => plugins.compositionStart(event.nativeEvent)}
                  onCompositionEnd={(event) => plugins.compositionEnd(event.nativeEvent)}
                  onPointerDown={selectionSync.onPointerDown}
                  onPointerDownCapture={(event) => {
                    if (!virtual.onPointerDownCapture(event.nativeEvent)) return
                    // 拦在捕获阶段：否则指针手势会在 pointerup 时把原地的 DOM 选区写回模型
                    event.preventDefault()
                    event.stopPropagation()
                    event.nativeEvent.stopImmediatePropagation()
                  }}
                  onClick={(event) => input.onClick(event.nativeEvent)}
                  onDoubleClick={(event) => input.onDoubleClick(event.nativeEvent)}
                  onMouseOver={(event) => plugins.mouseOver(event.nativeEvent)}
                  onMouseOut={(event) => plugins.mouseOut(event.nativeEvent)}
                >
                  {virtual.items.map((item) => (
                    item.kind === 'spacer' ? (
                      <div
                        key={item.key}
                        data-doc-virtual-spacer
                        aria-hidden="true"
                        style={{ height: `${item.height}px` }}
                      />
                    ) : (
                      <Fragment key={item.key}>
                        <BsDocumentNode
                          key={blockRenderKey([item.index])}
                          node={editorState.doc.content[item.index]!}
                          path={[item.index]}
                        />
                        {/* 标题元信息：紧跟正文首块（标题）渲染，不可编辑且不参与块定位 */}
                        {item.index === 0 && titleMetaState ? (
                          <div
                            className="bs-doc-title-meta"
                            data-doc-decoration
                            onPointerDown={(event) => event.stopPropagation()}
                          >
                            <BsDocumentHeader state={titleMetaState} headerMeta={headerMeta} />
                          </div>
                        ) : null}
                      </Fragment>
                    )
                  ))}
                </div>

                {/* 正文右侧交互区：不占布局，点击放行尾光标，按住拖动可选取行尾到当前位置的范围 */}
                {!embedded ? (
                  <div
                    className="bs-doc-right-gutter"
                    aria-hidden="true"
                    onPointerDown={(event) => {
                      event.preventDefault()
                      input.placeCaretAtRightEdge(event.clientY)
                      selectionSync.beginPointerGestureAt({ clientX: event.clientX, clientY: event.clientY })
                    }}
                  />
                ) : null}

                {/* 块手柄：悬停在文本块左侧出现的胶囊，点击弹出块菜单 */}
                {!embedded ? (
                  <button
                    ref={blockHandleElementRef}
                    type="button"
                    data-role="dragHand"
                    data-is-hover={blockHandle.menuOpen ? 'true' : undefined}
                    className="bs-doc-block-handle"
                    style={{ ...blockHandle.style, display: blockHandle.visible ? undefined : 'none' }}
                    aria-label={t('commonDocEditor.blockMenuTitle')}
                    title={t('commonDocEditor.blockMenuTitle')}
                    aria-expanded={blockHandle.menuOpen}
                    onPointerEnter={blockHandle.onHandleEnter}
                    onPointerLeave={blockHandle.onHandleLeave}
                    onPointerDown={blockHandle.onHandlePointerDown}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => blockHandle.openMenu(blockHandleElementRef.current)}
                  >
                    <DocGlyphIcon name={blockHandle.icon} className="text-[var(--text-color-primary)]" />
                    <DocGlyphIcon name="drag-thin" className="text-[var(--text-color-placeholder)]" />
                  </button>
                ) : null}

                {/* 拖拽排序的插入指示线：位置由落点块矩形算好写进内联样式 */}
                {blockHandle.dropLineTop !== null ? (
                  <div
                    className="bs-doc-block-drop-line"
                    style={{ top: `${blockHandle.dropLineTop}px` }}
                    aria-hidden="true"
                  />
                ) : null}

                {/* 选中文字后的「评论」入口：位置按选区矩形算好 */}
                {!embedded ? (
                  <BsDocumentCommentBubble position={commentBubble} onAdd={onCommentAdd} />
                ) : null}

                {/* 评论锚点底色：未解决评论铺淡色底，当前线程加深 */}
                {commentEnabled ? (
                  <div ref={commentLayerRef} className="pointer-events-none absolute inset-0" aria-hidden="true">
                    {commentHighlight.map((item) => (
                      <Fragment key={item.threadId}>
                        {item.boxes.map((style, index) => (
                          <span
                            key={`${item.threadId}-${index}`}
                            className={`bs-doc-comment-hit absolute rounded-[2px]${
                              commentSnapshot?.activeId === item.threadId
                                ? ' bs-doc-comment-hit-active'
                                : ''
                            }`}
                            style={style}
                          />
                        ))}
                      </Fragment>
                    ))}
                  </div>
                ) : null}

                {/* AI 建议目标段落底色：与评论层分开，颜色也不一样 */}
                {aiSuggestionEnabled ? (
                  <div
                    ref={aiSuggestionLayerRef}
                    className="pointer-events-none absolute inset-0"
                    aria-hidden="true"
                  >
                    {aiSuggestionHighlight.map((item) => (
                      <Fragment key={item.suggestionId}>
                        {item.boxes.map((style, index) => (
                          <span
                            key={`${item.suggestionId}-${index}`}
                            className="bs-doc-ai-suggestion-hit absolute rounded-[2px]"
                            style={style}
                          />
                        ))}
                      </Fragment>
                    ))}
                  </div>
                ) : null}

                {/* 查找命中底色：查找面板持有焦点，正文原生选区不可见，这里补一层可视高亮 */}
                <div
                  ref={embedded ? undefined : findLayerRef}
                  className={`pointer-events-none absolute inset-0${embedded ? ' hidden' : ''}`}
                  aria-hidden="true"
                >
                  {findHighlight.others.map((style, index) => (
                    <span key={`find-${index}`} className="bs-doc-find-hit absolute rounded-[2px]" style={style} />
                  ))}
                  {findHighlight.active.map((style, index) => (
                    <span
                      key={`find-active-${index}`}
                      className="bs-doc-find-hit bs-doc-find-hit-active absolute rounded-[2px]"
                      style={style}
                    />
                  ))}
                </div>

                {/* 远端协作者光标：位置由文档点换算，纯展示不参与编辑 */}
                <div
                  ref={embedded ? undefined : cursorLayerRef}
                  className={`pointer-events-none absolute inset-0${embedded ? ' hidden' : ''}`}
                  aria-hidden="true"
                >
                  {overlay.cursorRects.map((item) => (
                    <Fragment key={item.cursor.clientId}>
                      {/* 远端选区（拉选 / 全选）：每行一块半透明底色 */}
                      {item.selections.map((selectionStyle, index) => (
                        <span
                          key={`${item.cursor.clientId}-selection-${index}`}
                          className="absolute rounded-[2px] opacity-[0.18]"
                          style={selectionStyle}
                        />
                      ))}
                      {item.overlays.map((overlayStyle, index) => (
                        <span
                          key={`${item.cursor.clientId}-overlay-${index}`}
                          className="absolute"
                          style={overlayStyle}
                        />
                      ))}
                      {item.bar ? (
                      <div
                        className="absolute w-0.5 rounded-full"
                        style={item.bar}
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
                            {item.cursor.name ||
                              t(
                                item.cursor.kind === 'agent'
                                  ? 'commonDocEditor.collabAgent'
                                  : 'commonDocEditor.collabAnonymous',
                              )}
                          </span>
                        </span>
                      </div>
                      ) : null}
                    </Fragment>
                  ))}
                </div>
              </div>
            </div>
          </ScrollContainer>
          </div>

          {!embedded && !state.captureMode && state.outlineMode !== 'none' && outline.items.length > 0 ? (
            <BsDocumentOutline
              items={outline.items}
              activeId={outline.activeId}
              title={headerState?.title}
              open={outline.open}
              onOpenChange={outline.setOpen}
              onSelect={outline.jumpTo}
            />
          ) : null}

          <BsDocumentSlashPanel
            modelValue={slash.open}
            items={slash.items}
            activeIndex={slash.activeIndex}
            virtualReference={slash.reference}
            onChange={slash.setOpen}
            onSelect={(item) => slash.apply(item.id)}
            onHighlight={slash.setActiveIndex}
          />

          {!embedded ? (
            <BsDocumentBlockMenu
              modelValue={blockHandle.menuOpen}
              doc={editorState.doc}
              path={blockHandle.path}
              readonly={isReadonly}
              virtualReference={blockHandle.reference}
              blockLink={state.blockLink}
              shareIm={state.shareIm}
              blockImage={state.blockImage}
              refBlockSource={state.refBlockSource}
              editorRoot={bodyRef.current}
              shareTitle={state.header?.title ?? ''}
              onUpdateModelValue={blockHandle.setMenuOpen}
              onExecute={runBlockMenuCommands}
              onPickRefBlock={openRefBlockPickerForBlock}
            />
          ) : null}

          {!embedded ? (
            <BsDocumentFindReplace
              modelValue={findOpen}
              reference={findReference}
              focusKey={findFocusKey}
              state={editorState}
              controller={controller}
              readonly={isReadonly}
              onChange={setFindOpen}
              onMatchesChange={onFindMatchesChange}
              onLocate={locateFindSelection}
            />
          ) : null}

          {/* 右侧栏：评论与 AI 建议共用一个容器，顶部 tabs 切换 */}
          {!embedded && sidePanelTabs.length > 0 && sidePanelOpen ? (
            <BsDocumentSidePanel
              tabs={sidePanelTabs}
              active={sidePanelActive}
              onActiveChange={openSidePanelTab}
              onClose={closeSidePanel}
            >
              {sidePanelActive === SIDE_PANEL_COMMENTS && commentController && commentSnapshot ? (
                <BsDocumentCommentPanel
                  controller={commentController}
                  snapshot={commentSnapshot}
                  members={state.comments?.members}
                  readonly={isReadonly}
                  anchors={commentAnchors}
                  onLocate={locateComment}
                />
              ) : aiSuggestionController && aiSuggestionSnapshot ? (
                <BsDocumentAiSuggestionPanel
                  controller={aiSuggestionController}
                  snapshot={aiSuggestionSnapshot}
                  readonly={isReadonly}
                  anchors={aiSuggestionAnchors}
                  onLocate={locateAiSuggestion}
                />
              ) : null}
            </BsDocumentSidePanel>
          ) : null}

          {!embedded ? (
          <BsDocumentInsertPanel
            modelValue={insert.open}
            items={insert.insertItems}
            virtualReference={insert.reference}
            assetLoader={state.assetLibrary}
            onChange={insert.setOpen}
            onSelect={insert.onSelect}
            onTableSelect={insert.onTableSelect}
            onTemplateSelect={insert.onTemplateSelect}
            onAssetSelect={insert.onAssetSelect}
          />
          ) : null}

          {!embedded ? (
            <BsDocumentRefBlockPicker
              open={refBlockPickerOpen}
              port={state.refBlockSource}
              onOpenChange={handleRefBlockPickerOpenChange}
              onSelect={insertRefBlockNode}
            />
          ) : null}

          {!embedded ? (
            <BsDocumentTemplatePicker
              modelValue={slashTemplatePickerOpen}
              virtualReference={slash.reference}
              trigger="manual"
              onChange={setSlashTemplatePickerOpen}
              onSelect={insert.onTemplateSelect}
            />
          ) : null}
          {!embedded ? (
            <BsDocumentAssetLibraryPicker
              modelValue={slashAssetPickerOpen}
              virtualReference={slash.reference}
              trigger="manual"
              loader={state.assetLibrary}
              onChange={setSlashAssetPickerOpen}
              onSelect={insert.onAssetSelect}
            />
          ) : null}
          <BsDocumentSyncGroupDialog
            open={syncGroupDialogOpen}
            port={state.syncGroups}
            docId={state.docId}
            target={syncGroupTarget}
            onUpdateOpen={setSyncGroupDialogOpen}
            onBind={bindRootSyncGroup}
          />

          {!embedded ? (
          <BsDocumentLinkPopup
            modelValue={link.open}
            reference={link.reference}
            editing={link.editing}
            title={link.title}
            url={link.url}
            linkStyle={link.linkStyle}
            onChange={link.setOpen}
            onTitleChange={link.setTitle}
            onUrlChange={link.setUrl}
            onLinkStyleChange={link.setLinkStyle}
            onSave={link.save}
            onRemove={link.remove}
          />
          ) : null}

          {!embedded ? (
          <BsDocumentLinkBubble
            modelValue={link.bubbleOpen}
            reference={link.bubbleReference}
            readonly={isReadonly}
            linkStyle={link.bubbleLinkStyle}
            onChange={link.setBubbleOpen}
            onOpen={link.openBubbleLink}
            onEdit={link.editBubbleLink}
            onCopy={link.copyBubbleLink}
            onRemove={link.removeBubbleLink}
            onHover={link.setLinkBubbleHovered}
            onSetStyle={link.setBubbleLinkStyle}
          />
          ) : null}
        </div>
      </BsDocumentEditorContext.Provider>
    )
  },
)

export default BsDocumentEditor
