import type {
  HandlerDefinition,
  JsonValue,
  LayerNode,
  PageDocument,
  ProjectDocument,
} from '@zengchaowu/page-dsl'
import { addEmptyPage, findPage, findPageNode } from '@zengchaowu/page-dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

/** `useDesignerPageActions` 的注入项 */
export interface UseDesignerPageActionsDeps {
  /** 只读：所有写操作直接忽略 */
  readonly: boolean
  /** 项目文档引用（原地修改） */
  projectRef: { current: ProjectDocument }
  /** 读取当前页面（project 的镜像对象） */
  getDocument: () => PageDocument
  /** 记录一步（不触发重渲染） */
  commit: (label: string, apply: () => void) => void
  /** 记录一步并触发重渲染 + 持久化通知 */
  applyChange: (label: string, apply: () => void) => void
  /** 读取当前选中 id */
  getSelectedId: () => string | null
  /** 写入选中 id */
  setSelectedId: (id: string | null) => void
  /** 清空节点剪贴板 */
  clearClipboard: () => void
  /** 轻提示 */
  flashToast: (text: string, kind?: 'ok' | 'warn') => void
  /** 重渲染 + 持久化通知 */
  onChange: () => void
}

/** 页面级操作：页签切换 / 增删 / 重命名 / 页面级 DSL 配置 */
export interface DesignerPageActions {
  switchToPage: (pageId: string) => void
  addPage: () => void
  deletePage: (pageId: string) => void
  renamePage: (pageId: string, newTitle: string) => void
  renamePageInteractive: (pageId: string) => void
  updatePageState: (next: Record<string, JsonValue>) => void
  updatePageHandlers: (next: HandlerDefinition[]) => void
  updatePageLayers: (next: LayerNode[]) => void
}

/**
 * 设计器页面级操作与页面级 DSL 配置写入
 *
 * 页面对象是 project.pages 的镜像，写 page.state / handlers / layers 时必须两边同步。
 *
 * @param deps 注入项：项目引用、历史提交与提示能力
 * @returns 页签操作与页面级配置写入
 */
export function useDesignerPageActions(deps: UseDesignerPageActionsDeps): DesignerPageActions {
  const t = useCwText()

  function switchToPage(pageId: string): void {
    if (pageId === deps.projectRef.current.activePageId) return
    deps.setSelectedId(null)
    deps.clearClipboard()
    deps.projectRef.current.activePageId = pageId
    deps.onChange()
  }

  function addPage(): void {
    if (deps.readonly) return
    const title = t('designer.shell.newPage', { index: deps.projectRef.current.pages.length + 1 })
    deps.commit(t('designer.shell.commitAddPage'), () => {
      const created = addEmptyPage(deps.projectRef.current, title)
      deps.projectRef.current.activePageId = created.id!
    })
    deps.setSelectedId(null)
    deps.clearClipboard()
    deps.onChange()
    deps.flashToast(t('designer.shell.pageAdded', { title }))
  }

  function deletePage(pageId: string): void {
    if (deps.readonly) return
    const current = deps.projectRef.current
    if (current.pages.length <= 1) {
      deps.flashToast(t('designer.shell.keepOnePage'), 'warn')
      return
    }
    const idx = current.pages.findIndex((p) => p.id === pageId)
    if (idx < 0) return
    const title = current.pages[idx].title ?? t('designer.shell.page')
    deps.commit(t('designer.shell.commitDeletePage'), () => {
      current.pages.splice(idx, 1)
      if (current.activePageId === pageId) {
        // 切到相邻页面
        const nextIdx = Math.min(idx, current.pages.length - 1)
        current.activePageId = current.pages[nextIdx].id!
        deps.setSelectedId(null)
        deps.clearClipboard()
      }
    })
    deps.onChange()
    deps.flashToast(t('designer.shell.pageDeleted', { title }))
  }

  function renamePage(pageId: string, newTitle: string): void {
    if (deps.readonly) return
    const target = findPage(deps.projectRef.current, pageId)
    if (!target) return
    deps.applyChange(t('designer.shell.commitRenamePage'), () => {
      target.title = newTitle.trim() || t('designer.shell.untitledPage')
    })
  }

  function renamePageInteractive(pageId: string): void {
    const target = findPage(deps.projectRef.current, pageId)
    if (!target) return
    const nextTitle = window.prompt(t('designer.shell.renamePage'), target.title ?? '')
    if (nextTitle) renamePage(pageId, nextTitle)
  }

  function activePage(): PageDocument | null {
    return findPage(deps.projectRef.current, deps.projectRef.current.activePageId)
  }

  function updatePageState(next: Record<string, JsonValue>): void {
    if (deps.readonly) return
    const target = activePage()
    if (!target) return
    deps.applyChange(t('designer.shell.commitPageState'), () => {
      target.state = next
      deps.getDocument().state = next
    })
  }

  function updatePageHandlers(next: HandlerDefinition[]): void {
    if (deps.readonly) return
    const target = activePage()
    if (!target) return
    deps.applyChange(t('designer.shell.commitPageHandlers'), () => {
      target.handlers = next
      deps.getDocument().handlers = next
    })
  }

  function updatePageLayers(next: LayerNode[]): void {
    if (deps.readonly) return
    const target = activePage()
    if (!target) return
    deps.applyChange(t('designer.shell.commitPageLayers'), () => {
      target.layers = next
      deps.getDocument().layers = next
    })
    // 选中的层/节点可能已被删除
    const selectedId = deps.getSelectedId()
    if (selectedId && !findPageNode(deps.getDocument(), selectedId)) {
      deps.setSelectedId(null)
    }
  }

  return {
    switchToPage,
    addPage,
    deletePage,
    renamePage,
    renamePageInteractive,
    updatePageState,
    updatePageHandlers,
    updatePageLayers,
  }
}