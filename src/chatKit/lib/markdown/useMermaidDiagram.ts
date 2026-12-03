import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { readAppTheme, ZCW_APP_THEME_CHANGED_EVENT } from '../../../utils/appThemeDom'
import { translateCwText } from '../../../i18n'
// 副作用：注册 commonDisplay 域文案（错误文案在 useCallback 内取，用 translateCwText 避免闭包抖动）
import '../../../i18n/domains/commonDisplay'
import { renderMermaidSvg } from './renderMermaidSvg'

const MERMAID_RENDER_DEBOUNCE_MS = 280
const MERMAID_VIEWPORT_ROOT_MARGIN = '240px'

/** 与 Vue 版 `useMermaidDiagram` 的返回结构保持一致（原是 ref，React 侧为普通值） */
export interface UseMermaidDiagramResult {
  /** 渲染出的 SVG 字符串 */
  svgHtml: string
  /** 是否正在渲染 */
  loading: boolean
  /** 渲染错误文案（空串表示无错误） */
  error: string
  /** 当前是否在视口内 */
  inView: boolean
  /** 是否曾经进入过视口（进入后才开始加载 mermaid） */
  hasBeenInView: boolean
}

/**
 * 防抖渲染 Mermaid；进入视口后再加载 mermaid 包；监听主题切换后重绘。
 *
 * 与 Vue 版的差异：Vue 用 `onMounted` + `nextTick` 绑定 IntersectionObserver，
 * React 在 effect（DOM 提交后）绑定一次；`code` / 主题变化走同样的防抖重绘。
 */
export function useMermaidDiagram(
  code: string,
  rootRef: RefObject<HTMLElement | null>,
): UseMermaidDiagramResult {
  const [svgHtml, setSvgHtml] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [inView, setInView] = useState(false)
  const [hasBeenInView, setHasBeenInView] = useState(false)

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const renderGenRef = useRef(0)
  const codeRef = useRef(code)
  const hasBeenInViewRef = useRef(false)

  const doRender = useCallback(async () => {
    if (typeof window === 'undefined') return
    if (!hasBeenInViewRef.current) return

    const trimmed = codeRef.current.trim()
    if (!trimmed) {
      setSvgHtml('')
      setError('')
      setLoading(false)
      return
    }

    const gen = ++renderGenRef.current
    setLoading(true)
    setError('')

    try {
      const svg = await renderMermaidSvg(trimmed, readAppTheme())
      if (gen !== renderGenRef.current) return
      setSvgHtml(svg)
    } catch (e) {
      if (gen !== renderGenRef.current) return
      setSvgHtml('')
      setError(
        e instanceof Error ? e.message : translateCwText('commonDisplay.markdown.diagramRenderFailed'),
      )
    } finally {
      if (gen === renderGenRef.current) setLoading(false)
    }
  }, [])

  const scheduleRender = useCallback(() => {
    if (!hasBeenInViewRef.current) return
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null
      void doRender()
    }, MERMAID_RENDER_DEBOUNCE_MS)
  }, [doRender])

  const activateInView = useCallback(() => {
    setInView(true)
    hasBeenInViewRef.current = true
    setHasBeenInView(true)
    scheduleRender()
  }, [scheduleRender])

  // 视口监听：DOM 提交后拿到 rootRef 元素再 observe
  useEffect(() => {
    const el = rootRef.current
    if (!el) return undefined

    if (typeof IntersectionObserver === 'undefined') {
      activateInView()
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting)
          if (entry.isIntersecting) {
            hasBeenInViewRef.current = true
            setHasBeenInView(true)
            scheduleRender()
          }
        }
      },
      { rootMargin: MERMAID_VIEWPORT_ROOT_MARGIN },
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
    }
  }, [rootRef, activateInView, scheduleRender])

  // 主题切换后重绘
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onAppearanceThemeChanged = () => {
      if (hasBeenInViewRef.current) scheduleRender()
    }
    window.addEventListener(ZCW_APP_THEME_CHANGED_EVENT, onAppearanceThemeChanged)
    return () => {
      window.removeEventListener(ZCW_APP_THEME_CHANGED_EVENT, onAppearanceThemeChanged)
    }
  }, [scheduleRender])

  // code 变化：同步快照并防抖重绘（对应 Vue `watch(() => unref(code), scheduleRender)`）
  useEffect(() => {
    codeRef.current = code
    scheduleRender()
  }, [code, scheduleRender])

  // 卸载：清定时器并让在途渲染结果失效
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
      renderGenRef.current++
    }
  }, [])

  return { svgHtml, loading, error, inView, hasBeenInView }
}