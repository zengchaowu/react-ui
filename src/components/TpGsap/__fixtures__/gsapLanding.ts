/** TpGsap `Landing` story 的静态数据与滚动容器探测。 */

/** 滚动钉住段的三屏文案 */
export const LANDING_SCENES = [
  {
    index: '01',
    title: '指针即镜头',
    body: '背景、设备和光斑不在一个平面上。鼠标一动，近处走得更多。',
  },
  {
    index: '02',
    title: '这一屏被钉住',
    body: '继续滚动时画面停在视口里，文案按进度换成下一句。',
  },
  {
    index: '03',
    title: '每层速度不同',
    body: '再往下，大字慢慢横移，三张卡片各自上浮或下沉。',
  },
]

/** 视差卡片 */
export const LANDING_CARDS = [
  { kicker: '远', title: '背景几乎不动', body: '模糊色块只轻轻让开。', shift: 'mt-0' },
  { kicker: '中', title: '设备跟着转', body: '指针偏到哪边，面板就朝哪边倾。', shift: 'mt-16' },
  { kicker: '近', title: '光斑跑在最前', body: '离你最近的一层，位移最大。', shift: 'mt-8' },
]

/** 顶部章节快捷跳转 */
export const LANDING_CHAPTERS = [
  { id: 'pin', label: '滚动钉住' },
  { id: 'reel', label: '时间轴' },
  { id: 'path', label: '路径' },
  { id: 'text', label: '文字' },
  { id: 'flip', label: '布局' },
  { id: 'ease', label: '缓动' },
]

/** 时间轴标记点 */
export const REEL_MARKS = [
  { id: 'to', name: 'to' },
  { id: 'fromTo', name: 'fromTo' },
  { id: 'stagger', name: 'stagger' },
  { id: 'settle', name: '缓动' },
]

/** 缓动对比行 */
export const EASE_ROWS = [
  { label: 'power1.out', ease: 'power1.out' },
  { label: 'back.out', ease: 'back.out(1.7)' },
  { label: 'elastic.out', ease: 'elastic.out(1,0.5)' },
  { label: 'CustomEase', ease: 'lumen-ease' },
]

/** ScrambleText 轮播文案 */
export const TEXT_PHRASES = ['把补间排成一句', '文字可以边打边乱', '点一下，换成下一句']

/** DrawSVG 路径 */
export const ROUTE_PATH = 'M40 150C140 30 240 190 360 90C480 -10 600 170 760 80'

/** MotionPath 珠子颜色 */
export const ROUTE_BEADS = [
  'var(--brand-color-6)',
  'var(--brand-color-4)',
  'var(--success-color-5)',
  'var(--warning-color-5)',
]

/** Flip 初始卡片 */
export const FLIP_SEED = [
  { id: 'capture', title: '捕捉', body: '先记下现在的位置。' },
  { id: 'record', title: '记录', body: '布局一变，再量一次。' },
  { id: 'tween', title: '补间', body: '中间的帧会自己补上。' },
  { id: 'place', title: '落位', body: '换序、改大小都不跳。' },
]

/** 找到最近的纵向可滚动祖先，找不到则退回 window（storybook 预览可能被包在滚动容器里） */
export function findLandingScroller(start: HTMLElement): HTMLElement | Window {
  let node = start.parentElement
  while (node) {
    const overflowY = getComputedStyle(node).overflowY
    if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight + 4) return node
    node = node.parentElement
  }
  return window
}

/** `Landing` story 的可调参数 */
export interface LandingArgs {
  strength: number
  scrub: number
}