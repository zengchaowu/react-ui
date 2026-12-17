/**
 * 文档模型 ↔ DOM 的双向映射。
 *
 * 渲染层的每个文本块带 `data-doc-path`，行内文字片段带 `data-doc-offset`，
 * 行内 atom（图片 / 表格 / 硬换行）带 `data-doc-atom` 与 `data-doc-offset`，
 * 因此「文档点 → DOM 位置」只需按字符数在块内走一遍，不依赖任何编辑器内核。
 */
import type {
  DocPoint,
  DocSelection,
} from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  groupDocVisualLines,
  resolveDocVisualLineAtY,
  type DocVisualLineFragment,
} from '@zengchaowu/shared/functions/editor/doc/docVisualLines'

/** 块路径 → DOM 选择器里用的字符串 */
/** 解析 `data-doc-path`（`8.0.0` 这种点分路径） */
function parseDocPath(value: string | undefined): number[] | null {
  if (!value) return null
  const parts = value
    .split('.')
    .filter((part) => part.length > 0)
    .map((part) => Number(part))
  return parts.length && parts.every((part) => Number.isFinite(part)) ? parts : null
}

export function docPathKey(path: readonly number[]): string {
  return path.join('.')
}

/** 取某个叶子块的 DOM 元素 */
export function findDocBlockElement(
  root: ParentNode | null | undefined,
  path: readonly number[],
): HTMLElement | null {
  if (!root) return null
  return root.querySelector<HTMLElement>(`[data-doc-path="${docPathKey(path)}"]`)
}

/** 元素是不是行内 atom 包装 */
function isAtomElement(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && node.hasAttribute('data-doc-atom')
}

/**
 * 从块起点数到 `(node, offset)` 的字符数。
 *
 * 文字按字符数、atom 按 1 计，与文档模型的行内长度定义一致。
 */
function characterOffsetFromBlockStart(
  block: HTMLElement,
  node: Node,
  offset: number,
): number | null {
  let total = 0
  let done = false

  const walk = (current: Node): boolean => {
    if (current === node) {
      if (current.nodeType === Node.TEXT_NODE) {
        total += Math.min(Math.max(offset, 0), (current.textContent ?? '').length)
        done = true
        return true
      }
      // 元素节点：offset 是子节点下标，累加前面子节点的长度
      const children = Array.from(current.childNodes).slice(0, offset)
      for (const child of children) {
        if (child.nodeType === Node.TEXT_NODE) total += (child.textContent ?? '').length
        else if (isAtomElement(child)) total += 1
        else if (child instanceof HTMLElement) total += measureSubtreeLength(child)
      }
      done = true
      return true
    }
    if (current.nodeType === Node.TEXT_NODE) {
      total += (current.textContent ?? '').length
      return false
    }
    if (isAtomElement(current)) {
      total += 1
      return false
    }
    for (const child of Array.from(current.childNodes)) {
      if (walk(child)) return true
    }
    return false
  }

  // 从块本身开始走：选区端点可能就是块元素（空段落、点在行首的行），
  // 只遍历子节点会漏掉这种情况，读不出位置会让光标被写回上一块
  walk(block)
  return done ? total : null
}

/** 子树里的字符长度：文字按字符数、atom 按 1 */
function measureSubtreeLength(element: HTMLElement): number {
  let total = 0
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      total += (node.textContent ?? '').length
      return
    }
    if (isAtomElement(node)) {
      total += 1
      return
    }
    for (const child of Array.from(node.childNodes)) walk(child)
  }
  walk(element)
  return total
}

/** 边界落在元素容器上（整篇选中 / 拖选到块外）时，取该位置前后的正文块 */
function boundaryBlockFor(
  root: HTMLElement,
  container: HTMLElement | null,
  offset: number,
  edge: 'start' | 'end',
): HTMLElement | null {
  if (!container) return null
  const children = Array.from(container.childNodes)
  if (!children.length) return null
  const pickBlock = (node: Node | undefined, last: boolean): HTMLElement | null => {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return null
    const element = node as HTMLElement
    const all = element.querySelectorAll<HTMLElement>('[data-doc-path]')
    if (all.length) return last ? all[all.length - 1]! : all[0]!
    if (element.matches('[data-doc-path]') && root.contains(element)) return element
    return null
  }
  if (edge === 'start') {
    const from = Math.max(Math.min(offset, children.length - 1), 0)
    for (let index = from; index < children.length; index += 1) {
      const found = pickBlock(children[index], false)
      if (found) return found
    }
    return null
  }
  for (let index = Math.min(offset, children.length) - 1; index >= 0; index -= 1) {
    const found = pickBlock(children[index], true)
    if (found) return found
  }
  return null
}

/** DOM 位置 → 文档点；不在正文块内返回 null */
export function docPointFromDom(
  root: HTMLElement | null | undefined,
  node: Node | null,
  offset: number,
  edge: 'start' | 'end' = 'start',
): DocPoint | null {
  if (!root || !node) return null
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement
  const direct = element?.closest<HTMLElement>('[data-doc-path]')
  // 选区端点可能落在正文根这类不带 data-doc-path 的元素上（Ctrl+A 整篇选中），
  // 按边界方向取相邻正文块，否则整篇复制会退化成「按上一次的模型选区」处理
  const block = direct && root.contains(direct)
    ? direct
    : boundaryBlockFor(root, element, offset, edge)
  if (!block || !root.contains(block)) return null
  const pointPath = parseDocPath(block.dataset.docPath)
  if (!pointPath) return null
  // 块级 atom 的光标槽固定表示块尾（偏移 1），不能按子树文字长度换算
  const blockCaret = block.querySelector<HTMLElement>('[data-doc-block-caret]')
  if (blockCaret && (blockCaret === node || blockCaret.contains(node))) {
    return { path: pointPath, offset: 1 }
  }
  const outside = !block.contains(node)
  const charOffset = outside
    ? edge === 'end' ? measureSubtreeLength(block) : 0
    : characterOffsetFromBlockStart(block, node, offset)
  if (charOffset == null) return null
  return { path: pointPath, offset: charOffset }
}

/**
 * 文档点 → DOM 位置。
 *
 * 找不到对应 DOM（节点刚被删除、块还没渲染）时返回 null，调用方跳过这次同步。
 */
export function domFromDocPoint(
  root: HTMLElement | null | undefined,
  point: DocPoint,
): { node: Node; offset: number } | null {
  const block = findDocBlockElement(root, point.path)
  if (!block) return null
  // 块级 atom（分割线 / 图片 / 表格）：偏移 0 在元素起点，偏移 1 落到尾部光标槽的
  // 零宽字符末尾，原生光标才会像文本行尾一样显示在块右侧
  const blockCaret = block.querySelector<HTMLElement>('[data-doc-block-caret]')
  if (blockCaret) {
    if (point.offset <= 0) return { node: block, offset: 0 }
    const caretText = blockCaret.firstChild
    if (caretText && caretText.nodeType === Node.TEXT_NODE) {
      return { node: caretText, offset: (caretText.textContent ?? '').length }
    }
  }
  let remaining = Math.max(0, point.offset)
  let result: { node: Node; offset: number } | null = null

  const visit = (node: Node): boolean => {
    if (node.nodeType === Node.TEXT_NODE) {
      const length = (node.textContent ?? '').length
      if (remaining <= length) {
        result = { node, offset: remaining }
        return true
      }
      remaining -= length
      return false
    }
    if (isAtomElement(node)) {
      if (remaining <= 0) {
        const parent = node.parentNode
        if (!parent) return false
        result = { node: parent, offset: Array.prototype.indexOf.call(parent.childNodes, node) }
        return true
      }
      if (remaining === 1) {
        const parent = node.parentNode
        if (!parent) return false
        result = {
          node: parent,
          offset: Array.prototype.indexOf.call(parent.childNodes, node) + 1,
        }
        remaining = 0
        return true
      }
      remaining -= 1
      return false
    }
    for (const child of Array.from(node.childNodes)) {
      if (visit(child)) return true
    }
    return false
  }

  for (const child of Array.from(block.childNodes)) {
    if (visit(child)) break
  }
  if (result) return result

  // 偏移超出块尾：落到块末尾，避免选区丢失
  const last = block.lastChild
  if (!last) return { node: block, offset: 0 }
  if (last.nodeType === Node.TEXT_NODE) return { node: last, offset: (last.textContent ?? '').length }
  // 空块只有占位 <br>（空段落 / 空代码块）：光标放在占位换行之前；
  // 放在它后面会被浏览器画到下一行（嵌套在 pre/code 里的代码块甚至画到块下方）
  if (last.nodeName === 'BR') return { node: block, offset: Math.max(0, block.childNodes.length - 1) }
  return { node: block, offset: block.childNodes.length }
}

/** 读取当前 DOM 选区，两端都在正文内才返回 */
export function readDomDocSelection(root: HTMLElement | null | undefined): DocSelection | null {
  if (!root) return null
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null
  const anchor = docPointFromDom(root, range.startContainer, range.startOffset, 'start')
  const head = docPointFromDom(root, range.endContainer, range.endOffset, 'end')
  if (!anchor || !head) return null
  return selection.isCollapsed ? { anchor, head: anchor } : { anchor, head }
}

/** 把文档选区写进 DOM 选区；写入失败（DOM 未就绪）返回 false */
export function writeDomDocSelection(
  root: HTMLElement | null | undefined,
  selection: DocSelection,
): boolean {
  if (!root) return false
  const from = domFromDocPoint(root, selection.anchor)
  const to = domFromDocPoint(root, selection.head)
  if (!from || !to) return false
  const domSelection = window.getSelection()
  if (!domSelection) return false
  const range = document.createRange()
  try {
    range.setStart(from.node, from.offset)
    range.setEnd(to.node, to.offset)
  } catch {
    return false
  }
  domSelection.removeAllRanges()
  domSelection.addRange(range)
  return true
}

/** 块的排版尺寸：只取一次计算样式，光标高度与行盒都从这里读 */
function blockFontMetrics(block: HTMLElement): { fontSize: number; lineHeight: number } {
  const style = window.getComputedStyle(block)
  const fontSize = Number.parseFloat(style.fontSize) || 16
  const lineHeight = Number.parseFloat(style.lineHeight)
  return {
    fontSize,
    lineHeight: Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : Math.round(fontSize * 1.4),
  }
}

/** 量一段文字的矩形：非折叠 Range 拿到的是字形高度，正好等于文字本身的高度 */
function textRangeRect(node: Node, from: number, to: number): DOMRect | null {
  const range = document.createRange()
  try {
    range.setStart(node, from)
    range.setEnd(node, to)
  } catch {
    return null
  }
  const rect = range.getBoundingClientRect()
  if (rect.height > 0) return rect
  const rects = range.getClientRects()
  return rects.length ? rects[0]! : null
}

/** 子树里第一个 / 最后一个非空文字节点：`step` 为 +1 向后、-1 向前 */
function edgeTextNode(node: Node, step: 1 | -1): Text | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '') ? (node as Text) : null
  }
  if (isAtomElement(node)) return null
  const children = Array.from(node.childNodes)
  for (const child of step > 0 ? children : children.reverse()) {
    const found = edgeTextNode(child, step)
    if (found) return found
  }
  return null
}

/** 光标绘制尺寸：视口坐标 */
export interface DocCaretRect {
  left: number
  top: number
  height: number
}

/**
 * 统一光标尺寸：高度按字号推算（等于文字高度），以量到矩形的垂直中心对齐。
 *
 * 无论矩形来自字形（字符内部）还是整行行盒（元素边界、空块兜底），
 * 画出来的都是同一高度、同一垂直位置，不会出现「行首比行中高」。
 */
function caretRectFrom(
  left: number,
  rect: { top: number; height: number },
  block: HTMLElement | null,
): DocCaretRect {
  const metrics = block ? blockFontMetrics(block) : { fontSize: 16, lineHeight: rect.height }
  const height = Math.max(Math.min(metrics.fontSize * 1.2, metrics.lineHeight), 12)
  return { left, top: rect.top + rect.height / 2 - height / 2, height }
}

/** 由已解析的 DOM 位置量光标：文字优先 → 前后邻居 → 空块行盒 */
function caretMetricsAt(
  root: HTMLElement,
  dom: { node: Node; offset: number },
): DocCaretRect | null {
  const { node, offset } = dom
  const element = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement) as HTMLElement | null
  const block = element?.closest<HTMLElement>('[data-doc-path]') ?? null
  const owner = block && root.contains(block) ? block : null

  // 文字节点：优先量插入点后一个字符，行尾退化成量前一个字符（取右边界）
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node as Text
    const length = (text.textContent ?? '').length
    const after = offset < length ? textRangeRect(text, offset, offset + 1) : null
    if (after) return caretRectFrom(after.left, after, owner)
    const before = offset > 0 ? textRangeRect(text, offset - 1, offset) : null
    if (before) return caretRectFrom(before.right, before, owner)
  }

  // 元素位置（行内 atom 两侧）：沿插入点前后找最近的文字
  if (node.nodeType === Node.ELEMENT_NODE) {
    const children = Array.from(node.childNodes)
    for (const child of children.slice(offset)) {
      const text = edgeTextNode(child, 1)
      const rect = text ? textRangeRect(text, 0, 1) : null
      if (rect) return caretRectFrom(rect.left, rect, owner)
    }
    for (const child of children.slice(0, offset).reverse()) {
      const text = edgeTextNode(child, -1)
      const length = (text?.textContent ?? '').length
      const rect = text && length ? textRangeRect(text, length - 1, length) : null
      if (rect) return caretRectFrom(rect.right, rect, owner)
    }
  }

  // 空块：没有字符可量，用块的行盒兜底
  if (!owner) return null
  const blockRect = owner.getBoundingClientRect()
  return caretRectFrom(blockRect.left, blockRect, owner)
}

/**
 * 折叠光标的绘制尺寸。
 *
 * 不能直接量折叠 Range：它落在元素边界时给的是整行行盒高度，落在字符内部时给的是字形高度。
 * 这里优先量「插入点旁边那个字符」的矩形，再由 `caretRectFrom` 统一成字号高度；
 * 只有空块（没有任何字符可量）才用块的行盒兜底。
 *
 * 取活动端 `head` 而不是 `anchor`：全选时 anchor 在文档开头，按它滚动会把视口拉回顶部；
 * 拖选 / 扩展选区时真正在移动、需要保持可见的也是 head。
 */
export function docCaretMetrics(
  root: HTMLElement | null | undefined,
  selection: DocSelection,
): DocCaretRect | null {
  if (!root) return null
  const dom = domFromDocPoint(root, selection.head)
  return dom ? caretMetricsAt(root, dom) : null
}

/** 视口坐标 → 最近的插入点：兼容两套浏览器 API */
function caretInsertionAt(x: number, y: number): { node: Node; offset: number } | null {
  const target = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  if (typeof target.caretPositionFromPoint === 'function') {
    const position = target.caretPositionFromPoint(x, y)
    return position ? { node: position.offsetNode, offset: position.offset } : null
  }
  if (typeof target.caretRangeFromPoint === 'function') {
    const range = target.caretRangeFromPoint(x, y)
    return range ? { node: range.startContainer, offset: range.startOffset } : null
  }
  return null
}

/**
 * 上下方向键的落点：按视觉行移动，而不是按块序号。
 *
 * 段落在行宽内会折成多行，模型层的「相邻叶子块」跳法会直接把光标送出整段；
 * 这里从当前光标量出行盒高度，再取上 / 下一行的插入点转回文档点。
 * 取不到时返回 null，由调用方回退到模型层的块间移动。
 */
export function docPointFromVerticalStep(
  root: HTMLElement | null | undefined,
  point: DocPoint,
  direction: -1 | 1,
): DocPoint | null {
  if (!root) return null
  const dom = domFromDocPoint(root, point)
  const metrics = dom ? caretMetricsAt(root, dom) : null
  if (!metrics) return null
  const block = findDocBlockElement(root, point.path)
  const lineHeight = block ? blockFontMetrics(block).lineHeight : metrics.height
  const center = metrics.top + metrics.height / 2
  const position = caretInsertionAt(metrics.left + 1, center + direction * lineHeight)
  if (!position) return null
  return docPointFromDom(root, position.node, position.offset, direction < 0 ? 'end' : 'start')
}

/** 选区每一行的矩形：远端选区高亮与输入法候选框都用它定位 */
export function docSelectionRects(
  root: HTMLElement | null | undefined,
  selection: DocSelection,
): DOMRect[] {
  if (!root) return []
  const from = domFromDocPoint(root, selection.anchor)
  const to = domFromDocPoint(root, selection.head)
  if (!from || !to) return []
  const range = document.createRange()
  try {
    range.setStart(from.node, from.offset)
    range.setEnd(to.node, to.offset)
  } catch {
    return []
  }
  return Array.from(range.getClientRects())
}

/** 移除右侧点击产生的行尾光标（恢复原生 caret） */
export function clearEdgeCaret(root: HTMLElement | null | undefined): void {
  if (!root || !root.classList.contains('bs-doc-edge-caret-active')) return
  root.classList.remove('bs-doc-edge-caret-active')
  root.parentElement?.querySelectorAll('.bs-doc-edge-caret').forEach((node) => node.remove())
}

/** 找到占据模型偏移 `[modelOffset, modelOffset + 1)` 的行内 atom 元素 */
function findAtomAtOffset(block: HTMLElement, modelOffset: number): HTMLElement | null {
  let offset = 0
  let found: HTMLElement | null = null
  const walk = (node: Node): boolean => {
    if (node.nodeType === Node.TEXT_NODE) {
      offset += (node.textContent ?? '').length
      return false
    }
    if (node instanceof HTMLElement && isAtomElement(node)) {
      if (modelOffset === offset) {
        found = node
        return true
      }
      offset += 1
      return false
    }
    for (const child of Array.from(node.childNodes)) {
      if (walk(child)) return true
    }
    return false
  }
  walk(block)
  return found
}

/**
 * 在折行文本的行尾显示一根视觉光标。
 *
 * 折行处第一行行尾与第二行行首在 DOM 里是同一个文本偏移，原生折叠光标只能画到
 * 下一行行首。模型选区带 `affinity: 'upstream'` 时这里隐藏原生 caret，在上一视觉行
 * 最后一个字符（或行内 atom）的右侧画一个绝对定位光标；选区与亲和性变化后由
 * `syncSelectionToDom` 重新投影，不依赖额外临时状态。
 */
export function showEdgeCaret(
  root: HTMLElement | null | undefined,
  point: DocPoint,
): void {
  if (!root) return
  clearEdgeCaret(root)
  const block = findDocBlockElement(root, point.path)
  if (!block || block.querySelector('[data-doc-block-caret]')) return
  const blockLength = measureSubtreeLength(block)
  if (point.offset <= 0 || point.offset > blockLength) return
  const { lineHeight } = blockFontMetrics(block)
  const fragments = collectInlineLineFragments(block, lineHeight)
  const targetLine = fragments.length
    ? groupDocVisualLines(fragments, lineHeight).find((line) => line.endOffset === point.offset) ?? null
    : null
  let right = 0
  let top = 0
  let height = 0
  let leftInset = 0
  const prevOffset = point.offset - 1
  const atom = findAtomAtOffset(block, prevOffset)
  if (atom) {
    const box = atom.getBoundingClientRect()
    if (box.height) {
      right = targetLine?.right ?? box.right
      top = box.top
      height = box.height
      // 行内 atom 贴到容器右沿时留 1px，避免覆盖层光标被裁剪
      leftInset = 1
    }
  } else {
    const prev = domFromDocPoint(root, { path: [...point.path], offset: prevOffset })
    if (prev && prev.node.nodeType === Node.TEXT_NODE) {
      const text = prev.node.textContent ?? ''
      if (prev.offset < text.length) {
        const range = document.createRange()
        try {
          range.setStart(prev.node, prev.offset)
          range.setEnd(prev.node, prev.offset + 1)
        } catch {
          // 文本节点已变化时交给下方行带兜底
        }
        const rect = range.getBoundingClientRect()
        if (rect.height) {
          right = targetLine?.right ?? rect.right
          top = rect.top
          height = rect.height
        }
      }
    }
  }
  if (!height && targetLine && targetLine.bottom > targetLine.top) {
    right = targetLine.right
    top = targetLine.top
    height = targetLine.bottom - targetLine.top
  }
  if (!height) return
  const host = root.parentElement
  if (!host) return
  const hostRect = host.getBoundingClientRect()
  const caret = document.createElement('div')
  caret.className = 'bs-doc-edge-caret'
  caret.setAttribute('aria-hidden', 'true')
  caret.style.left = `${right - hostRect.left - leftInset}px`
  caret.style.top = `${top - hostRect.top}px`
  caret.style.height = `${height}px`
  host.appendChild(caret)
  root.classList.add('bs-doc-edge-caret-active')
}

/** 当前选区是否折叠在只含行内 atom 的文本块尾部（如右对齐图片右侧） */
export function isAtomOnlyBlockEndPoint(
  root: HTMLElement | null | undefined,
  point: DocPoint,
): boolean {
  if (!root) return false
  const block = findDocBlockElement(root, point.path)
  if (!block || block.querySelector('[data-doc-block-caret]')) return false
  if (point.offset <= 0 || point.offset !== measureSubtreeLength(block)) return false
  let hasAtom = false
  for (const child of Array.from(block.childNodes)) {
    if (child.nodeType === Node.COMMENT_NODE) continue
    if (child.nodeType === Node.TEXT_NODE) {
      if ((child.textContent ?? '').length) return false
      continue
    }
    if (child instanceof HTMLElement && isAtomElement(child)) {
      hasAtom = true
      continue
    }
    if (child.textContent?.length) return false
  }
  return hasAtom
}

/** 文本节点某个片段（起止字符偏移）的矩形 */
function textSliceRect(node: Node, from: number, to: number): DOMRect | null {
  if (to <= from) return null
  const range = document.createRange()
  try {
    range.setStart(node, from)
    range.setEnd(node, to)
  } catch {
    return null
  }
  const rect = range.getBoundingClientRect()
  if (rect.height > 0 || rect.width > 0) return rect
  const rects = range.getClientRects()
  return rects.length ? rects[0]! : null
}

/**
 * 把文本块的行内内容拆成按视觉行排列的片段。
 *
 * 偏移按模型口径累计：文字按字符数、行内 atom 按 1。
 * 同一文本节点跨行时用二分查找行边界，避免逐字创建 Range；
 * 行内片段拆分的纵向容差取字形高度与排版行高的较小值，避免行高较紧时跨行粘连。
 */
function collectInlineLineFragments(
  block: HTMLElement,
  lineHeight: number,
): DocVisualLineFragment[] {
  const fragments: DocVisualLineFragment[] = []
  let offset = 0
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? ''
      const length = text.length
      if (!length) return
      let start = 0
      while (start < length) {
        const startRect = textSliceRect(node, start, start + 1) ?? textSliceRect(node, start, length)
        if (!startRect) {
          offset += length - start
          break
        }
        const tolerance = Math.max(1, Math.min(startRect.height * 0.4, lineHeight * 0.4))
        let lo = start + 1
        let hi = length
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2)
          const midRect = textSliceRect(node, mid, mid + 1) ?? textSliceRect(node, mid, length)
          if (midRect && Math.abs(midRect.top - startRect.top) <= tolerance) lo = mid + 1
          else hi = mid
        }
        const end = lo
        const segmentRect = textSliceRect(node, start, end) ?? startRect
        fragments.push({
          top: segmentRect.top,
          bottom: segmentRect.bottom,
          right: segmentRect.right,
          offset: offset + end,
        })
        start = end
      }
      offset += length
      return
    }
    if (node instanceof HTMLElement && isAtomElement(node)) {
      const rect = node.getBoundingClientRect()
      offset += 1
      fragments.push({
        top: rect.top,
        bottom: rect.bottom,
        right: rect.right,
        offset,
        atom: true,
      })
      return
    }
    for (const child of Array.from(node.childNodes)) walk(child)
  }
  walk(block)
  return fragments
}

/** 点击的 y 落在哪一视觉行，返回该行末尾的模型偏移（而不是交给浏览器按 x 猜） */
function lineEndOffsetAtY(block: HTMLElement, clientY: number): number {
  const { lineHeight } = blockFontMetrics(block)
  const fragments = collectInlineLineFragments(block, lineHeight)
  if (!fragments.length) return measureSubtreeLength(block)
  const line = resolveDocVisualLineAtY(fragments, lineHeight, clientY)
  return line ? line.endOffset : measureSubtreeLength(block)
}

/** 视觉行行尾落点：带 upstream 亲和性，软换行边界会画在上一行行尾而不是下一行行首 */
function lineEndPointAtY(path: number[], block: HTMLElement, clientY: number): DocPoint {
  const offset = lineEndOffsetAtY(block, clientY)
  return offset > 0 ? { path, offset, affinity: 'upstream' } : { path, offset }
}

/** 命中元素 → 文档点；点在块内按视觉行行尾，点在块间按纵向最近的叶子块兜底 */
function docPointFromHit(
  root: HTMLElement,
  hitElement: Element | null,
  clientY: number,
): DocPoint | null {
  const hitBlock = hitElement?.closest<HTMLElement>('[data-doc-path]') ?? null
  const hitPath = hitBlock && root.contains(hitBlock) ? parseDocPath(hitBlock.dataset.docPath) : null
  if (hitBlock && hitPath) {
    if (hitBlock.querySelector('[data-doc-block-caret]')) return { path: hitPath, offset: 1 }
    return lineEndPointAtY(hitPath, hitBlock, clientY)
  }

  // 落在块间空隙或行外时按纵向最近的叶子块兜底
  let nearest: HTMLElement | null = null
  let best = Number.POSITIVE_INFINITY
  for (const candidate of Array.from(root.querySelectorAll<HTMLElement>('[data-doc-path]'))) {
    if (candidate.parentElement?.closest('[data-doc-path]')) continue
    const box = candidate.getBoundingClientRect()
    const distance = clientY < box.top
      ? box.top - clientY
      : clientY > box.bottom
        ? clientY - box.bottom
        : 0
    if (distance < best) {
      best = distance
      nearest = candidate
    }
  }
  if (!nearest) return null
  const path = parseDocPath(nearest.dataset.docPath)
  if (!path) return null
  if (nearest.querySelector('[data-doc-block-caret]')) return { path, offset: 1 }
  return lineEndPointAtY(path, nearest, clientY)
}

/**
 * 右侧交互区点击 → 文档点。
 *
 * 不能直接按点击位置的 x 取插入点：交互区在正文外面；固定用正文右边界内侧的 x
 * 命中的那一块 + 点击的 y，按「视觉行」算该行行尾偏移。
 * 之前用 `caretPositionFromPoint` 在远离文字的最右侧取点，会偏到下一行行首。
 * 分割线整行命中时直接返回其右侧（块尾偏移 1）。
 */
export function docPointAtRightEdge(
  root: HTMLElement | null | undefined,
  clientY: number,
): DocPoint | null {
  if (!root) return null
  const rect = root.getBoundingClientRect()
  const x = Math.max(rect.left, rect.right - 1)
  return docPointFromHit(root, document.elementFromPoint(x, clientY), clientY)
}

/** 视口坐标（如双击空白）→ 文档点；按点击所在视觉行行尾计算 */
export function docPointAtClientPosition(
  root: HTMLElement | null | undefined,
  clientX: number,
  clientY: number,
): DocPoint | null {
  if (!root) return null
  return docPointFromHit(root, document.elementFromPoint(clientX, clientY), clientY)
}

/**
 * 折叠光标在文本块里的 Rect。
 *
 * 行内 atom（图片 / 表格）前面的空段落等场景拿不到 Rect，返回 null 由调用方跳过绘制。
 */
export function docSelectionRect(
  root: HTMLElement | null | undefined,
  selection: DocSelection,
): DOMRect | null {
  if (!root) return null
  const point = selection.anchor
  const dom = domFromDocPoint(root, point)
  if (!dom) return null
  const range = document.createRange()
  try {
    range.setStart(dom.node, dom.offset)
    range.setEnd(dom.node, dom.offset)
  } catch {
    return null
  }
  const rect = range.getBoundingClientRect()
  if (rect.height > 0 || rect.width > 0) return rect
  const rects = range.getClientRects()
  return rects.length ? rects[0]! : null
}
