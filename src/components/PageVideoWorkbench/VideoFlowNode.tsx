import { useEffect, useState } from 'react'
import type { CwFlowNodeRendererProps } from '@zengchaowu/ui-shared/components/CwFlow/types'
import type {
  VideoAssetKind,
  VideoNodeKind,
  VideoNodeStatus,
} from '@zengchaowu/shared/types/videoDesign'
import { CwVideoPlayer } from '../CwVideoPlayer'
import { useVideoWorkbenchText } from '../../i18n/domains/videoWorkbench'

/** 节点卡片携带的业务数据 */
type VideoFlowNodeData = {
  kind: VideoNodeKind
  title: string
  prompt: string
  model?: string
  status: VideoNodeStatus
  /** 产出素材地址：有值时卡片内直接预览生成结果 */
  assetUrl?: string
  assetKind?: VideoAssetKind
  assetPosterUrl?: string
  /** 绑定的角色：名字 / 封面 / 当前状态摘要（未绑定时不显示） */
  characterName?: string
  characterCoverUrl?: string
  characterSummary?: string
}

/** 节点类型 → 文案 key 与主题色 token */
const KIND_META: Record<VideoNodeKind, { label: string; color: string }> = {
  script: { label: 'videoWorkbench.kindScript', color: 'var(--brand-color-6)' },
  image: { label: 'videoWorkbench.kindImage', color: 'var(--brand-color-4)' },
  video: { label: 'videoWorkbench.kindVideo', color: 'var(--error-color-6)' },
  audio: { label: 'videoWorkbench.kindAudio', color: 'var(--success-color-6)' },
  edit: { label: 'videoWorkbench.kindEdit', color: 'var(--brand-color-7)' },
}

/** 生成状态 → 文案 key（idle 不显示徽标） */
const STATUS_LABEL: Record<Exclude<VideoNodeStatus, 'idle'>, string> = {
  running: 'videoWorkbench.statusRunning',
  done: 'videoWorkbench.statusDone',
  failed: 'videoWorkbench.statusFailed',
}

const ROOT_CLASS =
  'flex w-52 flex-col overflow-hidden rounded-lg border bg-[var(--bg-color-container)] shadow-sm'
const HEADER_CLASS =
  'flex items-center gap-2 border-b border-[var(--border-color)] px-2.5 py-1.5'
const FOOTER_CLASS =
  'flex items-center justify-between gap-2 px-2.5 pb-1.5 text-xs text-[var(--text-color-tertiary)]'

/** 视频工作台画布节点卡片：类型色点 + 状态徽标 + 产出预览 + 角色摘要 */
export function VideoFlowNode({
  node,
  selected,
}: CwFlowNodeRendererProps) {
  const data = node.data as unknown as VideoFlowNodeData
  const t = useVideoWorkbenchText()

  const meta = KIND_META[data.kind] ?? KIND_META.video
  const statusLabel =
    data.status === 'idle' ? '' : t(STATUS_LABEL[data.status])
  const assetUrl = data.assetUrl ?? ''

  /** 底部信息：绑了角色优先展示「角色 · 状态」，否则展示模型 */
  const footerLabel = data.characterName
    ? data.characterSummary
      ? `${data.characterName} · ${data.characterSummary}`
      : data.characterName
    : data.model || t('videoWorkbench.nodeModel')

  /** 节点内不渲染控制栏，改用角标给出时长（读不到时长时不显示） */
  const [duration, setDuration] = useState(0)
  const total = Math.round(duration)
  const durationLabel =
    total <= 0 ? '' : `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`

  // 重新生成后地址变化，旧时长不沿用
  useEffect(() => {
    setDuration(0)
  }, [assetUrl])

  const statusClass =
    data.status === 'done'
      ? 'bg-[var(--success-color-0)] text-[var(--success-color-6)]'
      : data.status === 'running'
        ? 'bg-[var(--brand-color-0)] text-[var(--brand-color-6)]'
        : 'bg-[var(--error-color-0)] text-[var(--error-color-6)]'

  return (
    <div
      className={[
        ROOT_CLASS,
        selected ? 'border-[var(--brand-color-6)]' : 'border-[var(--border-color)]',
      ].join(' ')}
    >
      <div className={HEADER_CLASS}>
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: meta.color }}
        />
        <span className="truncate text-xs font-medium text-[var(--text-color-primary)]">
          {data.title || t(meta.label)}
        </span>
        {data.status !== 'idle' && (
          <span className={['ml-auto rounded px-1 text-xs', statusClass].join(' ')}>
            {statusLabel}
          </span>
        )}
      </div>

      {/* 产物预览：生成 / 上传完成后在节点内直接播放，无需切到检查器或时间线。
          画布节点只有 200 多像素宽，完整控制栏（时间 / 音量 / 全屏）会换行压住画面，
          所以节点内只保留「点画面播放 / 暂停 + 时长角标」，完整播放器留给时间线预览。 */}
      {assetUrl && (data.assetKind === 'video' || data.assetKind === 'image') ? (
        <div
          className="relative aspect-video w-full bg-black"
          onPointerDown={(event) => event.stopPropagation()}
        >
          {data.assetKind === 'video' ? (
            <CwVideoPlayer
              key={assetUrl}
              src={assetUrl}
              poster={data.assetPosterUrl}
              controls={false}
              preload="metadata"
              fitToParent
              onLoadedMetadata={(metadata) =>
                setDuration(
                  Number.isFinite(metadata.duration) ? metadata.duration : 0,
                )
              }
            />
          ) : (
            <img
              src={assetUrl}
              alt={data.title}
              className="h-full w-full object-contain"
            />
          )}
          {data.assetKind === 'video' && durationLabel && (
            <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-black/60 px-1 text-xs text-white/80">
              {durationLabel}
            </span>
          )}
        </div>
      ) : assetUrl && data.assetKind === 'audio' ? (
        <audio
          src={assetUrl}
          controls
          className="w-full px-2 py-2"
          onPointerDown={(event) => event.stopPropagation()}
        />
      ) : data.characterCoverUrl ? (
        /* 角色节点没有产出素材时展示角色封面，方便一眼看出绑的是谁 */
        <div
          className="relative aspect-square w-full bg-black"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <img
            src={data.characterCoverUrl}
            alt={data.characterName ?? ''}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <p className="h-10 overflow-hidden px-2.5 py-1.5 text-xs leading-4 text-[var(--text-color-secondary)]">
          {data.prompt || t('videoWorkbench.promptPlaceholder')}
        </p>
      )}

      <div className={FOOTER_CLASS}>
        <span className="truncate">{footerLabel}</span>
        <span className="shrink-0">{t(meta.label)}</span>
      </div>
    </div>
  )
}

export default VideoFlowNode
