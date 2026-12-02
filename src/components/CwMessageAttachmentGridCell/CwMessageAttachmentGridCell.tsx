import CwFileIcon from '../CwFileIcon/CwFileIcon'
import CwIcon from '../CwIcon/CwIcon'
import CwTruncateText from '../CwTruncateText/CwTruncateText'
import type { CwMessageAttachmentGridCellProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

/** 消息附件格：文件图标 + 名称，下载中自下而上填充进度 */
export default function CwMessageAttachmentGridCell({
  displayName,
  isDownloading = false,
  downloadProgress,
  onPreview,
  onDownload,
}: CwMessageAttachmentGridCellProps) {
  const t = useCwText()

  const previewAriaLabel = t('commonChatShell.attachment.previewAttachment', {
    name: displayName,
  })

  const numericDownloadPercent =
    typeof downloadProgress === 'number' && Number.isFinite(downloadProgress)
      ? Math.min(100, Math.max(0, downloadProgress))
      : null

  const showDownloadProgressBg = isDownloading

  /** 下载中隐藏悬浮下载条，避免 focus-within 导致点击后一直显示 */
  const showDownloadOverlay = !isDownloading

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-2 px-0.5 py-1.5">
      <div
        className="group relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-[var(--radius-default)] bg-[var(--bg-color-secondarycomponent)] outline-none"
        role="button"
        tabIndex={0}
        aria-label={previewAriaLabel}
        title={displayName}
        onClick={() => onPreview?.()}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onPreview?.()
        }}
      >
        {/* 自下而上填充；勿在图标外包不透明底，否则会完全挡住进度层 */}
        {showDownloadProgressBg ? (
          <div
            className="pointer-events-none absolute inset-0 z-[var(--z-index-above)] overflow-hidden"
            aria-hidden="true"
          >
            {numericDownloadPercent != null ? (
              <div
                className="absolute inset-x-0 bottom-0 bg-[color-mix(in_srgb,var(--brand-color-6)_24%,transparent)] transition-[height] duration-150 ease-out"
                style={{ height: `${numericDownloadPercent}%` }}
              />
            ) : (
              <div className="absolute inset-x-0 bottom-0 h-[42%] bg-[color-mix(in_srgb,var(--brand-color-6)_24%,transparent)] animate-[cw-chat-attachment-download-indeterminate-rise_1.05s_ease-in-out_infinite]" />
            )}
          </div>
        ) : null}
        <div className="relative z-[var(--z-index-above-high)] flex h-full w-full items-center justify-center">
          <CwFileIcon
            path={displayName}
            isDirectory={false}
            size={1.75}
            className="pointer-events-none shrink-0 select-none"
          />
        </div>
        {showDownloadOverlay ? (
          <div
            role="button"
            tabIndex={0}
            className="absolute inset-x-0 bottom-0 z-[var(--z-index-above-top)] flex cursor-pointer items-center justify-center rounded-b-[var(--radius-default)] bg-[var(--overlay-scrim-video)] py-0.5 text-[var(--text-color-anti)] opacity-0 outline-none transition-[opacity,background-color] pointer-events-none hover:bg-[color-mix(in_srgb,var(--scrim-base)_32%,transparent)] group-hover:pointer-events-auto group-hover:opacity-100"
            aria-label={t('commonChatShell.attachment.download')}
            title={t('commonChatShell.attachment.download')}
            onClick={(event) => {
              event.stopPropagation()
              onDownload?.()
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onDownload?.()
            }}
          >
            <CwIcon
              name="common--action--download-line"
              prefix="icon"
              size={0.6875}
              className="pointer-events-none inline-flex shrink-0 items-center justify-center text-current"
            />
          </div>
        ) : null}
      </div>
      <button
        type="button"
        className="w-full min-w-0 cursor-pointer border-0 bg-transparent p-0 text-center outline-none"
        aria-label={previewAriaLabel}
        onClick={() => onPreview?.()}
      >
        <CwTruncateText
          text={displayName}
          placement="filename"
          tag="span"
          appearance="filename"
        />
      </button>
    </div>
  )
}