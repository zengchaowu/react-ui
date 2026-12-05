import type { PageDocument, ProjectDocument } from '@zengchaowu/page-dsl'
import {
  PAGE_DSL_VERSION,
  PROJECT_DSL_VERSION,
  cloneProject,
  ensurePageId,
  findPage,
  getComponentDefinition,
  validatePageDocument,
} from '@zengchaowu/page-dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

/** `useDesignerDocumentCommands` 的注入项 */
export interface UseDesignerDocumentCommandsDeps {
  /** 只读：导入直接拒绝 */
  readonly: boolean
  /** 项目文档引用（原地修改） */
  projectRef: { current: ProjectDocument }
  /** 记录一步（不触发重渲染） */
  commit: (label: string, apply: () => void) => void
  /** 写入选中 id */
  setSelectedId: (id: string | null) => void
  /** 清空节点剪贴板 */
  clearClipboard: () => void
  /** 轻提示 */
  flashToast: (text: string, kind?: 'ok' | 'warn') => void
  /** 重渲染 + 持久化通知 */
  onChange: () => void
}

/** 宿主集成命令：读取项目、导入单页文档、整体替换项目 */
export interface DesignerDocumentCommands {
  getProject: () => ProjectDocument
  applyPageDocument: (page: PageDocument, opts?: { title?: string }) => boolean
  replaceProject: (next: ProjectDocument) => boolean
}

/**
 * 设计器宿主集成命令（对应 Vue 版 defineExpose）
 *
 * 供 AI 助手 / 外部编辑器把生成结果灌进当前项目，导入前统一走 DSL 校验。
 *
 * @param deps 注入项：项目引用、历史提交与提示能力
 * @returns getProject / applyPageDocument / replaceProject
 */
export function useDesignerDocumentCommands(
  deps: UseDesignerDocumentCommandsDeps,
): DesignerDocumentCommands {
  const t = useCwText()

  /** 应用单页文档到当前页（AI 助手生成结果） */
  function applyPageDocument(next: PageDocument, opts?: { title?: string }): boolean {
    if (deps.readonly) return false
    if (validatePageDocument(next, { getDefinition: getComponentDefinition }).length > 0) {
      return false
    }
    const target = findPage(deps.projectRef.current, deps.projectRef.current.activePageId)
    if (!target) return false
    deps.commit(t('designer.shell.commitAiPage'), () => {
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
    deps.setSelectedId(null)
    deps.onChange()
    deps.flashToast(t('designer.shell.toastAppliedPage'))
    return true
  }

  /** 整体替换项目文档 */
  function replaceProject(next: ProjectDocument): boolean {
    if (deps.readonly) return false
    if (!next || next.version !== PROJECT_DSL_VERSION) return false
    if (!Array.isArray(next.pages) || next.pages.length === 0) return false
    if (next.pages.some((p) => validatePageDocument(p).length > 0)) return false
    deps.commit(t('designer.shell.commitAiProject'), () => {
      const current = deps.projectRef.current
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
    deps.setSelectedId(null)
    deps.clearClipboard()
    deps.onChange()
    deps.flashToast(t('designer.shell.toastAppliedProject'))
    return true
  }

  /** 读取项目深拷贝（宿主持久化用） */
  function getProject(): ProjectDocument {
    return cloneProject(deps.projectRef.current)
  }

  return { getProject, applyPageDocument, replaceProject }
}