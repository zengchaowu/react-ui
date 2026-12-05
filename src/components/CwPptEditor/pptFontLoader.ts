import type { CwPptEmbeddedFont } from '@zengchaowu/ui-shared/components/CwPptEditor/types'
// Worker 必须内联进产物：lib 模式下 new URL('./x.ts', import.meta.url) 会内联成无法执行的原始源码，
// 而独立 worker 资源在消费方应用里的 /assets/* 绝对路径会 404。inline 在构建时把打包结果做成 blob，产物自包含
import FontDecompressWorker from '@zengchaowu/ui-shared-office/CwPptEditor/fontDecompress.worker?worker&inline'

/**
 * PPT 内嵌字体的解压与注册。
 *
 * EOT → TTF 是纯同步循环（单字体可达数秒），一律丢给 Worker；Worker 不可用时才降级主线程。
 * 所有状态（已注册集合、Worker 句柄、在途任务）封装在工厂闭包里，组件卸载时调 `dispose()`。
 */

/** 字体加载器对外能力 */
export interface PptFontLoader {
  /** 注册整份文稿的内嵌字体（已注册的跳过），返回「全部字体就绪」的 Promise */
  registerDeckFonts: (fonts?: CwPptEmbeddedFont[]) => Promise<void>
  /** 诊断日志：实测渲染后文字元素实际拿到的 font-family */
  logRenderedFonts: (probe: Element | null, deckFontFamily?: string) => void
  /** 终止 Worker 并中断在途任务 */
  dispose: () => void
}

/**
 * 创建内嵌字体加载器。
 *
 * @returns 字体注册 / 诊断 / 释放能力
 */
export function createPptFontLoader(): PptFontLoader {
  /** 已注册的字体（family|weight|style），避免重复 FontFace 加载 */
  const registeredFonts = new Set<string>()
  /** 字体解压 Worker：创建一次复用；创建或加载失败则整体降级到主线程 */
  let worker: Worker | null = null
  let workerBroken = false
  let taskSeq = 0
  const tasks = new Map<
    number,
    { resolve: (ttf: Uint8Array) => void; reject: (error: Error) => void }
  >()

  function failTasks(error: Error): void {
    for (const task of tasks.values()) task.reject(error)
    tasks.clear()
  }

  function getWorker(): Worker | null {
    if (workerBroken || typeof Worker === 'undefined') return null
    if (worker) return worker
    try {
      const created = new FontDecompressWorker()
      created.onmessage = (
        event: MessageEvent<{ id: number; ttf?: Uint8Array; message?: string }>,
      ) => {
        const task = tasks.get(event.data.id)
        if (!task) return
        tasks.delete(event.data.id)
        if (event.data.ttf) task.resolve(event.data.ttf)
        else task.reject(new Error(event.data.message || '字体解压失败'))
      }
      // Worker 脚本加载失败：中断在途任务并整体降级，避免每个字体都要卡在主线程解压一次
      created.onerror = () => {
        failTasks(new Error('字体解压 Worker 加载失败'))
        created.terminate()
        worker = null
        workerBroken = true
      }
      worker = created
      return worker
    } catch (err) {
      console.warn('[CwPptEditor] 无法创建字体解压 Worker，将退回主线程', err)
      workerBroken = true
      return null
    }
  }

  async function decompressFont(bytes: Uint8Array): Promise<Uint8Array> {
    const activeWorker = getWorker()
    if (!activeWorker) {
      // 只有 Worker 不可用的宿主才降级到主线程，优先保证字体能用
      const { eotToTtf } = await import('@zengchaowu/ui-shared-office/mtx-decompressor')
      return eotToTtf(bytes)
    }
    return new Promise<Uint8Array>((resolve, reject) => {
      const id = ++taskSeq
      tasks.set(id, { resolve, reject })
      activeWorker.postMessage({ id, bytes })
    })
  }

  /** 注册单个内嵌字体：Worker 解压 → Blob URL → FontFace，顺带省掉十几 MB 的 base64 编解码 */
  async function registerFont(
    font: CwPptEmbeddedFont,
    key: string,
    weight: string,
    style: string,
  ): Promise<void> {
    const started = performance.now()
    try {
      const ttf = await decompressFont(font.bytes)
      // ttf 由 Worker 转移而来，底层一定是独占 ArrayBuffer（TS 的类型无法表达这一点，显式收窄）
      const url = URL.createObjectURL(new Blob([ttf as BlobPart], { type: 'font/ttf' }))
      try {
        const face = new FontFace(font.family, `url(${url})`, { weight, style })
        document.fonts.add(await face.load())
        const cost = Math.round(performance.now() - started)
        console.log(
          `[CwPptEditor] 内嵌字体注册成功 ${key}，TTF ${ttf.length} bytes，耗时 ${cost}ms，status=${face.status}`,
        )
      } finally {
        URL.revokeObjectURL(url)
      }
    } catch (err) {
      // 注册失败时清掉标记，后续仍可重试，并回退到系统字体
      registeredFonts.delete(key)
      console.warn(`[CwPptEditor] 内嵌字体 ${key} 注册失败，已回退系统字体`, err)
    }
  }

  async function registerDeckFonts(fonts?: CwPptEmbeddedFont[]): Promise<void> {
    if (!fonts?.length) {
      console.log('[CwPptEditor] 无可注册的内嵌字体，文字将使用系统字体回退')
      return
    }
    if (typeof FontFace === 'undefined') {
      console.warn('[CwPptEditor] 当前环境不支持 FontFace，内嵌字体无法注册')
      return
    }
    const pending: Promise<void>[] = []
    for (const font of fonts) {
      const weight = font.weight ?? '400'
      const style = font.style ?? 'normal'
      const key = `${font.family}|${weight}|${style}`
      if (registeredFonts.has(key)) {
        console.log(`[CwPptEditor] 内嵌字体 ${key} 已注册过，跳过`)
        continue
      }
      registeredFonts.add(key)
      pending.push(registerFont(font, key, weight, style))
    }
    await Promise.all(pending)
    const families = [...document.fonts].map(
      (item) => `${item.family}|${item.weight}|${item.style}|${item.status}`,
    )
    console.log(
      `[CwPptEditor] document.fonts.size=${document.fonts.size}\n  ${families.join('\n  ')}`,
    )
  }

  function logRenderedFonts(probe: Element | null, deckFontFamily?: string): void {
    // 段落类的类名含 Tailwind 任意值（如 [font-synthesis:weight]），无法用于拼接 CSS 选择器，这里用标签选择器
    if (!probe) {
      console.log('[CwPptEditor] 当前页没有可探测的文字元素')
      return
    }
    try {
      const computed = getComputedStyle(probe)
      // font 简写要求「字重在前、字号在后」，顺序写错会让 check() 直接抛 SyntaxError
      const available = deckFontFamily
        ? document.fonts.check(`${computed.fontWeight} ${computed.fontSize} "${deckFontFamily}"`)
        : 'n/a'
      console.log(
        `[CwPptEditor] 渲染实测：computed font-family = ${computed.fontFamily}\n` +
          `  document.fonts.check(${computed.fontWeight} ${computed.fontSize} "${deckFontFamily ?? ''}") = ${available}`,
      )
    } catch (err) {
      console.warn('[CwPptEditor] 渲染实测日志失败', err)
    }
  }

  function dispose(): void {
    if (worker) {
      worker.terminate()
      worker = null
    }
    failTasks(new Error('组件已卸载'))
  }

  return { registerDeckFonts, logRenderedFonts, dispose }
}