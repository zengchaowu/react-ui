import type { PageDocument, ProjectDocument } from '@zengchaowu/page-dsl'
import { PROJECT_DSL_VERSION, ensurePageId } from '@zengchaowu/page-dsl'

/** `createEmptyProject` 的注入项：项目 / 页面标题由调用方按当前语言注入 */
export interface CreateEmptyProjectDeps {
  /** 单页模板（缺省时用空 CwFlex 页面） */
  template?: PageDocument
  /** 项目名 */
  projectName?: string
  /** 空页面标题 */
  pageTitle?: string
}

/**
 * 创建一个只含单页的项目文档（多页模式的兜底 / 单页模式的包装）
 *
 * @param deps 注入项：模板与标题文案
 * @returns 合法的 ProjectDocument
 */
export function createEmptyProject(deps: CreateEmptyProjectDeps = {}): ProjectDocument {
  return {
    version: PROJECT_DSL_VERSION,
    id: 'single-page-project',
    name: deps.projectName ?? '',
    pages: [
      ensurePageId(
        JSON.parse(
          JSON.stringify(
            deps.template ?? {
              version: 'page-dsl-v1' as const,
              id: 'empty',
              title: deps.pageTitle ?? '',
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