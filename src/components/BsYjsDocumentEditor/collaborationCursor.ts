import type { YjsCollabCursorUser } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/** 光标竖线宽度（px），与头像尺寸一起作为视觉常量集中在这里 */
const CARET_LINE_WIDTH = 2
const AVATAR_SIZE = 24
/** 头像底边与光标行顶部的间距（px） */
const AVATAR_GAP = 4
/** 头像浮层标记：整页只挂一份，多个编辑器 / 多个远端光标共用 */
const AVATAR_LAYER_ATTR = 'data-bs-collab-cursor-layer'

/**
 * 远端光标：一根竖线 + 光标上方的小头像，不显示姓名。
 *
 * 竖线留在正文里（零宽、绝对定位，不会顶开排版），头像挂到 body 上的固定浮层：
 * 代码块 / 表格 / 折叠区都有 `overflow` 裁剪，绝对定位的头像只要超出内容盒就会被切掉一半，
 * 靠加 padding 让位又会把代码块排版顶开，所以头像改为按光标 rect 在浮层上定位，
 * 挂在哪一层容器里都不会被裁。
 *
 * 样式全部写成行内：Tailwind 的任意变体遇到类名里的 `__` 会把选择器转义坏
 * （生成 `.collaboration-cursor caret`，规则整条失效，头像就会退回成行内元素把正文顶开），
 * 这里不依赖任何外部 CSS。头像地址缺失或加载失败时退回「姓名首字」小圆点。
 *
 * 用法：`CollaborationCursor.configure({ provider, user, render: renderBsCollaborationCursor })`
 */
export function renderBsCollaborationCursor(user: YjsCollabCursorUser): HTMLElement {
  const color = user.color?.trim() || 'var(--text-color-secondary)'
  const name = user.name?.trim() || ''

  const caret = document.createElement('span')
  caret.className = 'collaboration-cursor__caret'
  // 脱离文档流，但保留 widget 的静态落点：块级节点 / GapCursor 不再撑出额外行
  caret.style.position = 'absolute'
  caret.style.display = 'inline-block'
  caret.style.width = '0'
  caret.style.height = '1.1em'
  // 绝对定位后 vertical-align 不再生效；按当前行高居中，避免竖线相对正文偏上
  caret.style.transform = 'translateY(calc(0.5lh - 0.55em))'
  caret.style.pointerEvents = 'none'
  // 光标是装饰：不参与文本选中，避免拖选正文时把头像一起框进去
  caret.style.userSelect = 'none'
  caret.style.setProperty('-webkit-user-select', 'none')

  // 竖线独立画，本体不占宽度
  const line = document.createElement('span')
  line.style.position = 'absolute'
  line.style.left = `-${CARET_LINE_WIDTH / 2}px`
  line.style.top = '0'
  line.style.bottom = '0'
  line.style.width = `${CARET_LINE_WIDTH}px`
  line.style.borderRadius = '1px'
  line.style.backgroundColor = color
  caret.appendChild(line)

  const avatar = createCursorAvatar(user.avatar?.trim() || '', name, color)
  ensureAvatarLayer().appendChild(avatar)
  trackCursorAvatar(caret, avatar)
  return caret
}

/**
 * 头像浮层：`position: fixed` 挂在 body 上，脱离正文里所有 `overflow` 裁剪。
 * 浮层本身不占位、不吃事件，只负责承载各端的远端头像。
 */
function ensureAvatarLayer(): HTMLElement {
  const existing = document.body.querySelector<HTMLElement>(`[${AVATAR_LAYER_ATTR}]`)
  if (existing) return existing
  const layer = document.createElement('div')
  layer.setAttribute(AVATAR_LAYER_ATTR, '')
  layer.style.position = 'fixed'
  layer.style.left = '0'
  layer.style.top = '0'
  layer.style.width = '0'
  layer.style.height = '0'
  layer.style.overflow = 'visible'
  layer.style.pointerEvents = 'none'
  layer.style.zIndex = 'var(--z-index-float)'
  document.body.appendChild(layer)
  return layer
}

/** 光标被代码块滚走 / 折叠收起 / 整块滚出窗口时判断它是否还在裁剪容器内 */
function collectClipAncestors(caret: HTMLElement): HTMLElement[] {
  const list: HTMLElement[] = []
  let node = caret.parentElement
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node)
    if (
      style.overflow !== 'visible' ||
      style.overflowX !== 'visible' ||
      style.overflowY !== 'visible'
    ) {
      list.push(node)
    }
    node = node.parentElement
  }
  return list
}

/**
 * 每帧把头像贴到光标位置：光标随远端输入、滚动、尺寸变化随时在动，
 * 用 rAF 跟随比监听一堆滚动 / 变更事件更稳；光标被移除时同时回收头像。
 */
function trackCursorAvatar(caret: HTMLElement, avatar: HTMLElement) {
  const clipAncestors = collectClipAncestors(caret)
  let frame = 0
  const tick = () => {
    if (!caret.isConnected) {
      cancelAnimationFrame(frame)
      avatar.remove()
      return
    }
    const rect = caret.getBoundingClientRect()
    if (!isCaretVisible(rect, clipAncestors)) {
      avatar.style.visibility = 'hidden'
    } else {
      avatar.style.visibility = 'visible'
      avatar.style.transform = `translate3d(${rect.left - AVATAR_SIZE / 2}px, ${
        rect.top - AVATAR_SIZE - AVATAR_GAP
      }px, 0)`
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

function isCaretVisible(rect: DOMRect, clipAncestors: HTMLElement[]): boolean {
  // display:none 的光标拿不到尺寸，直接不画
  if (!rect.width && !rect.height) return false
  if (rect.bottom < 0 || rect.top > window.innerHeight) return false
  if (rect.right < 0 || rect.left > window.innerWidth) return false
  for (const node of clipAncestors) {
    const box = node.getBoundingClientRect()
    // 1px 容差：行高按 em 换算，贴边时常常差零点几像素
    if (
      rect.top < box.top - 1 ||
      rect.bottom > box.bottom + 1 ||
      rect.left < box.left - 1 ||
      rect.right > box.right + 1
    ) {
      return false
    }
  }
  return true
}

/** 远端光标头像：有头像用图片，没有/加载失败用姓名首字 */
function createCursorAvatar(avatarUrl: string, name: string, color: string): HTMLElement {
  const box = document.createElement('span')
  box.className = 'collaboration-cursor__avatar'
  // 定位交给浮层上的 transform，这里只固定尺寸与外观
  box.style.position = 'absolute'
  box.style.left = '0'
  box.style.top = '0'
  // 首帧定位前先移出屏幕，避免在左上角闪一下
  box.style.transform = 'translate3d(-9999px, -9999px, 0)'
  box.style.display = 'flex'
  box.style.alignItems = 'center'
  box.style.justifyContent = 'center'
  box.style.width = `${AVATAR_SIZE}px`
  box.style.height = `${AVATAR_SIZE}px`
  box.style.borderRadius = '9999px'
  box.style.overflow = 'hidden'
  box.style.boxShadow = '0 0 0 2px var(--bg-color-container)'
  box.style.backgroundColor = color
  box.style.color = 'var(--text-color-anti)'
  box.style.fontSize = '11px'
  box.style.fontWeight = '600'
  box.style.lineHeight = '1'
  box.style.userSelect = 'none'
  box.style.setProperty('-webkit-user-select', 'none')

  const showInitial = () => {
    box.textContent = name.slice(0, 1) || '·'
  }

  if (!avatarUrl) {
    showInitial()
    return box
  }

  const img = document.createElement('img')
  img.className = 'collaboration-cursor__avatar-image'
  img.src = avatarUrl
  img.alt = ''
  img.draggable = false
  img.style.display = 'block'
  img.style.width = '100%'
  img.style.height = '100%'
  img.style.objectFit = 'cover'
  img.addEventListener('error', () => {
    img.remove()
    showInitial()
  })
  box.appendChild(img)
  return box
}
