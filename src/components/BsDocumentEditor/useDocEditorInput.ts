/**
 * 正文输入接管的 React 绑定。
 *
 * 键盘、输入法、剪贴板与拖放的状态机都在 `@zengchaowu/ui-shared` 的
 * `createDocEditorInput` 里，这里只把 ref / rAF 绑成取值函数，并把 React 合成事件
 * 还原成原生事件：vue-ui 与 react-ui 共用同一份实现，修一次两端都生效。
 */
import { useRef } from 'react'
import type {
  ClipboardEvent as ReactClipboardEvent,
  DragEvent as ReactDragEvent,
  MutableRefObject,
} from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { BsDocumentImageUpload } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { createDocEditorInput } from '@zengchaowu/ui-shared/components/BsDocumentEditor/input/createDocEditorInput'

/** 输入接管的依赖 */
export interface DocEditorInputOptions {
  bodyRef: MutableRefObject<HTMLElement | null>
  controller: DocEditorController
  /** 当前状态快照 */
  state: DocEditorState
  readonly: boolean
  /** 当前正在输入法合成的块路径 key */
  composingKey: MutableRefObject<string | null>
  /** 强制重挂某个块：浏览器直接改过 DOM 后用它把 DOM 拉回模型 */
  refreshBlock?: (path: readonly number[]) => void
  /** 图片上传：粘贴 / 拖入图片时由宿主完成上传 */
  uploadImage?: BsDocumentImageUpload
}

/** 输入接管 hook：把 React 的 ref 注入给共用的输入内核 */
export function useDocEditorInput(options: DocEditorInputOptions) {
  // 内核里延迟到下一帧执行的选区投影要读最新状态，不能吃本次渲染闭包里的快照
  const stateRef = useRef(options.state)
  stateRef.current = options.state
  const kernel = createDocEditorInput({
    root: () => options.bodyRef.current,
    state: () => stateRef.current,
    controller: options.controller,
    readonly: () => options.readonly,
    composingKey: () => options.composingKey.current,
    setComposingKey: (key) => {
      options.composingKey.current = key
    },
    afterRender: (run) => {
      requestAnimationFrame(run)
    },
    refreshBlock: options.refreshBlock,
    uploadImage: () => options.uploadImage,
  })
  return {
    ...kernel,
    onPaste: (event: ReactClipboardEvent<HTMLElement>) => kernel.onPaste(event.nativeEvent),
    onCopy: (event: ReactClipboardEvent<HTMLElement>) => kernel.onCopy(event.nativeEvent, false),
    onCut: (event: ReactClipboardEvent<HTMLElement>) => kernel.onCopy(event.nativeEvent, true),
    onDrop: (event: ReactDragEvent<HTMLElement>) => kernel.onDrop(event.nativeEvent),
  }
}
