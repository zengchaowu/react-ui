/**
 * 正文的输入接管：键盘、输入法、剪贴板与拖放。
 *
 * 所有编辑语义都在 `@zengchaowu/shared` 的文档内核里，这里只做三件事：
 * 把 DOM 事件翻译成数据化命令、把剪贴板内容转成文档节点、把输入法合成结果写回模型。
 */
import { useRef } from 'react'
import type {
  ClipboardEvent as ReactClipboardEvent,
  DragEvent as ReactDragEvent,
  MutableRefObject,
  PointerEvent as ReactPointerEvent,
} from 'react'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type {
  DocNode,
  DocPoint,
  DocSelection,
} from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  docInlineText,
  getDocNode,
  isDocAtomLeaf,
  isDocTextBlock,
} from '@zengchaowu/shared/functions/editor/doc/docTree'
import { normalizeDocSelection } from '@zengchaowu/shared/functions/editor/doc/docSelection'
import { resolveDocVerticalAtomPoint } from '@zengchaowu/shared/functions/editor/doc/docNavigation'
import {
  compareDocPoints,
  docBlockLength,
  docEditablePointNear,
  docPointAtEnd,
  isSameDocPoint,
} from '@zengchaowu/shared/functions/editor/doc/docPoint'
import {
  parseDocClipboard,
  serializeDocSelection,
} from '@zengchaowu/shared/functions/editor/doc/docClipboard'
import {
  applyDocCompositionCommit,
  isDuplicateDocCompositionInput,
  resolveDocCompositionCommit,
  type DocCompositionState,
} from '@zengchaowu/shared/functions/editor/doc/docComposition'
import { DOC_IMAGE_NODE } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type {
  BsDocumentImageUpload,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import type { DocEditorPlugin } from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import {
  readDomDocSelection,
  writeDomDocSelection,
  findDocBlockElement,
  docPathKey,
  docPointAtClientPosition,
  docPointAtRightEdge,
  docPointFromVerticalStep,
  clearEdgeCaret,
  showEdgeCaret,
  isAtomOnlyBlockEndPoint,
} from './useDocEditorDom'

/** 翻页键一次跨过的视觉行数 */
const PAGE_STEP_LINES = 10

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

/**
 * 是否在输入框 / 文本域里：表格单元格编辑不归正文接管。
 *
 * 不能只看 `isContentEditable === false`：整篇选中（Ctrl+A）后浏览器的 copy / cut / paste
 * 事件 target 会报成 body 这类正文之外的节点，那样快捷键复制会被浏览器原生接管，
 * 剪贴板里是带 `<html><body>` 包装的原生 HTML，粘回来多段会被并成一行、首尾多空格。
 */
function isFormTarget(target: EventTarget | null, body: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return true
  // 正文根及其内部节点（含整篇选中时 target 报成 body / 其祖先）都算正文
  if (body && (target === body || body.contains(target) || target.contains(body))) return false
  return target.isContentEditable === false
}

function isSameSelection(a: DocSelection, b: DocSelection): boolean {
  return isSameDocPoint(a.anchor, b.anchor) && isSameDocPoint(a.head, b.head)
    && (a.anchor.affinity ?? 'downstream') === (b.anchor.affinity ?? 'downstream')
    && (a.head.affinity ?? 'downstream') === (b.head.affinity ?? 'downstream')
}

/** 正文块内的纯文本：文字照抄、atom 记一个占位符，用输入法合成后的差异比对 */
function readBlockText(element: HTMLElement): string {
  let text = ''
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? ''
      return
    }
    if (node instanceof HTMLElement && node.hasAttribute('data-doc-atom')) {
      text += '\uFFFC'
      return
    }
    for (const child of Array.from(node.childNodes)) walk(child)
  }
  walk(element)
  return text
}

/**
 * 输入接管 hook。
 *
 * 返回的事件处理函数由根组件绑定到正文容器上；每次渲染重新生成，
 * 因此永远读到最新的文档状态，不需要额外同步 ref。
 */
export function useDocEditorInput(options: DocEditorInputOptions) {
  const { bodyRef, controller, state, readonly, composingKey } = options
  const doc = state.doc
  const selection = state.selection
  /**
   * 本次指针手势的落点已经由 `onBodyPointerDown` 决定（点在正文尾部空白处）。
   *
   * 那时 DOM 光标落在正文根上，读回来只能得到「文档开头」，
   * 所以本次 pointerup 不再采纳 DOM 选区。
   */
  const pointerIntentConsumedRef = useRef(false)

  /** 折叠光标落在图片 / 表格 / 分割线上时挪到相邻的文字块 */
  function resolveEditableSelection(next: DocSelection): DocSelection {
    if (!isSameDocPoint(next.anchor, next.head)) return next
    const node = getDocNode(doc, next.head.path)
    if (!node || isDocTextBlock(node) || (node.content?.length ?? 0)) return next
    const near = docEditablePointNear(doc, next.head.path)
    return near ? { anchor: near, head: near } : next
  }

  /** 把模型选区写回 DOM：每次编辑后让浏览器光标跟上 */
  function syncSelectionToDom(): void {
    if (readonly) return
    const root = bodyRef.current
    if (!root) return
    // 焦点不在正文里（在工具栏、弹窗或表格单元格输入框里）时不要抢选区
    const active = document.activeElement
    if (!active || !root.contains(active)) return
    if (active instanceof HTMLElement && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      return
    }
    writeDomDocSelection(root, selection)
    const current = selection
    const collapsed = isSameDocPoint(current.anchor, current.head)
    // 折叠光标的视觉归属完全由选区亲和性 / 仅 atom 块尾决定，不再依赖指针阶段临时状态
    if (collapsed && current.head.affinity === 'upstream') {
      showEdgeCaret(root, current.head)
    } else if (collapsed && isAtomOnlyBlockEndPoint(root, current.head)) {
      showEdgeCaret(root, current.head)
    } else {
      clearEdgeCaret(root)
    }
  }

  /** 清除行尾视觉光标（失焦 / 新指针手势时调用） */
  function clearLineEndCaret(): void {
    clearEdgeCaret(bodyRef.current)
  }

  /**
   * 采纳 DOM 选区。
   *
   * 这是唯一的「DOM 光标 → 模型选区」入口，且只能在指针手势里调用
   * （点击 / 拖选 / 双击选词松手之后）：其它时刻 DOM 光标只是模型选区的投影，
   * 反过来读它只会把过期位置写回模型 —— 那正是「文末空行退格，光标跳到上面列表末尾」的成因。
   */
  /** 指针手势开始：上一次手势「落点已定」的标记到此失效 */
  function beginPointerGesture(): void {
    pointerIntentConsumedRef.current = false
    clearLineEndCaret()
  }

  function commitSelectionFromDom(): DocSelection | null {
    if (readonly) return null
    // 本次手势的落点已由 onBodyPointerDown 决定（DOM 光标还停在正文根上，读回来只会在文档开头）
    if (pointerIntentConsumedRef.current) return null
    // 表格单元格在输入框里编辑，焦点在表单元素上时不接管选区
    const active = document.activeElement
    if (active instanceof HTMLElement && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      return null
    }
    const dom = readDomDocSelection(bodyRef.current)
    if (!dom) return null
    const normalized = normalizeDocSelection(doc, resolveEditableSelection(dom))
    if (isSameSelection(normalized, selection)) return normalized
    controller.execute({ type: 'setSelection', selection: normalized })
    return normalized
  }

  /** 正文中相对路径：用于输入法合成时定位块 */
  function caretPathKey(): string | null {
    const path = selection.head.path
    return path.length ? docPathKey(path) : null
  }

  /** 进行中的输入法合成上下文；null 表示没有合成 */
  const composingRef = useRef<DocCompositionState | null>(null)
  /** 刚由合成提交写入的文字，用于吃掉浏览器随后补发的重复 insertText */
  const lastCommittedRef = useRef({ text: '', at: 0 })
  /**
   * 刚由 keydown 处理过的编辑命令。
   *
   * 部分浏览器在 keydown preventDefault 之后仍会补发一次 beforeinput，
   * 两边都执行就会「一次回车插两个空段落」，反复编辑后末尾堆出一串空 <p>。
   */
  const lastKeyCommandRef = useRef({ type: '', at: 0 })

  const markKeyCommand = (type: string): void => {
    lastKeyCommandRef.current = { type, at: Date.now() }
  }

  const isDuplicateKeyCommand = (type: string): boolean =>
    lastKeyCommandRef.current.type === type && Date.now() - lastKeyCommandRef.current.at < 150

  function onCompositionStart(event?: { target?: EventTarget | null }): void {
    // 表格单元格在输入框里编辑，合成由输入框自己处理
    if (isFormTarget(event?.target ?? null, bodyRef.current)) return
    const key = caretPathKey()
    composingKey.current = key
    // 合成开始时锁定块与选区：结束时用 compositionend 的 data 替换这个范围，
    // 不依赖浏览器何时把候选字写进 DOM
    const path = selection.head.path
    composingRef.current = key
      ? {
          path: [...path],
          selection: {
            anchor: { path: [...path], offset: selection.anchor.offset },
            head: { path: [...path], offset: selection.head.offset },
          },
        }
      : null
    lastCommittedRef.current = { text: '', at: 0 }
  }

  /**
   * 输入法合成结束：把浏览器最终提交的文字一次性写回模型。
   *
   * 不能等 DOM 落盘后做差分 —— Chrome / Safari 会在 compositionend 之后再补一个
   * beforeinput，两边都写就会把候选字重复插一次（拼音输入重复的根因）。
   */
  function onCompositionEnd(event: { data?: string; target?: EventTarget | null }): void {
    if (isFormTarget(event.target ?? null, bodyRef.current)) return
    const composed = composingRef.current
    composingRef.current = null
    composingKey.current = null
    if (!composed) return
    const node = getDocNode(doc, composed.path)
    const element = findDocBlockElement(bodyRef.current, composed.path)
    const commit = node && isDocTextBlock(node)
      ? resolveDocCompositionCommit({
          composed,
          data: event.data ?? '',
          modelText: docInlineText(node.content),
          domText: element ? readBlockText(element) : null,
        })
      : null
    if (commit && !readonly) {
      lastCommittedRef.current = { text: commit.text, at: Date.now() }
      applyDocCompositionCommit(controller, commit)
    }
    // 合成期间浏览器把自己的文字节点写进了块里，提交后强制重挂该块：
    // 等价 ProseMirror 的「DOM 与模型不一致就重绘该节点」，DOM 不会残留两份文字
    options.refreshBlock?.(composed.path)
  }

  /**
   * 光标移动：先按视觉行量 DOM，量不到再退回模型层的块间跳转。
   *
   * 段落会折行，「按叶子块序号上下跳」会把光标直接送出整段，所以上下移动必须量行盒。
   */
  function moveVertically(direction: -1 | 1, extend: boolean, steps = 1): void {
    let point = selection.head
    let moved = false
    for (let index = 0; index < steps; index += 1) {
      const next = docPointFromVerticalStep(bodyRef.current, point, direction)
      if (!next) break
      // 几何步进可能落在分割线上，或直接越过它：统一收敛到分割线右侧（块尾偏移）
      const stepPoint = resolveDocVerticalAtomPoint(doc, point, next, direction) ?? next
      // 量出来的点必须真的朝目标方向前进。光标已经停在最下方一行时，
      // 行盒外取点会落到正文根上、被换算成「文档开头」，不拦就会从末行跳回首行
      const delta = compareDocPoints(stepPoint, point)
      if (direction > 0 ? delta <= 0 : delta >= 0) break
      point = stepPoint
      moved = true
    }
    const pointNode = moved ? getDocNode(doc, point.path) : null
    const target = moved
      ? pointNode && isDocAtomLeaf(pointNode)
        ? point
        : resolveEditableSelection({ anchor: point, head: point }).head
      : null
    const progress = target ? compareDocPoints(target, selection.head) : 0
    if (!target || (direction > 0 ? progress <= 0 : progress >= 0)) {
      // 模型层移动：处理折叠选区 / 分割线前后；走不动且下方只剩分割线时，在末尾补空段落接住光标
      controller.execute({ type: 'move', direction: direction < 0 ? 'up' : 'down', extend })
      if (!extend && direction > 0 && !readonly) {
        const after = controller.getState().selection
        // 这里只判断「是否真的移动了」，不受视觉亲和性影响
        if (isSameDocPoint(selection.anchor, after.anchor) && isSameDocPoint(selection.head, after.head)) {
          controller.execute({ type: 'appendTrailingParagraph' })
        }
      }
      return
    }
    const next = extend
      ? normalizeDocSelection(doc, { anchor: selection.anchor, head: target })
      : normalizeDocSelection(doc, { anchor: target, head: target })
    controller.execute({ type: 'setSelection', selection: next })
  }

  /**
   * 方向键 / 行首行尾：全部由模型算，浏览器不参与。
   *
   * 让浏览器自己挪光标就必须再读一次 DOM 才知道挪到哪，模型立刻失去所有权。
   */
  function runNavigation(event: KeyboardEvent): boolean {
    const byWord = event.altKey || event.metaKey || event.ctrlKey
    const extend = event.shiftKey
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      moveVertically(event.key === 'ArrowUp' ? -1 : 1, extend)
      return true
    }
    // 翻页键同样要由模型算：交给浏览器挪光标，模型就会停在上一页的位置
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      moveVertically(event.key === 'PageUp' ? -1 : 1, extend, PAGE_STEP_LINES)
      return true
    }
    let direction: 'left' | 'right' | 'lineStart' | 'lineEnd' | 'docStart' | 'docEnd' | null = null
    if (event.key === 'ArrowLeft') direction = 'left'
    else if (event.key === 'ArrowRight') direction = 'right'
    else if (event.key === 'Home') direction = byWord ? 'docStart' : 'lineStart'
    else if (event.key === 'End') direction = byWord ? 'docEnd' : 'lineEnd'
    if (!direction) return false
    event.preventDefault()
    controller.execute({ type: 'move', direction, extend, byWord })
    return true
  }

  function onKeydown(event: KeyboardEvent): void {
    if (isFormTarget(event.target, bodyRef.current)) return
    // 输入法合成中：Enter / 方向键 / Backspace 属于候选词操作，不能由编辑器拦截
    if (event.isComposing || composingKey.current) return
    const modifier = event.metaKey || event.ctrlKey
    if (modifier && !event.altKey) {
      const key = event.key.toLowerCase()
      if (key === 'a') {
        event.preventDefault()
        controller.execute({ type: 'selectAll' })
        return
      }
      if (key === 'z') {
        event.preventDefault()
        controller.execute({ type: event.shiftKey ? 'redo' : 'undo' })
        return
      }
      if (key === 'y') {
        event.preventDefault()
        controller.execute({ type: 'redo' })
        return
      }
      if (key === 'b' || key === 'i' || key === 'u') {
        event.preventDefault()
        const markType = key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline'
        controller.execute({ type: 'toggleMark', mark: { type: markType } })
        return
      }
    }
    if (readonly) return

    // 方向键 / Home / End 一律由模型算落点，再写回 DOM
    if (runNavigation(event)) return

    if (event.key === 'Enter') {
      event.preventDefault()
      markKeyCommand('insertParagraph')
      // 代码块回车由模型内核拆成换行（\n），不再切块
      controller.execute({ type: 'insertParagraph' })
      return
    }
    if (event.key === 'Backspace') {
      event.preventDefault()
      markKeyCommand('backspace')
      controller.execute({ type: 'backspace' })
      return
    }
    if (event.key === 'Delete') {
      event.preventDefault()
      markKeyCommand('deleteForward')
      controller.execute({ type: 'deleteForward' })
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      controller.execute({ type: 'insertText', text: '\u2003' })
    }
  }

  /** 拦截所有非输入法的 DOM 默认写入：正文只允许走模型 */
  function onBeforeInput(event: InputEvent): void {
    if (isFormTarget(event.target, bodyRef.current)) return
    if (composingKey.current || event.isComposing) return
    if (readonly) {
      event.preventDefault()
      return
    }
    switch (event.inputType) {
      case 'insertText': {
        event.preventDefault()
        const data = event.data ?? ''
        // 合成结束后的重复回调：同一次提交不能写两遍
        if (
          isDuplicateDocCompositionInput({
            data,
            lastCommittedText: lastCommittedRef.current.text,
            elapsedMs: Date.now() - lastCommittedRef.current.at,
          })
        ) {
          return
        }
        if (data) controller.execute({ type: 'insertText', text: data })
        return
      }
      case 'insertParagraph': {
        event.preventDefault()
        if (isDuplicateKeyCommand('insertParagraph')) return
        controller.execute({ type: 'insertParagraph' })
        return
      }
      case 'insertLineBreak': {
        event.preventDefault()
        if (isDuplicateKeyCommand('insertParagraph')) return
        controller.execute({ type: 'insertHardBreak' })
        return
      }
      case 'deleteContentBackward': {
        event.preventDefault()
        if (isDuplicateKeyCommand('backspace')) return
        controller.execute({ type: 'backspace' })
        return
      }
      case 'deleteContentForward': {
        event.preventDefault()
        if (isDuplicateKeyCommand('deleteForward')) return
        controller.execute({ type: 'deleteForward' })
        return
      }
      case 'historyUndo': {
        event.preventDefault()
        controller.execute({ type: 'undo' })
        return
      }
      case 'historyRedo': {
        event.preventDefault()
        controller.execute({ type: 'redo' })
        return
      }
      case 'formatBold':
      case 'formatItalic':
      case 'formatUnderline': {
        event.preventDefault()
        const markType = event.inputType === 'formatBold'
          ? 'bold'
          : event.inputType === 'formatItalic'
            ? 'italic'
            : 'underline'
        controller.execute({ type: 'toggleMark', mark: { type: markType } })
        return
      }
      case 'insertCompositionText':
        return
      default:
        event.preventDefault()
    }
  }

  /** 图片文件 → 逐个上传后按块插入 */
  async function insertImageFiles(files: File[]): Promise<void> {
    const upload = options.uploadImage
    if (!upload || !files.length) return
    const nodes: DocNode[] = []
    for (const file of files) {
      try {
        const result = await upload(file)
        nodes.push({ type: DOC_IMAGE_NODE, attrs: { src: result.publicUrl, alt: file.name } })
      } catch (error) {
        console.warn('[bs-document-editor] image upload failed', error)
      }
    }
    if (nodes.length) controller.execute({ type: 'insertBlocks', nodes })
  }

  function onPaste(event: ClipboardEvent): void {
    if (isFormTarget(event.target, bodyRef.current)) return
    const clipboard = event.clipboardData
    if (!clipboard) return
    event.preventDefault()
    if (readonly) return
    const files = Array.from(clipboard.files ?? []).filter((file) => file.type.startsWith('image/'))
    if (files.length) {
      void insertImageFiles(files)
      return
    }
    const parsed = parseDocClipboard({
      html: clipboard.getData('text/html'),
      text: clipboard.getData('text/plain'),
    })
    if (!parsed) return
    if (parsed.inline) controller.execute({ type: 'insertInline', nodes: parsed.nodes })
    else controller.execute({ type: 'insertBlocks', nodes: parsed.nodes })
  }

  function onCopy(event: ClipboardEvent, cut: boolean): void {
    if (isFormTarget(event.target, bodyRef.current)) return
    const range = selection
    if (isSameDocPoint(range.anchor, range.head)) {
      if (cut) event.preventDefault()
      return
    }
    const content = serializeDocSelection(doc, range)
    event.clipboardData?.setData('text/html', content.html)
    event.clipboardData?.setData('text/plain', content.text)
    event.preventDefault()
    if (cut && !readonly) controller.execute({ type: 'backspace' })
  }

  function onDrop(event: DragEvent): void {
    if (isFormTarget(event.target, bodyRef.current)) return
    const files = Array.from(event.dataTransfer?.files ?? []).filter((file) =>
      file.type.startsWith('image/'),
    )
    if (!files.length) return
    event.preventDefault()
    if (readonly) return
    void insertImageFiles(files)
  }

  /** 点击正文空白处：光标落到最后一个块末尾 */
  /**
   * 点在「只含行内 atom 的文本块」（独占一行的行内图片 / 表格）空白区时的统一落点。
   *
   * 这行视觉上就是图片本身，空白区只是对齐方式挤出来的留白：点击任意空白都落到图片右侧
   * （块尾偏移），与对齐方式无关；点图片自身仍由图片选中处理。
   */
  function atomOnlyBlockBlankPoint(event: ReactPointerEvent<HTMLElement>): DocPoint | null {
    const target = event.target
    if (!(target instanceof Element)) return null
    if (target.closest('[data-doc-atom]')) return null
    const blockEl = target.closest<HTMLElement>('[data-doc-path]')
    const rawPath = blockEl?.dataset.docPath
    if (!rawPath) return null
    const path = rawPath.split('.').map(Number)
    if (!path.length || path.some((part) => !Number.isFinite(part))) return null
    const node = getDocNode(doc, path)
    if (!node || !isDocTextBlock(node)) return null
    const content = node.content ?? []
    if (!content.length || !content.every((child) => isDocAtomLeaf(child))) return null
    return { path, offset: docBlockLength(node) }
  }

  function onBodyPointerDown(event: ReactPointerEvent<HTMLElement>): void {
    if (readonly) return
    const atomOnlyPoint = atomOnlyBlockBlankPoint(event)
    if (atomOnlyPoint) {
      event.preventDefault()
      event.stopPropagation()
      pointerIntentConsumedRef.current = true
      bodyRef.current?.focus({ preventScroll: true })
      controller.execute({ type: 'setSelection', selection: { anchor: atomOnlyPoint, head: atomOnlyPoint } })
      requestAnimationFrame(() => syncSelectionToDom())
      return
    }
    if (event.target !== bodyRef.current) return
    if (!doc.content.length) return
    // 标题 / 段落的上外边距不接收事件，同样会命中正文根：
    // 只有点在「最后一块的下方」（正文尾部空白）才把光标送到文末，
    // 否则会把块间空白误判成文末点击（工具栏会瞬间变成最后一块的状态）
    const elements = bodyRef.current?.querySelectorAll('[data-doc-path]') ?? []
    const lastElement = elements[elements.length - 1]
    if (lastElement && event.clientY <= lastElement.getBoundingClientRect().bottom) return
    // 文末可能是列表 / 引用这类容器：取整篇最后一个叶子块的末尾，
    // 直接用 `[content.length - 1]` 会算到容器的第一行上（光标跳到列表顶部）
    const point = docPointAtEnd(doc)
    pointerIntentConsumedRef.current = true
    controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
  }

  /** 点击正文右侧交互区：按点击的纵向位置把光标放到对应行尾（分割线则右侧） */
  function placeCaretAtRightEdge(clientY: number): void {
    if (readonly) return
    const root = bodyRef.current
    if (!root) return
    const point = docPointAtRightEdge(root, clientY)
    if (!point) return
    // preventScroll：正文滚到底时 focus() 默认会把旧选区 / 正文滚进视口，页面会莫名上移
    root.focus({ preventScroll: true })
    // point 自带 affinity: 'upstream'，模型选区直接记住「上一视觉行行尾」
    controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
    requestAnimationFrame(() => syncSelectionToDom())
  }

  /** 供宿主在失焦等场景清理行尾视觉光标 */
  function clearEdgeCaretOnBlur(): void {
    clearLineEndCaret()
  }

  /**
   * 插件形态：把上面这些事件处理函数包装成 `DocEditorPlugin`，
   * 由插件运行时按优先级分发（「/」菜单与链接气泡排在它前面）。
   *
   * 是否消费事件按 `event.defaultPrevented` 判定：处理函数只在接管时才 `preventDefault()`。
   */
  const plugin: DocEditorPlugin = {
    name: 'docBaseInput',
    priority: 100,
    keydown: (_ctx, event) => {
      onKeydown(event)
      return event.defaultPrevented
    },
    beforeInput: (_ctx, event) => {
      onBeforeInput(event)
      return event.defaultPrevented
    },
    paste: (_ctx, event) => {
      onPaste(event)
      return event.defaultPrevented
    },
    copy: (_ctx, event) => {
      onCopy(event, false)
      return event.defaultPrevented
    },
    cut: (_ctx, event) => {
      onCopy(event, true)
      return event.defaultPrevented
    },
    drop: (_ctx, event) => {
      onDrop(event)
      return event.defaultPrevented
    },
    compositionStart: (_ctx, event) => {
      onCompositionStart(event)
      return false
    },
    compositionEnd: (_ctx, event) => {
      onCompositionEnd(event)
      return false
    },
  }

  /**
   * 双击选词 / 双击空白。
   *
   * 同块内：浏览器选中的就是词，直接把 DOM 选区同步进模型。
   * 跨块：浏览器在空块 / 行尾空白找不到词，会把选区左端甩到前面某个文本块，
   * 不能再用「选区较早端点的块末尾」——那会跳到标题末尾。改为按双击坐标
   * 命中块所在视觉行的行尾收敛（空段落自然落在偏移 0）。
   */
  function onDoubleClick(event: MouseEvent): void {
    if (readonly) return
    const dom = readDomDocSelection(bodyRef.current)
    if (!dom) return
    if (dom.anchor.path.join(',') === dom.head.path.join(',')) {
      const normalized = normalizeDocSelection(doc, dom)
      if (!isSameSelection(normalized, state.selection)) {
        controller.execute({ type: 'setSelection', selection: normalized })
      }
      return
    }
    const point = docPointAtClientPosition(bodyRef.current, event.clientX, event.clientY)
    if (!point) return
    const targetNode = getDocNode(doc, point.path)
    // 双击到块级 atom（分割线 / 图片 / 表格）不抢焦点：图片点选由自身 click 处理，
    // 不能兜底挪到下方文本块
    if (!targetNode || !isDocTextBlock(targetNode)) return
    controller.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
  }

  return {
    plugin,
    onKeydown,
    onBeforeInput,
    onPaste: (event: ReactClipboardEvent<HTMLElement>) => onPaste(event.nativeEvent),
    onCopy: (event: ReactClipboardEvent<HTMLElement>) => onCopy(event.nativeEvent, false),
    onCut: (event: ReactClipboardEvent<HTMLElement>) => onCopy(event.nativeEvent, true),
    onDrop: (event: ReactDragEvent<HTMLElement>) => onDrop(event.nativeEvent),
    onDoubleClick,
    onCompositionStart,
    onCompositionEnd,
    onBodyPointerDown,
    placeCaretAtRightEdge,
    beginPointerGesture,
    commitSelectionFromDom,
    syncSelectionToDom,
    clearEdgeCaretOnBlur,
  }
}
