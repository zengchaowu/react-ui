import type { YjsCollabCursorUser } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'

/** 光标竖线宽度（px），与头像尺寸一起作为视觉常量集中在这里 */
const CARET_LINE_WIDTH = 2
const AVATAR_SIZE = 24

/**
 * 远端光标：一根竖线 + 光标上方的小头像，不显示姓名。
 *
 * 样式全部写成行内：Tailwind 的任意变体遇到类名里的 `__` 会把选择器转义坏
 * （生成 `.collaboration-cursor caret`，规则整条失效，头像就会退回成行内元素把正文顶开），
 * 这里不依赖任何外部 CSS，保证光标本体零宽、头像绝对定位悬浮，不影响文档排版。
 * 头像地址缺失或加载失败时退回「姓名首字」小圆点，保证远端光标始终可见。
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

  caret.appendChild(createCursorAvatar(user.avatar?.trim() || '', name, color))
  return caret
}

/** 远端光标头像：有头像用图片，没有/加载失败用姓名首字 */
function createCursorAvatar(avatarUrl: string, name: string, color: string): HTMLElement {
  const box = document.createElement('span')
  box.className = 'collaboration-cursor__avatar'
  box.style.position = 'absolute'
  box.style.left = `${-AVATAR_SIZE / 2}px`
  box.style.bottom = 'calc(100% + 4px)'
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
  box.style.zIndex = '1'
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