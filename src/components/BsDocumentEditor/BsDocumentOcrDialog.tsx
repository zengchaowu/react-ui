/**
 * 图片 OCR 校对弹窗（React 端）。
 *
 * 与 Vue 端 `BsDocumentOcrDialog.vue` 结构和交互对齐：点击图片工具条
 * 「提取文字」后打开，组件负责从当前 <img> 取 Blob（优先 fetch 当前 src，
 * 失败时用已加载图片走 canvas 降级），调用宿主注入的
 * `BsDocumentImageOcrPort.recognize`，再由用户在可编辑文本框里校对；
 * 确认后通过编辑器控制器执行 `insertImageOcrText` 插入到图片下方。
 *
 * 组件库不直接调用 Work API / OCR provider。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { CwButton } from '../CwButton/CwButton'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwLoading } from '../CwLoading/CwLoading'
import type { BsDocumentImageOcrPort } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import type { DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import { fetchBlobFromUrl } from '@zengchaowu/shared/functions/dom/fetchBlobFromUrl'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import { createDocImageCropFile } from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageCropFile'
import { DOC_IMAGE_FULL_CROP } from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageBlock'
import {
  acquireOverlayBodyScrollLock,
  releaseOverlayBodyScrollLock,
} from '@zengchaowu/ui-shared/constants/overlayBodyScrollLock'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

export interface BsDocumentOcrDialogProps {
  open: boolean
  /** 目标图片在文档模型中的路径：识别端口与插入命令都按它定位 */
  path: number[]
  /** 图片当前 src（优先用它拉取原图） */
  src?: string
  /** 宿主注入的 OCR 端口；缺失时工具条 OCR 入口本应置灰，这里再兜底进错误态 */
  port?: BsDocumentImageOcrPort | null
  /** 编辑器控制器：确认时执行 insertImageOcrText */
  controller?: DocEditorController | null
  /** 取当前已挂载的图片元素：fetch 失败（如跨域）时用 canvas 导出降级 */
  getImageElement?: () => HTMLImageElement | null
  onUpdateOpen: (open: boolean) => void
  /** 确认插入成功后触发，供父组件收起工具条等 */
  onInserted?: () => void
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'input:not([type="hidden"]):not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

type OcrStatus = 'loading' | 'ready' | 'error'
type OcrErrorKind = 'read' | 'recognize'

export function BsDocumentOcrDialog({
  open,
  path,
  src,
  port,
  controller,
  getImageElement,
  onUpdateOpen,
  onInserted,
}: BsDocumentOcrDialogProps) {
  const t = useCommonDocEditorText()

  const panelRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  /** 识别请求序号：关闭 / 重试后让过期结果失效，避免覆盖新状态 */
  const runSeqRef = useRef(0)
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [status, setStatus] = useState<OcrStatus>('loading')
  const [errorKind, setErrorKind] = useState<OcrErrorKind>('recognize')
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)

  /**
   * 取待识别图片的 Blob：
   * 1. 优先 fetch 当前 src（同源带 Cookie，原图字节、无需 canvas）；
   * 2. 失败时若页面上的 <img> 已成功加载且未被跨域污染，用 canvas 导出 PNG 降级。
   */
  const resolveImageBlob = useCallback(async (): Promise<Blob | null> => {
    const img = getImageElement?.() ?? null
    const candidate = src?.trim() || img?.currentSrc || img?.src || ''
    if (candidate) {
      // shared 的 DOM 参考类型与组件库全局 Blob 声明在新版 lib 下不一致；
      // 运行时返回的就是浏览器 Blob，按 ui-shared attachmentPreviewActions 的既有做法收窄
      const fetched = (await fetchBlobFromUrl(candidate, {
        pageHref: typeof window === 'undefined' ? undefined : window.location.href,
      })) as Blob | null
      if (fetched) return fetched
    }
    if (img) {
      // 复用 ui-shared 的浏览器栅格化：整图裁剪即导出当前解码帧的 PNG；
      // 跨域画布污染 / 图片未解码完成时其内部返回 null，由调用方走错误态
      const rasterized = await createDocImageCropFile({ image: img, crop: DOC_IMAGE_FULL_CROP })
      if (rasterized) return rasterized
    }
    return null
  }, [getImageElement, src])

  /** 执行一次识别；错误态的「重新识别」按钮也走这里 */
  const runRecognize = useCallback(async () => {
    const seq = ++runSeqRef.current
    setStatus('loading')
    setErrorKind('recognize')
    setCopied(false)
    try {
      const image = await resolveImageBlob()
      if (seq !== runSeqRef.current) return
      if (!image) {
        setErrorKind('read')
        setStatus('error')
        return
      }
      if (!port) {
        setErrorKind('recognize')
        setStatus('error')
        return
      }
      const result = await port.recognize({ path, image, src })
      if (seq !== runSeqRef.current) return
      setText(result?.text ?? '')
      setStatus('ready')
      requestAnimationFrame(() => textareaRef.current?.focus())
    } catch {
      if (seq !== runSeqRef.current) return
      setErrorKind('recognize')
      setStatus('error')
    }
  }, [path, port, resolveImageBlob, src])

  /** 打开时重置状态、加滚动锁并立即识别；关闭 / 卸载时让在途结果失效并释放锁 */
  useEffect(() => {
    if (!open) return undefined
    runSeqRef.current += 1
    setText('')
    setCopied(false)
    setStatus('loading')
    setErrorKind('recognize')
    acquireOverlayBodyScrollLock()
    const raf = requestAnimationFrame(() => panelRef.current?.focus())
    void runRecognize()
    return () => {
      runSeqRef.current += 1
      cancelAnimationFrame(raf)
      if (copiedTimerRef.current != null) {
        clearTimeout(copiedTimerRef.current)
        copiedTimerRef.current = null
      }
      releaseOverlayBodyScrollLock()
    }
    // 仅在 open 翻转时初始化；runRecognize 随 path/port 引用变化不重新触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  /** Esc 全局兜底：焦点被移出面板时仍可关闭 */
  useEffect(() => {
    if (!open) return undefined
    function onWindowKeydown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onUpdateOpen(false)
    }
    window.addEventListener('keydown', onWindowKeydown, true)
    return () => window.removeEventListener('keydown', onWindowKeydown, true)
  }, [open, onUpdateOpen])

  async function copyText() {
    if (!text) return
    const ok = await copyTextToClipboard(text)
    showMessage(
      ok ? t('commonDocEditor.blockCopied') : t('commonDocEditor.blockCopyFailed'),
      ok ? 'success' : 'error',
    )
    if (!ok) return
    setCopied(true)
    if (copiedTimerRef.current != null) clearTimeout(copiedTimerRef.current)
    copiedTimerRef.current = setTimeout(() => {
      copiedTimerRef.current = null
      setCopied(false)
    }, 1600)
  }

  /** 确认：把校对后的文本按段落插入图片下方，命令由 shared 实现 */
  function confirmInsert() {
    if (status !== 'ready' || !text.trim() || !controller) return
    controller.execute({ type: 'insertImageOcrText', path, text })
    onInserted?.()
    onUpdateOpen(false)
  }

  /** Tab 在弹窗内循环；Esc 关闭 */
  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onUpdateOpen(false)
      return
    }
    if (event.key !== 'Tab' || !panelRef.current) return
    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement as HTMLElement | null
    if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function onOverlayPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    // 只响应遮罩本身的按下，点面板内部（含滚动条）不关闭
    if (event.target === event.currentTarget) onUpdateOpen(false)
  }

  if (!open) return null

  const canConfirm = status === 'ready' && text.trim().length > 0 && !!controller

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-[var(--mask-active)] p-4"
      role="presentation"
      onPointerDown={onOverlayPointerDown}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex max-h-[85vh] w-full max-w-[32rem] flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-[var(--shadow-2)] outline-none"
        role="dialog"
        aria-modal="true"
        aria-label={t('commonDocEditor.imageOcr')}
        onKeyDown={onPanelKeyDown}
      >
        {/* 头部：标题 + 关闭 */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] px-4">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-color-primary)]">
            {t('commonDocEditor.imageOcr')}
          </h2>
          <CwButton
            shape="circle"
            variant="text"
            size="small"
            aria-label={t('commonDocEditor.close')}
            onClick={() => onUpdateOpen(false)}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={0.9} />
          </CwButton>
        </div>

        {/* 内容：loading / 错误 + 重试 / 可编辑校对文本 */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {status === 'loading' ? (
            <div
              className="flex h-48 flex-col items-center justify-center gap-2 text-xs text-[var(--text-color-tertiary)]"
              role="status"
              aria-live="polite"
            >
              <CwLoading type="spinner" size="medium" />
              <span>{t('commonDocEditor.ocrLoading')}</span>
            </div>
          ) : null}

          {status === 'error' ? (
            <div
              className="flex h-48 flex-col items-center justify-center gap-3 px-4 text-center"
              role="alert"
            >
              <span className="text-xs text-[var(--danger-color-6)]">
                {errorKind === 'read'
                  ? t('commonDocEditor.ocrImageReadFailed')
                  : t('commonDocEditor.ocrError')}
              </span>
              <CwButton size="small" variant="outline" onClick={() => void runRecognize()}>
                {t('commonDocEditor.ocrRetry')}
              </CwButton>
            </div>
          ) : null}

          {status === 'ready' ? (
            <div className="flex flex-col gap-2">
              <label
                htmlFor="bs-doc-ocr-text"
                className="text-xs font-medium text-[var(--text-color-secondary)]"
              >
                {t('commonDocEditor.ocrTextLabel')}
              </label>
              <textarea
                id="bs-doc-ocr-text"
                ref={textareaRef}
                value={text}
                rows={10}
                className="w-full resize-y rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] px-3 py-2 text-sm leading-6 text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
                placeholder={t('commonDocEditor.ocrPlaceholder')}
                onChange={(event) => setText(event.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <CwButton size="small" variant="outline" onClick={() => void runRecognize()}>
                  {t('commonDocEditor.ocrRetry')}
                </CwButton>
                <CwButton size="small" variant="outline" disabled={!text} onClick={() => void copyText()}>
                  <CwIcon
                    name={copied ? 'common--status--check-line' : 'common--action--copy-line'}
                    prefix="icon"
                    size={0.85}
                    className="mr-1"
                  />
                  {copied ? t('commonDocEditor.blockCopied') : t('commonDocEditor.blockCopy')}
                </CwButton>
              </div>
            </div>
          ) : null}
        </div>

        {/* 底部操作：取消 / 确认插入 */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-color)] px-4 py-3">
          <CwButton variant="outline" onClick={() => onUpdateOpen(false)}>
            {t('commonDocEditor.commentCancel')}
          </CwButton>
          <CwButton type="primary" disabled={!canConfirm} onClick={confirmInsert}>
            {t('commonDocEditor.ocrInsert')}
          </CwButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default BsDocumentOcrDialog
