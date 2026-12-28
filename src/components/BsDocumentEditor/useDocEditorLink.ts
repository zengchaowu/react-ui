/**
 * 文档链接（React 绑定）。
 *
 * 弹窗与气泡的全部状态和动作都在 ui-shared 的 `link/docLinkController` 里，
 * 这里只做三件事：订阅快照映射成 state、把结果提示翻成当前语言的提示条、卸载时退订。
 */
import { useEffect, useRef, useState } from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorPlugin } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import {
  readDocLinkBubbleStyle,
  readDocLinkSelection,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/link/docLink'
import {
  createDocLinkController,
  type DocLinkController,
  type DocLinkNotice,
  type DocLinkSnapshot,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/link/docLinkController'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

/** 链接交互依赖 */
export interface DocEditorLinkOptions {
  controller: DocEditorController
  state: DocEditorState
  readonly: boolean
}

/** 链接弹窗与气泡状态 */
export function useDocEditorLink(options: DocEditorLinkOptions) {
  const t = useCommonDocEditorText()
  /** 控制器只建一次：它自己持有气泡定时器与弹窗状态 */
  const latest = useRef(options)
  latest.current = options
  const latestText = useRef(t)
  latestText.current = t

  const controllerRef = useRef<DocLinkController | null>(null)
  if (!controllerRef.current) {
    controllerRef.current = createDocLinkController({
      getController: () => latest.current.controller,
      getState: () => latest.current.state,
      isReadonly: () => latest.current.readonly,
      notify: (notice: DocLinkNotice) => {
        const text = latestText.current
        if (notice === 'removed') showMessage(text('commonDocEditor.linkRemoved'), 'success')
        else if (notice === 'copied') showMessage(text('commonDocEditor.linkCopied'), 'success')
        else showMessage(text('commonDocEditor.linkCopyFailed'), 'error')
      },
    })
  }
  const controller = controllerRef.current

  const [snapshot, setSnapshot] = useState<DocLinkSnapshot>(() => controller.getSnapshot())
  useEffect(() => controller.subscribe(setSnapshot), [controller])

  const info = readDocLinkSelection(options.state.doc, options.state.selection)
  const bubbleLinkStyle = readDocLinkBubbleStyle(
    options.state.doc,
    options.state.selection,
    snapshot.bubbleAnchor,
  )

  /** 插件形态：正文上悬停链接时展开气泡（纯展示，不消费事件） */
  const plugin: DocEditorPlugin = controller.plugin

  return {
    plugin,
    open: snapshot.open,
    editing: snapshot.editing,
    title: snapshot.title,
    url: snapshot.url,
    linkStyle: snapshot.linkStyle,
    reference: snapshot.reference,
    bubbleOpen: snapshot.bubbleOpen,
    bubbleReference: snapshot.bubbleReference,
    bubbleLinkStyle,
    linkActive: info.linkActive,
    canCreateLink: info.canCreateLink,
    setOpen: controller.setOpen,
    setTitle: controller.setTitle,
    setUrl: controller.setUrl,
    setLinkStyle: controller.setLinkStyle,
    setBubbleOpen: controller.setBubbleOpen,
    openEditor: controller.openEditor,
    editBubbleLink: controller.editBubbleLink,
    save: controller.save,
    remove: controller.remove,
    removeBubbleLink: controller.removeBubbleLink,
    setBubbleLinkStyle: controller.setBubbleLinkStyle,
    setLinkBubbleHovered: controller.setBubbleHovered,
    openBubbleLink: controller.openBubbleLink,
    copyBubbleLink: controller.copyBubbleLink,
  }
}
