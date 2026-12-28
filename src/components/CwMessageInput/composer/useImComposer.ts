/**
 * 输入框内核的 React 绑定。
 *
 * 编辑语义在 `@zengchaowu/shared` 的文档内核与 `createImComposer` 里，
 * 键盘 / 输入法 / 剪贴板接管在 `@zengchaowu/ui-shared` 的 `createDocEditorInput` 里，
 * 选区投影与指针手势在 `createDocSelectionSync` 里；
 * 这里只负责把它们绑成 React 的 ref / state 与生命周期，并向宿主暴露命令。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createImComposer } from '@zengchaowu/shared/functions/im/createImComposer'
import type { ImComposer } from '@zengchaowu/shared/functions/im/createImComposer'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocDocument, DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { createDocEditorInput } from '@zengchaowu/ui-shared/components/BsDocumentEditor/input/createDocEditorInput'
import { createDocSelectionSync } from '@zengchaowu/ui-shared/components/BsDocumentEditor/input/docSelectionSync'
import { docCaretMetrics, type DocCaretRect } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomCaret'
import {
  focusComposerRoot,
  syncComposerKeyboardPolicy,
} from '@zengchaowu/ui-shared/components/CwMessageInput/functions/composerKeyboardPolicy'
import { getEmojionePngUrl } from '@zengchaowu/ui-shared/utils/emojioneEmoji'
import type {
  CwMessageInputFileRef,
  CwMessageInputFileRefInput,
} from '@zengchaowu/ui-shared/components/CwMessageInput/types'
import { registerCwImComposerAtomViews } from './registerAtomViews'
import type { CwImComposerMentionProfile } from './context'
import type {
  CwComposerFocusPosition,
  CwMessageInputEditorHandle,
} from '../types'

/** 输入框绑定选项 */
export interface UseImComposerOptions {
  /** 初始 wire HTML */
  modelValue: () => string
  /** 禁用态 */
  disabled: () => boolean
  /** 抑制系统输入法（移动端表情面板） */
  suppressVirtualKeyboard: () => boolean
  /** 输入区滚动容器（`overflow-y: auto`）：光标越界时由它滚动 */
  scrollRef: () => HTMLElement | null
  /** EmojiOne 资源根 */
  publicAssetBaseUrl: string
  /** 占位文案 */
  placeholder: string
  /** 删除 chip 的 aria-label */
  removeAriaLabel: string
  /** 按 uid 解析提及资料 */
  resolveMentionProfile: (uid: string) => CwImComposerMentionProfile
  /** 该 uid 是否仍在成员池 */
  isMentionInScope: (uid: string) => boolean
  /** 正文变化（文档本身变了） */
  onDocChange: () => void
  /** 光标 / 选区变化 */
  onSelectionChange: () => void
  /** 回车提交 */
  onEnter: () => void
  /** 聚焦 / 失焦 */
  onFocus: () => void
  onBlur: () => void
  /** 内联图片预览 / 删除 */
  onImagePreview: (previewSrc: string) => void
  onImageRemove: (previewSrc: string) => void
}

/**
 * 创建输入框绑定。
 *
 * @param options 宿主回调与能力注入
 */
export function useImComposer(options: UseImComposerOptions) {
  registerCwImComposerAtomViews()

  /** 回调与注入值每帧都可能变，内核里统一从这里取最新一份 */
  const latest = useRef(options)
  latest.current = options

  const rootRef = useRef<HTMLDivElement | null>(null)
  const composingKeyRef = useRef<string | null>(null)

  const [composer] = useState<ImComposer>(() =>
    createImComposer({
      html: options.modelValue(),
      isReadonly: () => latest.current.disabled(),
      resolveEmojiPngUrl: (glyph) =>
        getEmojionePngUrl(glyph, latest.current.publicAssetBaseUrl || undefined),
    }),
  )

  const [state, setState] = useState<DocEditorState>(() => composer.getState())
  const stateRef = useRef(state)
  stateRef.current = state

  /** 强制重挂某个块：浏览器直接改过 DOM 后用 */
  const [blockEpoch, setBlockEpoch] = useState<Record<string, number>>({})
  const blockEpochRef = useRef(blockEpoch)
  blockEpochRef.current = blockEpoch

  /** 是否正在拖选：拖选期间不投影选区 */
  const [selecting, setSelecting] = useState(false)
  const selectingRef = useRef(selecting)
  selectingRef.current = selecting

  /** 正文 / 选区变化订阅 */
  const changeListenersRef = useRef(new Set<(change: 'doc' | 'selection') => void>())

  function blockRenderKey(path: readonly number[]): string {
    const key = docPathKey(path)
    return `${key}#${blockEpochRef.current[key] ?? 0}`
  }

  const refreshBlock = useCallback((path: readonly number[]) => {
    const key = docPathKey(path)
    setBlockEpoch((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }))
  }, [])

  const [input] = useState(() =>
    createDocEditorInput({
      root: () => rootRef.current,
      state: () => stateRef.current,
      controller: composer.controller,
      readonly: () => latest.current.disabled(),
      composingKey: () => composingKeyRef.current,
      setComposingKey: (key) => {
        composingKeyRef.current = key
      },
      afterRender: (run) => {
        requestAnimationFrame(run)
      },
      refreshBlock,
      handleEnter: () => {
        latest.current.onEnter()
        return true
      },
    }),
  )

  /** 选区投影与指针手势：与文档编辑器共用同一份编排 */
  const [sync] = useState(() =>
    createDocSelectionSync({
      getBody: () => rootRef.current,
      getScroll: () => latest.current.scrollRef(),
      getState: () => stateRef.current,
      isReadonly: () => latest.current.disabled(),
      execute: (command) => composer.controller.execute(command),
      input: {
        beginPointerGesture: () => input.beginPointerGesture(),
        commitSelectionFromDom: () => input.commitSelectionFromDom(),
        syncPointerGestureSelection: () => input.syncPointerGestureSelection(),
        selectPointerRange: (anchor, pointer) => input.selectPointerRange(anchor, pointer),
        syncSelectionToDom: (onMeasured) => input.syncSelectionToDom(onMeasured),
        clearEdgeCaretOnBlur: () => input.clearEdgeCaretOnBlur(),
        onBodyPointerDown: (event) => input.onBodyPointerDown(event),
      },
      afterRender: (run) => {
        requestAnimationFrame(run)
      },
      onFocusChange: (focused) => {
        if (focused) latest.current.onFocus()
        else latest.current.onBlur()
      },
      onSelectingChange: setSelecting,
      onSelectEnd: () => latest.current.onSelectionChange(),
    }),
  )

  useEffect(() => {
    return composer.subscribe((next, previous) => {
      stateRef.current = next
      setState(next)
      const docChanged = next.doc !== previous.doc
      if (docChanged) latest.current.onDocChange()
      for (const listener of changeListenersRef.current) {
        listener(docChanged ? 'doc' : 'selection')
      }
    })
  }, [composer])

  useEffect(() => {
    sync.attach()
    syncComposerKeyboardPolicy(rootRef.current, latest.current.suppressVirtualKeyboard())
    return () => sync.destroy()
  }, [sync])

  /**
   * 状态一变就把选区投影回 DOM。
   *
   * 拖选期间不能写（会把用户刚拖出来的范围改掉），输入法合成期间由浏览器自己管光标。
   */
  useEffect(() => {
    if (selecting || composingKeyRef.current) return
    const id = requestAnimationFrame(() => {
      sync.projectSelection()
      latest.current.onSelectionChange()
    })
    return () => cancelAnimationFrame(id)
  }, [selecting, state, sync])

  useEffect(() => {
    syncComposerKeyboardPolicy(rootRef.current, options.suppressVirtualKeyboard())
  }, [options.suppressVirtualKeyboard])

  useEffect(() => {
    return () => {
      composer.destroy()
      changeListenersRef.current.clear()
    }
  }, [composer])

  // ---- 光标 / 焦点 ----
  function projectSoon(): void {
    requestAnimationFrame(() => sync.projectSelection())
  }

  function focus(position: CwComposerFocusPosition = 'end'): void {
    if (latest.current.disabled()) return
    focusComposerRoot(rootRef.current, latest.current.suppressVirtualKeyboard())
    if (position === 'start') {
      composer.controller.execute({
        type: 'setSelection',
        selection: { anchor: { path: [0], offset: 0 }, head: { path: [0], offset: 0 } },
      })
    } else if (position === 'end') {
      composer.moveCaretToEnd()
    }
    projectSoon()
  }

  function blur(): void {
    rootRef.current?.blur()
  }

  /** 当前光标矩形（提及面板定位用）；DOM 还没渲染好时返回 null */
  function caretRect(): DocCaretRect | null {
    return docCaretMetrics(rootRef.current, stateRef.current.selection)
  }

  // ---- 内容读写 ----
  function getHtml(): string {
    return composer.getHtml()
  }

  function getPlainText(): string {
    return composer.getPlainText()
  }

  function getFileRefs(): CwMessageInputFileRef[] {
    return composer.getFileRefs().map((ref) => ({
      id: ref.id,
      path: ref.path,
      ...(ref.label ? { label: ref.label } : {}),
      ...(ref.lines ? { lines: ref.lines } : {}),
      ...(ref.isDirectory ? { isDirectory: true } : {}),
      ...(ref.refKind ? { kind: ref.refKind } : {}),
      ...(ref.icon ? { icon: ref.icon } : {}),
    }))
  }

  function insertFileRef(ref: CwMessageInputFileRefInput): void {
    if (latest.current.disabled()) return
    composer.insertFileRef(ref)
  }

  function insertText(text: string): void {
    if (!text || latest.current.disabled()) return
    focusComposerRoot(rootRef.current, latest.current.suppressVirtualKeyboard())
    composer.insertText(text)
    projectSoon()
  }

  function setHtml(html: string): void {
    composer.setHtml(html)
    projectSoon()
  }

  function setDocument(doc: DocDocument): void {
    composer.controller.resetDocument(doc, {
      anchor: { path: [0], offset: 0 },
      head: { path: [0], offset: 0 },
    })
    projectSoon()
  }

  function clear(): void {
    composer.clear()
    projectSoon()
  }

  const handle: CwMessageInputEditorHandle = {
    get root() {
      return rootRef.current
    },
    focus,
    blur,
    getHtml,
    getPlainText,
    isEmpty: () => composer.isEmpty(),
    setHtml,
    setDocument,
    insertText,
    insertNodes: (nodes) => composer.insertInline(nodes),
    subscribe: (listener) => {
      changeListenersRef.current.add(listener)
      return () => changeListenersRef.current.delete(listener)
    },
  }

  return {
    composer,
    state,
    rootRef,
    input,
    sync,
    handle,
    selecting,
    composingKeyRef,
    blockRenderKey,
    focus,
    blur,
    caretRect,
    getHtml,
    getPlainText,
    getFileRefs,
    insertFileRef,
    insertText,
    setHtml,
    setDocument,
    clear,
  }
}
