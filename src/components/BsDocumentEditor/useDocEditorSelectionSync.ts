/**
 * 选区投影与指针手势（React 绑定）。
 *
 * 编排逻辑（焦点归属、表格界面排除、投影时机、页面级指针监听）都在 ui-shared 的
 * `input/docSelectionSync` 里，这里只提供 ref 取值、焦点 / 拖选状态写回与「下一帧」。
 */
import { useEffect, useRef, useState } from 'react'
import type { FocusEvent as ReactFocusEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import {
  createDocSelectionSync,
  type DocSelectionSyncController,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/input/docSelectionSync'
import type { useDocEditorInput } from './useDocEditorInput'

/** 选区同步依赖 */
export interface DocEditorSelectionSyncOptions {
  bodyRef: { current: HTMLElement | null }
  /** 正文外层滚动容器：光标越界时由它负责滚动 */
  scrollRef: { current: HTMLElement | null }
  state: DocEditorState
  readonly: boolean
  input: ReturnType<typeof useDocEditorInput>
  execute: (command: DocEditorCommand) => void
  /** 拖选收尾完成：选区浮层（评论气泡）据此重新定位 */
  onSelectEnd?: () => void
}

/** 选区投影：焦点状态、指针手势、光标滚动 */
export function useDocEditorSelectionSync(options: DocEditorSelectionSyncOptions) {
  const { bodyRef, scrollRef, input } = options
  const [bodyFocused, setBodyFocused] = useState(false)
  /** 是否正在拖选：拖选期间图片只显示高亮边框，隐藏手柄与上方工具条 */
  const [selecting, setSelecting] = useState(false)

  // 控制器只建一次，回调里通过 ref 取最新一次渲染的依赖
  const latest = useRef(options)
  latest.current = options

  const [sync] = useState<DocSelectionSyncController>(() =>
    createDocSelectionSync({
      getBody: () => latest.current.bodyRef.current,
      getScroll: () => latest.current.scrollRef.current,
      getState: () => latest.current.state,
      isReadonly: () => latest.current.readonly,
      execute: (command) => latest.current.execute(command),
      input: {
        beginPointerGesture: () => latest.current.input.beginPointerGesture(),
        commitSelectionFromDom: () => latest.current.input.commitSelectionFromDom(),
        syncPointerGestureSelection: () => latest.current.input.syncPointerGestureSelection(),
        selectPointerRange: (anchor, pointer) =>
          latest.current.input.selectPointerRange(anchor, pointer),
        syncSelectionToDom: (onMeasured) => latest.current.input.syncSelectionToDom(onMeasured),
        clearEdgeCaretOnBlur: () => latest.current.input.clearEdgeCaretOnBlur(),
        onBodyPointerDown: (event) => latest.current.input.onBodyPointerDown(event),
      },
      afterRender: (run) => {
        requestAnimationFrame(run)
      },
      onFocusChange: setBodyFocused,
      onSelectingChange: setSelecting,
      onSelectEnd: () => latest.current.onSelectEnd?.(),
    }),
  )

  useEffect(() => {
    sync.attach()
    return sync.destroy
  }, [sync])

  return {
    bodyFocused,
    selecting,
    isSelecting: sync.isSelecting,
    isNestedTarget: sync.isNestedTarget,
    projectSelection: sync.projectSelection,
    syncSelectionToDom: sync.syncSelectionToDom,
    scrollCaretIntoView: sync.scrollCaretIntoView,
    onBodyFocus: (event: ReactFocusEvent<HTMLElement>) => sync.onBodyFocusIn(event.nativeEvent),
    onBodyBlur: (event: ReactFocusEvent<HTMLElement>) => sync.onBodyFocusOut(event.nativeEvent),
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      sync.onPointerDown(event.nativeEvent)
    },
    focusBodyStart: sync.focusBodyStart,
    beginPointerGestureAt: sync.beginPointerGestureAt,
    cancelPointerGesture: sync.cancelPointerGesture,
  }
}
