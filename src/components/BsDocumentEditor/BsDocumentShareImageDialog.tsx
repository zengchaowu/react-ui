/**
 * 块分享为图片的预览与导出弹窗（React 端）。
 *
 * 与 Vue 端 BsDocumentShareImageDialog.vue 对齐：截图由注入端口完成，
 * 组件只负责预览、loading / 错误重试、下载与复制反馈。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CwButton } from '../CwButton/CwButton'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwLoading } from '../CwLoading/CwLoading'
import type { BsDocumentBlockImagePort } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import {
  acquireOverlayBodyScrollLock,
  releaseOverlayBodyScrollLock,
} from '@zengchaowu/ui-shared/constants/overlayBodyScrollLock'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'

export interface BsDocumentShareImageDialogProps {
  open: boolean
  port?: BsDocumentBlockImagePort | null
  path: number[]
  element?: HTMLElement | null
  title?: string
  onUpdateOpen: (open: boolean) => void
}

type CaptureStatus = 'loading' | 'ready' | 'error'

export function BsDocumentShareImageDialog({
  open,
  port,
  path,
  element,
  title,
  onUpdateOpen,
}: BsDocumentShareImageDialogProps) {
  const t = useCommonDocEditorText()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const activeUrlRef = useRef<string | null>(null)
  const captureSeqRef = useRef(0)
  const [previewUrl, setPreviewUrl] = useState('')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [status, setStatus] = useState<CaptureStatus>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [copying, setCopying] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [retrySeq, setRetrySeq] = useState(0)

  const filename = (() => {
    const raw = (title || '')
      .trim()
      .replace(/[\\/:*?"<>|\r\n\t]+/g, '-')
      .slice(0, 80)
    return `${raw || `doc-block-${path.join('-')}`}.png`
  })()

  const revokePreview = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current)
      activeUrlRef.current = null
    }
    setPreviewUrl('')
  }, [])

  const capture = useCallback(async () => {
    if (!open) return
    const seq = ++captureSeqRef.current
    if (!port || !element) {
      setStatus('error')
      setErrorMessage(t('commonDocEditor.shareImageCaptureError'))
      return
    }
    setStatus('loading')
    setErrorMessage('')
    revokePreview()
    try {
      const result = await port.captureBlockImage({ path, element })
      if (seq !== captureSeqRef.current || !open) return
      if (!(result instanceof Blob) || result.size === 0) throw new Error('Empty block image')
      const url = URL.createObjectURL(result)
      activeUrlRef.current = url
      setBlob(result)
      setPreviewUrl(url)
      setStatus('ready')
    } catch {
      if (seq !== captureSeqRef.current || !open) return
      setBlob(null)
      setStatus('error')
      setErrorMessage(t('commonDocEditor.shareImageCaptureError'))
    }
  }, [element, open, path, port, revokePreview, t])

  useEffect(() => {
    if (open) {
      acquireOverlayBodyScrollLock()
      void capture()
      const onWindowKeydown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onUpdateOpen(false)
        }
      }
      window.addEventListener('keydown', onWindowKeydown, true)
      return () => {
        captureSeqRef.current += 1
        releaseOverlayBodyScrollLock()
        window.removeEventListener('keydown', onWindowKeydown, true)
        revokePreview()
        setBlob(null)
        setStatus('loading')
        setErrorMessage('')
      }
    }
    return undefined
  }, [capture, onUpdateOpen, open, revokePreview, retrySeq])

  useEffect(() => () => revokePreview(), [revokePreview])

  function requestClose() {
    if (copying || downloading) return
    onUpdateOpen(false)
  }

  async function handleDownload() {
    if (!blob || !port || downloading) return
    setDownloading(true)
    try {
      if (port.downloadBlockImage) {
        port.downloadBlockImage({ path, blob, filename })
      } else {
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = filename
        anchor.click()
        URL.revokeObjectURL(url)
      }
      showMessage(t('commonDocEditor.shareImageDownloaded'), 'success')
    } catch {
      showMessage(t('commonDocEditor.shareImageDownloadFailed'), 'error')
    } finally {
      setDownloading(false)
    }
  }

  async function handleCopy() {
    if (!blob || !port || copying) return
    if (!port.copyBlockImage) {
      showMessage(t('commonDocEditor.shareImageCopyUnsupported'), 'warning')
      return
    }
    setCopying(true)
    try {
      await port.copyBlockImage({ path, blob })
      showMessage(t('commonDocEditor.shareImageCopied'), 'success')
    } catch {
      showMessage(t('commonDocEditor.shareImageCopyFailed'), 'error')
    } finally {
      setCopying(false)
    }
  }

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-index-modal)] flex items-center justify-center bg-[var(--mask-active)] p-4"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div
        ref={panelRef}
        className="flex max-h-[88vh] w-full max-w-[42rem] flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-[var(--shadow-2)]"
        role="dialog"
        aria-modal="true"
        aria-label={t('commonDocEditor.shareImageDialogTitle')}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            requestClose()
          }
        }}
      >
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] px-4">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-color-primary)]">
            {t('commonDocEditor.shareImageDialogTitle')}
          </h2>
          <CwButton
            shape="circle"
            variant="text"
            size="small"
            aria-label={t('commonDocEditor.close')}
            disabled={copying || downloading}
            onClick={requestClose}
          >
            <CwIcon name="common--status--close-line" prefix="icon" size={0.9} />
          </CwButton>
        </div>

        <div className="min-h-[18rem] flex-1 overflow-auto bg-[var(--bg-color-secondary-container)] p-4">
          {status === 'loading' ? (
            <div className="flex min-h-[16rem] flex-col items-center justify-center gap-3 text-[var(--text-color-secondary)]">
              <CwLoading size="medium" />
              <span className="text-sm">{t('commonDocEditor.shareImageLoading')}</span>
            </div>
          ) : null}

          {status === 'error' ? (
            <div className="flex min-h-[16rem] flex-col items-center justify-center gap-3 text-center">
              <CwIcon
                name="common--status--error-warning-line"
                prefix="icon"
                size={2.2}
                className="text-[var(--danger-color-6)]"
              />
              <p className="max-w-[26rem] text-sm text-[var(--text-color-secondary)]">{errorMessage}</p>
              <CwButton
                type="primary"
                size="small"
                onClick={() => {
                  setRetrySeq((value) => value + 1)
                }}
              >
                {t('commonDocEditor.shareImageRetry')}
              </CwButton>
            </div>
          ) : null}

          {status === 'ready' && previewUrl ? (
            <div className="flex justify-center">
              <img
                src={previewUrl}
                alt={title || t('commonDocEditor.shareImageDialogTitle')}
                className="max-h-[62vh] max-w-full rounded-lg border border-[var(--border-color)] bg-white object-contain shadow-sm"
              />
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-color)] px-4 py-3">
          <CwButton
            variant="outline"
            size="small"
            disabled={status !== 'ready' || !blob || copying || downloading}
            onClick={handleCopy}
          >
            <CwIcon name="common--action--file-copy-line" prefix="icon" size={0.85} className="mr-1" />
            {copying ? t('commonDocEditor.shareImageCopying') : t('commonDocEditor.shareImageCopy')}
          </CwButton>
          <CwButton
            type="primary"
            size="small"
            loading={downloading}
            disabled={status !== 'ready' || !blob || copying}
            onClick={handleDownload}
          >
            <CwIcon name="common--action--download-line" prefix="icon" size={0.85} className="mr-1" />
            {t('commonDocEditor.shareImageDownload')}
          </CwButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default BsDocumentShareImageDialog
