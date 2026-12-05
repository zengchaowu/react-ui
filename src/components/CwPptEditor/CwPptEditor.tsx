import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { PointerEvent as ReactPointerEvent, UIEvent as ReactUIEvent } from 'react'
import CwDiv from '../CwDiv'
import type { CwDivHandle } from '../CwDiv/CwDiv'
import { resolveCwDivViewport } from '../CwDiv/resolveCwDivViewport'
import { CwLoading } from '../CwLoading'
import { pptEditorBase } from '@zengchaowu/ui-shared/components/CwPptEditor/styles'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwPptEditor/texts'
import type { CwPptEditorHandle, CwPptEditorProps } from './types'
import type { CwPptBox, CwPptDeck } from '@zengchaowu/ui-shared/components/CwPptEditor/types'
import { tokenSolidColors } from '@zengchaowu/ui-shared/assets/tokens/tokenSolidColors'
import {
  blankSlide,
  cloneDeck,
  createBlankDeck,
  createId,
  deckToArrayBuffer,
  parsePptx,
  readPptSource,
  sameDeck,
} from '@zengchaowu/ui-shared-office/CwPptEditor/pptx'
import CwPptSlideStack from './CwPptSlideStack'
import { createPptFontLoader } from './pptFontLoader'
import type { PptSlideSlot } from './CwPptSlideStack'

const SLIDE_GAP = 12

/**
 * PPT 编辑器（React 版）。
 *
 * 父级只做状态编排：文稿读写、当前页 / 选中框、虚拟滚动视口；
 * 元素样式与几何计算在 `pptSlideStyles`，内嵌字体解压在 `pptFontLoader`，
 * 幻灯片栈渲染在 `CwPptSlideStack`。
 */
export const CwPptEditor = forwardRef<CwPptEditorHandle, CwPptEditorProps>(
  function CwPptEditor(
    {
      modelValue,
      src = null,
      mode = 'edit',
      readonly = false,
      texts: textsProp,
      className,
      onModelValueChange,
      onChange,
      onError,
      ...rest
    },
    ref,
  ) {
    const texts = { ...defaultTexts, ...(textsProp ?? {}) }
    const previewing = mode === 'preview' || readonly

    const [deck, setDeck] = useState<CwPptDeck>(() =>
      modelValue ? cloneDeck(modelValue) : createBlankDeck(),
    )
    const [loading, setLoading] = useState(src != null && modelValue == null)
    const [error, setError] = useState('')
    const [selected, setSelected] = useState(0)
    const [selectedBox, setSelectedBox] = useState('')
    const [stageWidth, setStageWidth] = useState(960)
    const stageRef = useRef<CwDivHandle | null>(null)

    // 文本框拖拽/输入走原地变更（与 Vue 的响应式变更一致），用 ref 保证始终拿到最新 deck
    const deckRef = useRef(deck)
    useEffect(() => {
      deckRef.current = deck
    }, [deck])

    const textsRef = useRef(texts)
    useEffect(() => {
      textsRef.current = texts
    })

    const [viewportTop, setViewportTop] = useState(0)
    const [viewportHeight, setViewportHeight] = useState(0)

    const slideLabel = (() => {
      const total = deck.slides.length
      const index = total ? Math.min(selected, total - 1) + 1 : 0
      return texts.slideText.replace('{current}', String(index)).replace('{total}', String(total))
    })()

    const slideWidth = Math.max(160, stageWidth - 32)
    const slideHeight = slideWidth / (deck.width / Math.max(deck.height, 1))

    function layoutsFor(target: CwPptDeck): PptSlideSlot[] {
      let top = 0
      const height = slideHeight
      return target.slides.map((_, index) => {
        const slot = { index, top, height }
        top += height + SLIDE_GAP
        return slot
      })
    }

    const layouts = useMemo(() => layoutsFor(deck), [deck, slideHeight])

    const totalHeight = (() => {
      const last = layouts[layouts.length - 1]
      return last ? last.top + last.height : 0
    })()

    /**
     * 只渲染视口附近的幻灯片：22 页一次性挂载会让首屏同时解码十几 MB 的图片并布局全部内容。
     * 幻灯片用绝对定位按 top 摆放，因此隐藏未进入视口的页不会影响滚动几何。
     * 向外多留一页高度作为缓冲，避免快速滚动时出现空白。选中页始终保留（可能被程序化滚动到）。
     */
    const visibleSlots = (() => {
      const buffer = slideHeight
      const top = viewportTop - buffer
      const bottom = viewportTop + (viewportHeight || slideHeight) + buffer
      return layouts.filter((slot) => {
        if (slot.index === selected) return true
        return slot.top + slot.height > top && slot.top < bottom
      })
    })()

    function stageViewport() {
      return resolveCwDivViewport(stageRef.current)
    }

    function syncViewport() {
      const stage = stageViewport()
      if (!stage) return
      setViewportTop(stage.scrollTop)
      setViewportHeight(stage.clientHeight)
    }

    /* ------------------------------ 文稿变更 ------------------------------ */

    function publish() {
      const next = cloneDeck(deckRef.current)
      onModelValueChange?.(next)
      onChange?.(next)
    }

    function patch(change: (deck: CwPptDeck) => void): CwPptDeck {
      const next = cloneDeck(deckRef.current)
      change(next)
      deckRef.current = next
      setDeck(next)
      setSelected((prev) => Math.min(prev, Math.max(next.slides.length - 1, 0)))
      publish()
      return next
    }

    function addText() {
      patch((next) => {
        const slide = next.slides[Math.min(selected, Math.max(next.slides.length - 1, 0))]
        if (!slide) return
        const box: CwPptBox = {
          id: createId('box'),
          x: 0.12,
          y: Math.min(0.7, 0.12 + slide.boxes.length * 0.06),
          w: 0.4,
          h: 0.12,
          text: '',
          fontSize: 18,
          color: tokenSolidColors.docInk,
          fill: '',
          align: 'left',
          z: slide.boxes.length + slide.images.length + (slide.lines?.length ?? 0),
        }
        slide.boxes.push(box)
        setSelectedBox(box.id)
      })
    }

    function addSlide() {
      const nextSelected = Math.min(selected + 1, deckRef.current.slides.length)
      const next = patch((target) => {
        target.slides.splice(nextSelected, 0, blankSlide(target.slides.length + 1))
      })
      setSelected(nextSelected)
      setSelectedBox('')
      scrollSelectedIntoView(next, nextSelected)
    }

    function deleteSlide() {
      if (deckRef.current.slides.length < 2) return
      const nextSelected = Math.max(0, Math.min(selected, deckRef.current.slides.length - 2))
      const next = patch((target) => {
        target.slides.splice(selected, 1)
      })
      setSelected(nextSelected)
      setSelectedBox('')
      scrollSelectedIntoView(next, nextSelected)
    }

    function scrollSelectedIntoView(deckForLayout: CwPptDeck, index: number) {
      // nextTick → rAF：等幻灯片栈按新 deck 渲染完成再滚动
      requestAnimationFrame(() => {
        const stage = stageViewport()
        const slot = layoutsFor(deckForLayout)[index]
        if (!stage || !slot) return
        const viewTop = stage.scrollTop
        const viewBottom = viewTop + stage.clientHeight
        if (slot.top >= viewTop && slot.top + slot.height <= viewBottom) return
        stage.scrollTo({ top: Math.max(0, slot.top - 16) })
      })
    }

    function onScroll(event?: ReactUIEvent<HTMLDivElement>) {
      const stage =
        event?.currentTarget instanceof HTMLElement ? event.currentTarget : stageViewport()
      if (!stage) return
      setViewportTop(stage.scrollTop)
      setViewportHeight(stage.clientHeight)
      const mark = stage.scrollTop + Math.min(48, stage.clientHeight / 3)
      let next = 0
      for (const slot of layouts) {
        if (slot.top <= mark) next = slot.index
      }
      if (next !== selected) setSelected(next)
    }

    function onBoxInput(box: CwPptBox, value: string) {
      if (box.text === value) return
      box.text = value
      publish()
    }

    function onBoxPointerDown(
      slideIndex: number,
      box: CwPptBox,
      event: ReactPointerEvent<HTMLDivElement>,
    ) {
      setSelected(slideIndex)
      if (!box.text && box.fill) return
      setSelectedBox(box.id)
      if (previewing) return
      if ((event.target as HTMLElement).tagName === 'TEXTAREA') return
      const slide = (event.currentTarget as HTMLElement).parentElement
      if (!slide) return
      const rect = slide.getBoundingClientRect()
      const origin = { x: box.x, y: box.y, clientX: event.clientX, clientY: event.clientY }
      const move = (ev: PointerEvent) => {
        box.x = Math.min(
          1 - box.w,
          Math.max(0, origin.x + (ev.clientX - origin.clientX) / rect.width),
        )
        box.y = Math.min(
          1 - box.h,
          Math.max(0, origin.y + (ev.clientY - origin.clientY) / rect.height),
        )
        // 原地变更后触发重渲染（与 Vue 响应式重渲染对应）
        setDeck({ ...deckRef.current })
      }
      const up = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        publish()
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    }

    /* ------------------------------ 文稿加载 ------------------------------ */

    const fontLoaderRef = useRef<ReturnType<typeof createPptFontLoader> | null>(null)
    if (!fontLoaderRef.current) fontLoaderRef.current = createPptFontLoader()
    const fontLoader = fontLoaderRef.current

    const pendingPostLoadRef = useRef<{
      started: number
      fontReady: Promise<void> | null
    } | null>(null)

    async function loadSource(source: NonNullable<CwPptEditorProps['src']>) {
      const started = performance.now()
      setLoading(true)
      setError('')
      let fontReady: Promise<void> | null = null
      try {
        const buffer = await readPptSource(source)
        const parsed = await parsePptx(buffer)
        deckRef.current = parsed
        setDeck(parsed)
        setSelected(0)
        setSelectedBox('')
        // 字体解压跑在 Worker 里，这里不等它：先把幻灯片渲染出来，字体就绪后浏览器会自动重绘
        fontReady = fontLoader.registerDeckFonts(parsed.fonts)
      } catch (err) {
        console.warn('[CwPptEditor] 解析 pptx 失败', err)
        setError(textsRef.current.loadError)
        const blank = createBlankDeck()
        const empty: CwPptDeck = { ...blank, slides: [] }
        deckRef.current = empty
        setDeck(empty)
        onError?.({ message: textsRef.current.loadError, cause: err })
      } finally {
        setLoading(false)
      }
      pendingPostLoadRef.current = { started, fontReady }
    }

    useEffect(() => {
      if (src == null) return
      void loadSource(src)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [src])

    // 幻灯片栈在 loading 结束后才渲染，需等到 DOM 更新后才能探到文字元素
    useLayoutEffect(() => {
      if (loading) return
      const pending = pendingPostLoadRef.current
      if (!pending) return
      pendingPostLoadRef.current = null
      // 换文稿后选中页回到第 1 页，滚动位置需一并复位，否则虚拟化会按旧 scrollTop 渲染到无关区域
      stageViewport()?.scrollTo({ top: 0 })
      syncViewport()
      console.log(
        `[CwPptEditor] 首屏渲染完成 +${Math.round(performance.now() - pending.started)}ms（字体仍在后台解压）`,
      )
      // 字体注册完成后才探测，日志才能反映真实生效情况
      void (pending.fontReady ?? Promise.resolve()).then(() =>
        fontLoader.logRenderedFonts(
          stageViewport()?.querySelector('p') ?? null,
          deckRef.current.fonts?.[0]?.family,
        ),
      )
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading])

    useEffect(() => {
      if (!modelValue || sameDeck(modelValue, deckRef.current)) return
      const next = cloneDeck(modelValue)
      deckRef.current = next
      setDeck(next)
      setSelected((prev) => Math.min(prev, Math.max(next.slides.length - 1, 0)))
      void fontLoader.registerDeckFonts(next.fonts)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modelValue])

    useEffect(() => {
      void fontLoader.registerDeckFonts(deckRef.current.fonts)
      const stage = stageViewport()
      if (!stage) return
      setStageWidth(stage.clientWidth || stageWidth)
      syncViewport()
      const resizeObserver = new ResizeObserver(() => {
        setStageWidth(stage.clientWidth || stageWidth)
        syncViewport()
      })
      resizeObserver.observe(stage)
      return () => {
        resizeObserver.disconnect()
        fontLoader.dispose()
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useImperativeHandle(
      ref,
      () => ({
        async toArrayBuffer() {
          return deckToArrayBuffer(deckRef.current)
        },
      }),
      [],
    )

    return (
      <div {...rest} className={[pptEditorBase.root, className].filter(Boolean).join(' ')}>
        <div className={pptEditorBase.toolbar}>
          <span className={pptEditorBase.pageLabel}>{slideLabel}</span>
          {error ? <span className={pptEditorBase.statusError}>{error}</span> : null}
          <div className={pptEditorBase.actions}>
            {!previewing ? (
              <>
                <button type="button" className={pptEditorBase.action} onClick={addText}>
                  {texts.addText}
                </button>
                <button type="button" className={pptEditorBase.action} onClick={addSlide}>
                  {texts.addSlide}
                </button>
                <button
                  type="button"
                  className={pptEditorBase.action}
                  disabled={deck.slides.length < 2}
                  onClick={deleteSlide}
                >
                  {texts.deleteSlide}
                </button>
              </>
            ) : null}
          </div>
        </div>
        <div className={pptEditorBase.stage}>
          <CwDiv ref={stageRef} className="h-full" persistScrollbar onScroll={onScroll}>
            {!loading ? (
              <CwPptSlideStack
                deck={deck}
                visibleSlots={visibleSlots}
                selected={selected}
                selectedBox={selectedBox}
                previewing={previewing}
                metrics={{ slideWidth, slideHeight, deckHeight: deck.height }}
                stackWidth={slideWidth}
                stackHeight={totalHeight}
                onSlideSelect={setSelected}
                onBoxPointerDown={onBoxPointerDown}
                onBoxInput={onBoxInput}
              />
            ) : null}
          </CwDiv>
          {loading ? (
            <div className={pptEditorBase.loading}>
              <CwLoading type="spinner" size="small" />
              <span className={pptEditorBase.loadingText}>{texts.loadingText}</span>
            </div>
          ) : null}
        </div>
      </div>
    )
  },
)

export default CwPptEditor