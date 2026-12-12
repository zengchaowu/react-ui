import type { NodeViewProps } from '@zengchaowu/ui-shared-rich-text-react'
import type { BsDocumentImageUpload } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import BsDocumentImageNodeView from './BsDocumentImageNodeView'

/** 图片节点 UI 在组件库，上传链路由宿主注入。 */
export function createBsDocumentImageNodeView(deps: { uploadImage: BsDocumentImageUpload }) {
  return function BsDocumentImageNodeViewHost(props: NodeViewProps) {
    return <BsDocumentImageNodeView {...props} uploadImage={deps.uploadImage} />
  }
}
