import type { Node } from '@zengchaowu/ui-shared-rich-text/core'
import { ReactNodeViewRenderer } from '@zengchaowu/ui-shared-rich-text-react'
import BsDocumentTaskItemNodeView from './BsDocumentTaskItemNodeView'

/** 由宿主注入 TaskItem，组件库只接管 NodeView，不新增 TipTap 运行时依赖。 */
export function createBsDocumentTaskItemExtension(deps: { taskItem: Node }) {
  return deps.taskItem.extend({
    addNodeView() {
      return ReactNodeViewRenderer(BsDocumentTaskItemNodeView)
    },
  }).configure({ nested: true })
}
