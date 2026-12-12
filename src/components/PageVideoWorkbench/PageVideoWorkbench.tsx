import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  ChangeEvent as ReactChangeEvent,
  FocusEvent as ReactFocusEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { CwFlow } from '../CwFlow'
import { CwSplit } from '../CwSplit'
import { showCwContextMenu } from '../CwContextMenu'
import VideoFlowNode from './VideoFlowNode'
import VideoCharacterBindSelect from './VideoCharacterBindSelect'
import VideoCharacterEditor from './VideoCharacterEditor'
import {
  createDefaultVideoCharacterDims,
  resolveCharacterBinding,
} from '@zengchaowu/shared/functions/video/character'
import {
  VIDEO_NODE_WIDTH,
  videoNodeById,
} from '@zengchaowu/shared/functions/video/graph'
import {
  MIN_VIDEO_CLIP_DURATION,
  sortVideoClips,
  videoProjectDuration,
  videoTrackDuration,
} from '@zengchaowu/shared/functions/video/timeline'
import {
  advanceVideoPlayhead,
  videoClipMediaTime,
  videoPreviewFrameAt,
} from '@zengchaowu/shared/functions/video/playback'
import type {
  CwFlowConnection,
  CwFlowEdge,
  CwFlowEdgeChange,
  CwFlowNode,
  CwFlowNodeChange,
} from '@zengchaowu/ui-shared/components/CwFlow/types'
import type {
  VideoAsset,
  VideoClip,
  VideoNode,
  VideoNodeKind,
} from '@zengchaowu/shared/types/videoDesign'
import type {
  VideoCharacter,
  VideoCharacterInput,
  VideoCharacterSelections,
} from '@zengchaowu/shared/types/videoCharacter'
import type {
  VideoWorkbenchActions,
  VideoWorkbenchState,
} from '@zengchaowu/shared/functions/video/workbench'
import {
  DEFAULT_VIDEO_VOICE_ID,
  DEFAULT_VIDEO_VOICE_SPEED,
  VIDEO_VOICE_PRESETS,
  VIDEO_VOICE_SPEEDS,
} from '@zengchaowu/shared/functions/video/voices'
import { useVideoWorkbenchText } from '../../i18n/domains/videoWorkbench'

type ViewMode = 'canvas' | 'timeline'

/** 左栏切换：节点色板 / 账号级素材库 / 账号级角色库 */
type LeftTab = 'nodes' | 'library' | 'characters'

type ClipDragMode = 'move' | 'trim-start' | 'trim-end'

type ClipDragState = {
  mode: ClipDragMode
  trackId: string
  clipId: string
  originX: number
  originStart: number
  originDuration: number
  previewStart: number
  previewDuration: number
}

/** 拖动中用于渲染的预览值（真实拖拽态放在 ref 里，避免每帧重建监听闭包） */
type ClipDragPreview = {
  trackId: string
  clipId: string
  start: number
  duration: number
}

export interface PageVideoWorkbenchProps {
  state: VideoWorkbenchState
  actions: VideoWorkbenchActions
}

const LEFT_TABS: { value: LeftTab; label: string }[] = [
  { value: 'nodes', label: 'videoWorkbench.tabNodes' },
  { value: 'library', label: 'videoWorkbench.tabLibrary' },
  { value: 'characters', label: 'videoWorkbench.tabCharacters' },
]

const KIND_LIST: { kind: VideoNodeKind; label: string; color: string }[] = [
  { kind: 'script', label: 'videoWorkbench.kindScript', color: 'var(--brand-color-6)' },
  { kind: 'image', label: 'videoWorkbench.kindImage', color: 'var(--brand-color-4)' },
  { kind: 'video', label: 'videoWorkbench.kindVideo', color: 'var(--error-color-6)' },
  { kind: 'audio', label: 'videoWorkbench.kindAudio', color: 'var(--success-color-6)' },
  { kind: 'edit', label: 'videoWorkbench.kindEdit', color: 'var(--brand-color-7)' },
]

const MODEL_OPTIONS = ['seedance-2.5', 'seedream-5.5', 'kling-4.0']

const PX_PER_SECOND = 40
const MIN_TIMELINE_SECONDS = 30
const VIEW_MODES: ViewMode[] = ['canvas', 'timeline']

/** 自定义节点渲染器映射（模块级常量，保证 CwFlow 内部 memo 稳定） */
const VIDEO_NODE_TYPES = { video: VideoFlowNode }

const EMPTY_NODES: VideoNode[] = []
const EMPTY_ASSETS: VideoAsset[] = []

const ACTIVE_VIEW_BUTTON_CLASS =
  'bg-[var(--bg-color-container)] text-[var(--text-color-primary)] shadow-sm'
const IDLE_VIEW_BUTTON_CLASS =
  'text-[var(--text-color-secondary)] hover:text-[var(--text-color-primary)]'
const FLOW_BUTTON_CLASS =
  'flex-1 rounded px-1.5 py-1 text-xs transition-colors'
const FIELD_CLASS =
  'mb-3 w-full rounded-md border border-[var(--border-color)] bg-transparent px-2 py-1 text-xs outline-none'
const MUTED_TEXT_CLASS = 'text-xs text-[var(--text-color-tertiary)]'
const ERROR_TEXT_CLASS = 'mb-2 text-xs text-[var(--error-color-6)]'
const SECTION_BUTTON_CLASS =
  'mb-2 w-full rounded-md border border-[var(--border-color)] px-2 py-1.5 text-xs text-[var(--text-color-secondary)] hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50'
const DANGER_SECTION_BUTTON_CLASS =
  'mb-2 w-full rounded-md border border-[var(--border-color)] px-2 py-1.5 text-xs text-[var(--text-color-secondary)] hover:text-[var(--error-color-6)] disabled:cursor-not-allowed disabled:opacity-50'

function kindMeta(kind: VideoNodeKind) {
  return KIND_LIST.find((item) => item.kind === kind) ?? KIND_LIST[0]!
}

/** 拖动按 0.1s 取整：预览数字稳定，写回的值也干净 */
function roundSeconds(value: number): number {
  return Math.round(value * 10) / 10
}

/** 视频工作台：节点画布 / 时间线双视图 + 左栏节点 · 素材库 · 角色 + 右栏检查器 */
export default function PageVideoWorkbench({
  state,
  actions,
}: PageVideoWorkbenchProps) {
  const t = useVideoWorkbenchText()

  const [view, setView] = useState<ViewMode>('canvas')
  /** 三栏宽度由 CwSplit 拖拽维护：左栏默认 10rem，检查器默认占 26%（上限 22rem） */
  const [leftPanelSize, setLeftPanelSize] = useState<number | string>('10rem')
  const [stagePanelSize, setStagePanelSize] = useState<number | string>('74%')
  const [leftTab, setLeftTab] = useState<LeftTab>('nodes')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const project = state.project
  const nodes = project.nodes ?? EMPTY_NODES
  const selectedNode = videoNodeById(nodes, selectedNodeId)

  /** 素材索引：节点卡片按 assetId 取产物地址直接预览 */
  const assetById = useMemo(() => {
    const map = new Map<string, VideoAsset>()
    for (const asset of project.assets ?? EMPTY_ASSETS) map.set(asset.id, asset)
    return map
  }, [project.assets])

  const selectedAsset = selectedNode?.assetId
    ? assetById.get(selectedNode.assetId)
    : undefined

  /** 账号级角色库：节点只存 characterId + 维度选择，长相 / 声音由生成侧解析 */
  const characterItems = state.characters.items
  const characterById = useMemo(() => {
    const map = new Map<string, VideoCharacter>()
    for (const item of characterItems) map.set(item.id, item)
    return map
  }, [characterItems])

  /** 正在编辑的角色：右栏从节点参数切到角色编辑器 */
  const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null)
  const editingCharacter = editingCharacterId
    ? characterById.get(editingCharacterId)
    : undefined

  const [characterSaving, setCharacterSaving] = useState(false)
  const [characterActionError, setCharacterActionError] = useState<
    'create' | 'save' | 'delete' | null
  >(null)

  /** 剧本与成片不消费角色，其余节点都能绑定 */
  const selectedKind = selectedNode?.kind
  const supportsCharacter =
    Boolean(selectedKind) && selectedKind !== 'script' && selectedKind !== 'edit'

  /** 节点卡片上的角色摘要：角色名 + 当前状态（未绑定时不显示） */
  function characterInfoFor(node: VideoNode) {
    const character = node.characterId
      ? characterById.get(node.characterId)
      : undefined
    if (!character) return undefined
    const binding = resolveCharacterBinding(character, node.characterSelections)
    return {
      name: character.name,
      coverUrl: character.coverUrl,
      summary: binding?.optionLabels.join(' · ') ?? '',
    }
  }

  // 定时器 / 动画帧 / 原生事件监听都通过 ref 读写，避免闭包拿到过期的 state 快照
  const actionsRef = useRef(actions)
  actionsRef.current = actions
  const characterItemsRef = useRef(characterItems)
  characterItemsRef.current = characterItems

  /** 切到素材库 / 角色库时刷新：刚生成 / 刚改的内容同步后也能立刻看到 */
  function selectLeftTab(tab: LeftTab): void {
    setLeftTab(tab)
    if (tab === 'library') void actionsRef.current.refreshLibrary()
    if (tab === 'characters') void actionsRef.current.refreshCharacters()
  }

  /** 新建角色：带一套常用维度；列表按创建时间倒序，建完直接进编辑态 */
  async function createCharacter(): Promise<void> {
    if (state.readonly || characterSaving) return
    setCharacterSaving(true)
    setCharacterActionError(null)
    try {
      await actionsRef.current.createCharacter({
        name: `${t('videoWorkbench.characterNewName')} ${characterItemsRef.current.length + 1}`,
        baseAppearancePrompt: '',
        dims: createDefaultVideoCharacterDims(),
      })
      setEditingCharacterId(characterItemsRef.current[0]?.id ?? null)
    } catch {
      setCharacterActionError('create')
    } finally {
      setCharacterSaving(false)
    }
  }

  async function saveCharacter(input: VideoCharacterInput): Promise<void> {
    const characterId = editingCharacterId
    if (!characterId || state.readonly || characterSaving) return
    setCharacterSaving(true)
    setCharacterActionError(null)
    try {
      await actionsRef.current.updateCharacter(characterId, input)
      setEditingCharacterId(null)
    } catch {
      setCharacterActionError('save')
    } finally {
      setCharacterSaving(false)
    }
  }

  async function removeCharacterById(characterId: string): Promise<void> {
    if (!characterId || state.readonly || characterSaving) return
    setCharacterSaving(true)
    setCharacterActionError(null)
    try {
      await actionsRef.current.removeCharacter(characterId)
      setEditingCharacterId((current) => (current === characterId ? null : current))
      setPendingDeleteCharacterId(null)
    } catch {
      setCharacterActionError('delete')
    } finally {
      setCharacterSaving(false)
    }
  }

  async function removeCharacter(): Promise<void> {
    const characterId = editingCharacterId
    if (!characterId) return
    await removeCharacterById(characterId)
  }

  /** 等待二次确认的角色 id：右键删除不直接删，卡片上给一次确认 */
  const [pendingDeleteCharacterId, setPendingDeleteCharacterId] = useState<
    string | null
  >(null)

  /** 角色右键菜单：绑定 / 解绑当前节点、编辑、删除 */
  function onCharacterContextMenu(
    event: ReactMouseEvent<HTMLButtonElement>,
    character: VideoCharacter,
  ): void {
    event.preventDefault()
    if (state.readonly) return
    const node = selectedNode
    const bound = node?.characterId === character.id
    showCwContextMenu({
      x: event.clientX,
      y: event.clientY,
      // React 合成事件不是原生 Event，锚点解析需要原生事件
      event: event.nativeEvent,
      items: [
        {
          key: 'bind',
          label: t('videoWorkbench.characterMenuBind'),
          disabled: !node || bound,
        },
        {
          key: 'unbind',
          label: t('videoWorkbench.characterMenuUnbind'),
          disabled: !node || !bound,
        },
        { key: 'edit', label: t('videoWorkbench.characterEdit') },
        {
          key: 'delete',
          label: t('videoWorkbench.characterDelete'),
          danger: true,
          dividerAfter: false,
        },
      ],
      onSelect: (key) => {
        if (key === 'bind') {
          if (!node) return
          actionsRef.current.updateNode(node.id, {
            characterId: character.id,
            characterSelections: {},
          })
          return
        }
        if (key === 'unbind') {
          if (!node) return
          actionsRef.current.updateNode(node.id, {
            characterId: '',
            characterSelections: {},
          })
          return
        }
        if (key === 'edit') {
          setEditingCharacterId(character.id)
          return
        }
        if (key === 'delete') setPendingDeleteCharacterId(character.id)
      },
    })
  }

  /** 左栏点角色：有选中节点就直接绑定，否则打开编辑器 */
  function onCharacterClick(character: VideoCharacter): void {
    const node = selectedNode
    if (node && !state.readonly) {
      actionsRef.current.updateNode(node.id, {
        characterId: character.id,
        characterSelections: {},
      })
      return
    }
    setEditingCharacterId(character.id)
  }

  /** 检查器里切换角色 / 状态：整体写回节点的绑定与选择 */
  function onCharacterUpdate(payload: {
    characterId: string
    selections: VideoCharacterSelections
  }): void {
    const node = selectedNode
    if (!node) return
    actionsRef.current.updateNode(node.id, {
      characterId: payload.characterId,
      characterSelections: payload.selections,
    })
  }

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [cancelError, setCancelError] = useState(false)

  // 节点卡片要显示角色封面与状态摘要，进画布就先拉一次角色库
  useEffect(() => {
    void actionsRef.current.refreshCharacters()
  }, [])

  /** 选中节点可直接当角色封面的画面（图片取原图，视频取海报 / 首帧） */
  const selectedNodeCoverUrl = selectedAsset
    ? selectedAsset.kind === 'image'
      ? selectedAsset.url
      : selectedAsset.posterUrl ?? ''
    : ''

  /**
   * 素材库视频 hover 预览：进入即静音自动播放，鼠标横向位置直接映射进度，
   * 移出暂停并回到首帧（列表里不 hover 的视频不播放，避免一排同时解码）。
   */
  function previewVideoOf(event: ReactMouseEvent<HTMLElement>): HTMLVideoElement | null {
    return event.currentTarget.querySelector('video')
  }

  function onLibraryPreviewStart(event: ReactMouseEvent<HTMLElement>): void {
    const video = previewVideoOf(event)
    if (!video) return
    video.muted = true
    const played = video.play()
    if (played) void played.catch(() => {})
  }

  function onLibraryPreviewScrub(event: ReactMouseEvent<HTMLElement>): void {
    const video = previewVideoOf(event)
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    video.currentTime = ratio * video.duration
  }

  function onLibraryPreviewStop(event: ReactMouseEvent<HTMLElement>): void {
    const video = previewVideoOf(event)
    if (!video) return
    video.pause()
    video.currentTime = 0
  }

  /** 打开系统选择器：只读或上传中不重复触发 */
  function pickAssetFile(): void {
    if (state.readonly || uploading) return
    setUploadError(false)
    fileInputRef.current?.click()
  }

  /** 选中文件后交给宿主的 `uploadNodeAsset`（上传 + 元数据 + 绑定） */
  async function onAssetFileChange(
    event: ReactChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const input = event.target
    const file = input.files?.[0]
    const node = selectedNode
    input.value = ''
    if (!file || !node) return
    setUploading(true)
    setUploadError(false)
    try {
      await actionsRef.current.uploadNodeAsset(node.id, file)
    } catch {
      setUploadError(true)
    } finally {
      setUploading(false)
    }
  }

  /** 生成视频：交给宿主的 `generateNode`，节点状态由工程写回驱动（running → done） */
  async function onGenerateNode(): Promise<void> {
    const node = selectedNode
    if (!node || state.readonly || generating) return
    setGenerating(true)
    setGenerateError(false)
    try {
      await actionsRef.current.generateNode(node.id)
    } catch {
      setGenerateError(true)
    } finally {
      setGenerating(false)
    }
  }

  /** 视频镜头与配音节点都能生成；剧本 / 角色 / 参考图 / 成片只做编排 */
  const canGenerate = Boolean(
    selectedNode &&
      selectedNode.prompt.trim() &&
      (selectedNode.kind === 'video' || selectedNode.kind === 'audio'),
  )

  /** 取消生成：交给宿主软取消（任务标记 canceled，节点回 idle，不扣费） */
  async function onCancelGenerate(): Promise<void> {
    const node = selectedNode
    if (!node || state.readonly || canceling) return
    setCanceling(true)
    setCancelError(false)
    try {
      await actionsRef.current.cancelGenerate(node.id)
    } catch {
      setCancelError(true)
    } finally {
      setCanceling(false)
    }
  }

  /** 画布节点：坐标交给 CwFlow，尺寸按卡片实际渲染测量（节点带媒体预览时会变高） */
  const flowNodes = useMemo<CwFlowNode[]>(
    () =>
      nodes.map((node) => {
        const asset = node.assetId ? assetById.get(node.assetId) : undefined
        const character = characterInfoFor(node)
        return {
          id: node.id,
          type: 'video',
          position: { x: node.x, y: node.y },
          width: VIDEO_NODE_WIDTH,
          draggable: !state.readonly,
          connectable: !state.readonly,
          selected: selectedNodeId === node.id,
          data: {
            kind: node.kind,
            title: node.title,
            prompt: node.prompt,
            model: node.model,
            status: node.status,
            assetUrl: asset?.url,
            assetKind: asset?.kind,
            assetPosterUrl: asset?.posterUrl,
            characterName: character?.name,
            characterCoverUrl: character?.coverUrl,
            characterSummary: character?.summary,
          },
        }
      }),
    // characterInfoFor 只依赖 characterById，闭包随依赖项一起重建
    [nodes, assetById, characterById, state.readonly, selectedNodeId],
  )

  const flowEdges = useMemo<CwFlowEdge[]>(
    () =>
      (project.edges ?? []).map((edge) => ({
        id: edge.id,
        source: edge.from,
        target: edge.to,
      })),
    [project.edges],
  )

  function onNodesChange(changes: CwFlowNodeChange[]): void {
    for (const change of changes) {
      if (change.type === 'position') {
        actionsRef.current.moveNode(change.id, change.position.x, change.position.y)
      } else if (change.type === 'remove') {
        actionsRef.current.removeNode(change.id)
        setSelectedNodeId((current) => (current === change.id ? null : current))
      } else if (change.type === 'select' && change.selected) {
        setSelectedNodeId(change.id)
        // 选中节点即离开角色编辑态，右栏回到节点参数
        setEditingCharacterId(null)
      }
    }
  }

  function onConnect(connection: CwFlowConnection): void {
    actionsRef.current.connectNodes(connection.source, connection.target)
  }

  /** 选中连线后按 Delete 会抛 remove；目前只处理删除 */
  function onEdgesChange(changes: CwFlowEdgeChange[]): void {
    for (const change of changes) {
      if (change.type === 'remove') actionsRef.current.removeEdge(change.id)
    }
  }

  function onNodeClick(node: CwFlowNode): void {
    setSelectedNodeId(node.id)
    setEditingCharacterId(null)
  }

  const totalDuration = videoProjectDuration(project)
  const totalDurationRef = useRef(totalDuration)
  totalDurationRef.current = totalDuration

  const clipCount = project.tracks.reduce(
    (sum, track) => sum + track.clips.length,
    0,
  )
  const tracks = useMemo(
    () =>
      project.tracks.map((track) => ({
        ...track,
        clips: sortVideoClips(track.clips),
        duration: videoTrackDuration(track),
      })),
    [project.tracks],
  )

  const outputLabel = useMemo(() => {
    const { width, height, fps, format } = project.output
    return `${width}×${height} · ${fps}fps · ${format.toUpperCase()}`
  }, [project.output])

  const timelineSeconds = Math.max(
    MIN_TIMELINE_SECONDS,
    Math.ceil(totalDuration),
  )
  const ticks = useMemo(() => {
    const step = 5
    return Array.from(
      { length: Math.floor(timelineSeconds / step) + 1 },
      (_, index) => index * step,
    )
  }, [timelineSeconds])

  const syncLabel =
    state.syncState === 'online'
      ? t('videoWorkbench.syncOnline')
      : state.syncState === 'offline'
        ? t('videoWorkbench.syncOffline')
        : t('videoWorkbench.syncConnecting')

  /** 标题 / 提示词在本地暂存，失焦时才提交一次（对齐 Vue 的 `@change` 语义） */
  const [titleDraft, setTitleDraft] = useState('')
  const [promptDraft, setPromptDraft] = useState('')
  useEffect(() => {
    setTitleDraft(selectedNode?.title ?? '')
    setPromptDraft(selectedNode?.prompt ?? '')
  }, [selectedNode?.id, selectedNode?.title, selectedNode?.prompt])

  function onTitleChange(event: ReactFocusEvent<HTMLInputElement>): void {
    if (!selectedNode) return
    actionsRef.current.updateNode(selectedNode.id, {
      title: event.currentTarget.value,
    })
  }

  function onPromptChange(event: ReactFocusEvent<HTMLTextAreaElement>): void {
    if (!selectedNode) return
    actionsRef.current.updateNode(selectedNode.id, {
      prompt: event.currentTarget.value,
    })
  }

  function onModelChange(event: ReactChangeEvent<HTMLSelectElement>): void {
    if (!selectedNode) return
    actionsRef.current.updateNode(selectedNode.id, {
      model: event.target.value,
    })
  }

  /** 配音参数：音色 / 语速写回节点，生成时由宿主带给 TTS */
  const voiceValue = selectedNode?.voiceType || DEFAULT_VIDEO_VOICE_ID
  const speedValue = selectedNode?.voiceSpeed ?? DEFAULT_VIDEO_VOICE_SPEED

  function onVoiceChange(event: ReactChangeEvent<HTMLSelectElement>): void {
    if (!selectedNode) return
    actionsRef.current.updateNode(selectedNode.id, {
      voiceType: event.target.value,
    })
  }

  function onSpeedChange(event: ReactChangeEvent<HTMLSelectElement>): void {
    if (!selectedNode) return
    actionsRef.current.updateNode(selectedNode.id, {
      voiceSpeed: Number(event.target.value),
    })
  }

  const [selectedClip, setSelectedClip] = useState<{
    trackId: string
    clipId: string
  } | null>(null)
  const clipDragRef = useRef<ClipDragState | null>(null)
  const [clipDragPreview, setClipDragPreview] = useState<ClipDragPreview | null>(
    null,
  )

  const handleClipPointerMove = useCallback((event: PointerEvent) => {
    const drag = clipDragRef.current
    if (!drag) return
    const delta = roundSeconds((event.clientX - drag.originX) / PX_PER_SECOND)
    if (drag.mode === 'move') {
      drag.previewStart = Math.max(0, roundSeconds(drag.originStart + delta))
    } else if (drag.mode === 'trim-start') {
      const maxStart = drag.originStart + drag.originDuration - MIN_VIDEO_CLIP_DURATION
      drag.previewStart = Math.min(
        maxStart,
        Math.max(0, roundSeconds(drag.originStart + delta)),
      )
      drag.previewDuration = roundSeconds(
        drag.originStart + drag.originDuration - drag.previewStart,
      )
    } else {
      drag.previewDuration = Math.max(
        MIN_VIDEO_CLIP_DURATION,
        roundSeconds(drag.originDuration + delta),
      )
    }
    setClipDragPreview({
      trackId: drag.trackId,
      clipId: drag.clipId,
      start: drag.previewStart,
      duration: drag.previewDuration,
    })
  }, [])

  const handleClipPointerUp = useCallback(() => {
    const drag = clipDragRef.current
    clipDragRef.current = null
    setClipDragPreview(null)
    window.removeEventListener('pointermove', handleClipPointerMove)
    window.removeEventListener('pointerup', handleClipPointerUp)
    if (!drag) return
    if (drag.mode === 'move') {
      actionsRef.current.moveClip(drag.trackId, drag.clipId, drag.previewStart)
      return
    }
    if (drag.mode === 'trim-start') {
      actionsRef.current.trimClip(drag.trackId, drag.clipId, {
        start: drag.previewStart,
        duration: drag.previewDuration,
      })
      return
    }
    actionsRef.current.trimClip(drag.trackId, drag.clipId, {
      duration: drag.previewDuration,
    })
  }, [handleClipPointerMove])

  /** 按下片段：记录原始位置，拖动只在本地预览，松手才提交一次 */
  function onClipPointerDown(
    event: ReactPointerEvent<HTMLElement>,
    trackId: string,
    clip: VideoClip,
    mode: ClipDragMode,
  ): void {
    if (state.readonly) return
    event.preventDefault()
    setSelectedClip({ trackId, clipId: clip.id })
    clipDragRef.current = {
      mode,
      trackId,
      clipId: clip.id,
      originX: event.clientX,
      originStart: clip.start,
      originDuration: clip.duration,
      previewStart: clip.start,
      previewDuration: clip.duration,
    }
    setClipDragPreview({
      trackId,
      clipId: clip.id,
      start: clip.start,
      duration: clip.duration,
    })
    window.addEventListener('pointermove', handleClipPointerMove)
    window.addEventListener('pointerup', handleClipPointerUp)
  }

  /** 双击片段：按落点时间切分（落在片段外部时 shared 会忽略） */
  function onClipDoubleClick(
    event: ReactMouseEvent<HTMLElement>,
    trackId: string,
    clip: VideoClip,
  ): void {
    if (state.readonly) return
    const rect = event.currentTarget.getBoundingClientRect()
    const time = clip.start + (event.clientX - rect.left) / PX_PER_SECOND
    actionsRef.current.splitClip(trackId, clip.id, time)
  }

  function removeSelectedClip(): void {
    if (!selectedClip) return
    actionsRef.current.removeClip(selectedClip.trackId, selectedClip.clipId)
    setSelectedClip(null)
  }

  /** 片段样式：拖动中优先用预览值，避免每帧写回协同 */
  function clipStyleFor(trackId: string, clip: VideoClip) {
    const dragging =
      clipDragPreview?.trackId === trackId && clipDragPreview.clipId === clip.id
    const start = dragging ? clipDragPreview.start : clip.start
    const duration = dragging ? clipDragPreview.duration : clip.duration
    const color =
      KIND_LIST.find((item) => item.kind === clip.kind)?.color ??
      'var(--error-color-6)'
    return {
      left: `${start * PX_PER_SECOND}px`,
      width: `${Math.max(2, duration * PX_PER_SECOND)}px`,
      backgroundColor: color,
    }
  }

  function isSelectedClip(clip: VideoClip): boolean {
    return selectedClip?.clipId === clip.id
  }

  /** 播放头（秒）与当前时刻的预览帧：帧解析在 shared，组件只管播放器同步 */
  const [playhead, setPlayhead] = useState(0)
  const [playing, setPlaying] = useState(false)
  const previewVideoRef = useRef<HTMLVideoElement | null>(null)
  const playheadRef = useRef(0)
  const playingRef = useRef(false)
  const rafHandleRef = useRef(0)
  const lastTickAtRef = useRef(0)

  const previewFrame = videoPreviewFrameAt(project, playhead)
  const previewSrc = previewFrame?.asset.url ?? ''

  const stopTicking = useCallback(() => {
    if (rafHandleRef.current) cancelAnimationFrame(rafHandleRef.current)
    rafHandleRef.current = 0
  }, [])

  const tick = useCallback(
    (now: number) => {
      if (!playingRef.current) return
      const delta = (now - lastTickAtRef.current) / 1000
      lastTickAtRef.current = now
      const next = advanceVideoPlayhead(
        playheadRef.current,
        delta,
        totalDurationRef.current,
      )
      playheadRef.current = next.time
      setPlayhead(next.time)
      if (next.ended) {
        playingRef.current = false
        setPlaying(false)
        stopTicking()
        return
      }
      rafHandleRef.current = requestAnimationFrame(tick)
    },
    [stopTicking],
  )

  function togglePlayback(): void {
    if (playingRef.current) {
      playingRef.current = false
      setPlaying(false)
      stopTicking()
      return
    }
    if (totalDuration <= 0) return
    if (playheadRef.current >= totalDuration) {
      playheadRef.current = 0
      setPlayhead(0)
    }
    playingRef.current = true
    setPlaying(true)
    lastTickAtRef.current = performance.now()
    rafHandleRef.current = requestAnimationFrame(tick)
  }

  function seekTo(time: number): void {
    const next = Math.min(Math.max(0, time), Math.max(totalDuration, 0))
    playheadRef.current = next
    setPlayhead(next)
  }

  /** 点标尺定位：左边缘即 0 秒 */
  function onRulerPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    const rect = event.currentTarget.getBoundingClientRect()
    seekTo((event.clientX - rect.left) / PX_PER_SECOND)
  }

  /** 把播放头换算成素材内时间，写进预览 `<video>`（暂停时才强制对齐） */
  function syncPreviewToPlayhead(): void {
    const video = previewVideoRef.current
    const frame = previewFrame
    if (!video) return
    if (!frame) {
      video.pause()
      return
    }
    const mediaTime = videoClipMediaTime(frame.clip, playhead)
    const maxTime = Number.isFinite(video.duration) ? video.duration : mediaTime
    const target = Math.min(mediaTime, maxTime)
    if (!playing || Math.abs(video.currentTime - target) > 0.2) {
      video.currentTime = target
    }
    if (playing) {
      void video.play().catch(() => undefined)
    } else {
      video.pause()
    }
  }

  useEffect(() => {
    syncPreviewToPlayhead()
    // 播放头 / 播放态 / 预览源变化时同步播放器
  }, [playhead, playing, previewSrc])

  // 卸载时清掉原生拖拽监听与动画帧
  useEffect(() => {
    return () => {
      window.removeEventListener('pointermove', handleClipPointerMove)
      window.removeEventListener('pointerup', handleClipPointerUp)
      stopTicking()
    }
  }, [handleClipPointerMove, handleClipPointerUp, stopTicking])

  function secondsLabel(seconds: number): string {
    const whole = Math.floor(seconds)
    const tenth = Math.floor((seconds - whole) * 10)
    return `${whole}.${tenth}s`
  }

  const leftAside = (
    <aside className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-1 border-b border-[var(--border-color)] p-1.5">
        {LEFT_TABS.map((tab) => (
          <button
            key={tab.value}
            className={[
              FLOW_BUTTON_CLASS,
              leftTab === tab.value ? ACTIVE_VIEW_BUTTON_CLASS : IDLE_VIEW_BUTTON_CLASS,
            ].join(' ')}
            onClick={() => selectLeftTab(tab.value)}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      {leftTab === 'nodes' && (
        <div className="space-y-1 p-2">
          <p className="px-1 pb-1 text-xs text-[var(--text-color-tertiary)]">
            {t('videoWorkbench.paletteTitle')}
          </p>
          {KIND_LIST.map((item) => (
            <button
              key={item.kind}
              className="flex w-full items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-xs transition-colors hover:border-[var(--border-color)] hover:bg-[var(--bg-color-container)]"
              disabled={state.readonly}
              onClick={() => actionsRef.current.addNode(item.kind)}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate">{t(item.label)}</span>
            </button>
          ))}
          <p className="px-1 pt-2 text-xs leading-4 text-[var(--text-color-tertiary)]">
            {t('videoWorkbench.connectHint')}
          </p>
        </div>
      )}

      {leftTab === 'library' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-1 px-2 pt-2">
            <p className={MUTED_TEXT_CLASS}>{t('videoWorkbench.libraryHint')}</p>
            <button
              className="shrink-0 rounded px-1 text-xs text-[var(--text-color-tertiary)] hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={state.library.loading}
              onClick={() => void actionsRef.current.refreshLibrary()}
            >
              {t('videoWorkbench.libraryRefresh')}
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-auto p-2">
            {state.library.loading && state.library.items.length === 0 && (
              <p className={MUTED_TEXT_CLASS}>{t('videoWorkbench.libraryLoading')}</p>
            )}
            {state.library.error && (
              <p className="text-xs text-[var(--error-color-6)]">
                {t('videoWorkbench.libraryFailed')}
              </p>
            )}
            {!state.library.loading &&
              !state.library.error &&
              state.library.items.length === 0 && (
                <p className="text-xs leading-5 text-[var(--text-color-tertiary)]">
                  {t('videoWorkbench.libraryEmpty')}
                </p>
              )}
            {state.library.items.map((item) => (
              <button
                key={item.id}
                className="block w-full overflow-hidden rounded-md border border-[var(--border-color)] text-left transition-colors hover:border-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={state.readonly}
                title={t('videoWorkbench.libraryReuse')}
                onClick={() => actionsRef.current.useLibraryAsset(item)}
                onMouseEnter={onLibraryPreviewStart}
                onMouseMove={onLibraryPreviewScrub}
                onMouseLeave={onLibraryPreviewStop}
              >
                <span className="relative block aspect-video w-full bg-black/80">
                  {item.kind === 'video' ? (
                    <video
                      src={item.url}
                      poster={item.posterUrl}
                      className="h-full w-full object-cover"
                      muted
                      loop
                      playsInline
                      preload="metadata"
                    />
                  ) : item.kind === 'image' ? (
                    <img
                      src={item.posterUrl || item.url}
                      className="h-full w-full object-cover"
                      alt=""
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-xs text-white/70">
                      {t('videoWorkbench.kindAudio')}
                    </span>
                  )}
                  <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 text-xs text-white/80">
                    {item.duration
                      ? secondsLabel(item.duration)
                      : t(kindMeta(item.kind).label)}
                  </span>
                </span>
                <span className="block truncate px-1.5 py-1 text-xs">
                  {item.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {leftTab === 'characters' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-1 px-2 pt-2">
            <p className={MUTED_TEXT_CLASS}>{t('videoWorkbench.charactersHint')}</p>
            <button
              className="shrink-0 rounded px-1 text-xs text-[var(--text-color-tertiary)] hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={state.readonly || characterSaving}
              onClick={() => void createCharacter()}
            >
              {t('videoWorkbench.characterCreateShort')}
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-auto p-2">
            {state.characters.loading && characterItems.length === 0 && (
              <p className={MUTED_TEXT_CLASS}>
                {t('videoWorkbench.characterLoading')}
              </p>
            )}
            {state.characters.error && (
              <p className="text-xs text-[var(--error-color-6)]">
                {t('videoWorkbench.characterFailed')}
              </p>
            )}
            {characterActionError === 'create' && (
              <p className="text-xs text-[var(--error-color-6)]">
                {t('videoWorkbench.characterCreateFailed')}
              </p>
            )}
            {!state.characters.loading &&
              !state.characters.error &&
              characterItems.length === 0 && (
                <p className="text-xs leading-5 text-[var(--text-color-tertiary)]">
                  {t('videoWorkbench.characterEmpty')}
                </p>
              )}
            {characterItems.map((item) => (
              <button
                key={item.id}
                className="relative block w-full overflow-hidden rounded-md border border-[var(--border-color)] text-left transition-colors hover:border-[var(--brand-color-6)]"
                title={t('videoWorkbench.characterCardHint')}
                data-cw-context-menu-anchor="true"
                onClick={() => onCharacterClick(item)}
                onContextMenu={(event) => onCharacterContextMenu(event, item)}
              >
                <span className="relative block aspect-square w-full bg-black/80">
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      className="h-full w-full object-cover"
                      alt=""
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-lg text-white/70">
                      {item.name.slice(0, 1)}
                    </span>
                  )}
                </span>
                <span className="block truncate px-1.5 py-1 text-xs">
                  {item.name}
                </span>
                <span className="block truncate px-1.5 pb-1 text-xs text-[var(--text-color-tertiary)]">
                  {`${item.dims.length} ${t('videoWorkbench.characterDims')}`}
                </span>
                {pendingDeleteCharacterId === item.id && (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/75 px-1.5 text-center">
                    <span className="text-xs font-medium text-white">
                      {t('videoWorkbench.characterDeleteConfirm')}
                    </span>
                    <span className="text-xs leading-4 text-white/70">
                      {t('videoWorkbench.characterDeleteConfirmHint')}
                    </span>
                    <span className="mt-1 flex items-center gap-1">
                      <span
                        className="cursor-pointer rounded bg-[var(--error-color-6)] px-1.5 py-0.5 text-xs text-white"
                        onClick={(event) => {
                          event.stopPropagation()
                          void removeCharacterById(item.id)
                        }}
                      >
                        {t('videoWorkbench.characterDelete')}
                      </span>
                      <span
                        className="cursor-pointer rounded border border-white/40 px-1.5 py-0.5 text-xs text-white"
                        onClick={(event) => {
                          event.stopPropagation()
                          setPendingDeleteCharacterId(null)
                        }}
                      >
                        {t('videoWorkbench.characterCancel')}
                      </span>
                    </span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  )

  const stageSection =
    view === 'canvas' ? (
      <section className="relative h-full min-h-0 min-w-0 flex-1">
        <CwFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={VIDEO_NODE_TYPES}
          disabled={state.readonly}
          showBackground
          showControls
          showMinimap={flowNodes.length > 4}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
        />
      </section>
    ) : (
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 items-center justify-center bg-black/90 p-4">
          <div className="relative flex aspect-video w-full max-w-[720px] items-center justify-center overflow-hidden rounded bg-black text-center">
            {previewSrc ? (
              <video
                key={previewSrc}
                ref={previewVideoRef}
                src={previewSrc}
                className="h-full w-full object-contain"
                playsInline
                onLoadedMetadata={syncPreviewToPlayhead}
              />
            ) : clipCount === 0 ? (
              <div className="px-6">
                <p className="text-sm text-white/80">
                  {t('videoWorkbench.emptyTimeline')}
                </p>
                <p className="mt-2 text-xs leading-5 text-white/50">
                  {t('videoWorkbench.emptyTimelineHint')}
                </p>
              </div>
            ) : (
              <p className="text-sm text-white/70">
                {t('videoWorkbench.previewNoFrame')}
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)]">
          <div className="flex items-center px-4 py-1 text-xs text-[var(--text-color-tertiary)]">
            <button
              className="mr-2 shrink-0 rounded border border-[var(--border-color)] px-2 py-0.5 hover:text-[var(--brand-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={totalDuration <= 0}
              onClick={togglePlayback}
            >
              {playing ? t('videoWorkbench.pause') : t('videoWorkbench.play')}
            </button>
            <span className="mr-2 w-12 shrink-0 tabular-nums">
              {secondsLabel(playhead)}
            </span>
            <div
              className="relative h-4 flex-1 cursor-pointer"
              onPointerDown={onRulerPointerDown}
            >
              {ticks.map((tickValue) => (
                <span
                  key={tickValue}
                  className="absolute top-0 -translate-x-1/2"
                  style={{ left: `${tickValue * PX_PER_SECOND}px` }}
                >
                  {`${tickValue}s`}
                </span>
              ))}
              <span
                className="pointer-events-none absolute -top-0.5 h-4 w-px bg-[var(--brand-color-6)]"
                style={{ left: `${playhead * PX_PER_SECOND}px` }}
              />
            </div>
          </div>
          <div className="px-4 pb-3">
            {tracks.map((track) => (
              <div key={track.id} className="flex items-center gap-2 py-1">
                <span className="w-14 shrink-0 truncate text-xs text-[var(--text-color-secondary)]">
                  {track.name}
                </span>
                <div className="relative h-8 flex-1 overflow-hidden rounded bg-[var(--bg-color-tertiarycontainer)]">
                  {track.clips.map((clip) => (
                    <div
                      key={clip.id}
                      className={[
                        'absolute top-1 h-6 cursor-grab select-none rounded opacity-80',
                        isSelectedClip(clip)
                          ? 'ring-2 ring-[var(--brand-color-6)]'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      style={clipStyleFor(track.id, clip)}
                      onPointerDown={(event) =>
                        onClipPointerDown(event, track.id, clip, 'move')
                      }
                      onDoubleClick={(event) =>
                        onClipDoubleClick(event, track.id, clip)
                      }
                    >
                      <span
                        className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize bg-white/25"
                        onPointerDown={(event) => {
                          event.stopPropagation()
                          onClipPointerDown(event, track.id, clip, 'trim-start')
                        }}
                      />
                      <span
                        className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize bg-white/25"
                        onPointerDown={(event) => {
                          event.stopPropagation()
                          onClipPointerDown(event, track.id, clip, 'trim-end')
                        }}
                      />
                    </div>
                  ))}
                  <span
                    className="pointer-events-none absolute inset-y-0 w-px bg-[var(--brand-color-6)]"
                    style={{ left: `${playhead * PX_PER_SECOND}px` }}
                  />
                  {track.clips.length === 0 && (
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-[var(--text-color-tertiary)]">
                      {t('videoWorkbench.trackEmpty')}
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div className="flex items-center gap-3 pt-1 text-xs text-[var(--text-color-tertiary)]">
              {clipCount > 0 && (
                <span className="truncate">
                  {t('videoWorkbench.clipEditHint')}
                </span>
              )}
              {selectedClip && (
                <button
                  className="shrink-0 rounded border border-[var(--border-color)] px-2 py-0.5 hover:text-[var(--error-color-6)] disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={state.readonly}
                  onClick={removeSelectedClip}
                >
                  {t('videoWorkbench.deleteClip')}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    )

  const inspectorAside = (
    <aside className="h-full overflow-auto p-3">
      {editingCharacter ? (
        <>
          <VideoCharacterEditor
            character={editingCharacter}
            readonly={state.readonly}
            saving={characterSaving}
            coverCandidateUrl={selectedNodeCoverUrl}
            onSave={(input) => void saveCharacter(input)}
            onCancel={() => setEditingCharacterId(null)}
            onRemove={() => void removeCharacter()}
          />
          {characterActionError === 'save' && (
            <p className="mt-2 text-xs text-[var(--error-color-6)]">
              {t('videoWorkbench.characterSaveFailed')}
            </p>
          )}
          {characterActionError === 'delete' && (
            <p className="mt-2 text-xs text-[var(--error-color-6)]">
              {t('videoWorkbench.characterDeleteFailed')}
            </p>
          )}
        </>
      ) : selectedNode ? (
        <>
          <label className="mb-1 block text-xs text-[var(--text-color-tertiary)]">
            {t('videoWorkbench.nodeTitle')}
          </label>
          <input
            className={FIELD_CLASS}
            value={titleDraft}
            placeholder={t(kindMeta(selectedNode.kind).label)}
            disabled={state.readonly}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={onTitleChange}
          />

          <label className="mb-1 block text-xs text-[var(--text-color-tertiary)]">
            {t('videoWorkbench.nodePrompt')}
          </label>
          <textarea
            className="mb-3 h-32 w-full resize-none rounded-md border border-[var(--border-color)] bg-transparent px-2 py-1 text-xs leading-5 outline-none"
            value={promptDraft}
            placeholder={t('videoWorkbench.promptPlaceholder')}
            disabled={state.readonly}
            onChange={(event) => setPromptDraft(event.target.value)}
            onBlur={onPromptChange}
          />

          {selectedNode.kind === 'audio' ? (
            // 绑了角色时音色由角色当前状态决定，手动选项让位给角色，避免两处互相覆盖
            !selectedNode.characterId ? (
              <>
                <label className="mb-1 block text-xs text-[var(--text-color-tertiary)]">
                  {t('videoWorkbench.nodeVoice')}
                </label>
                <select
                  className={FIELD_CLASS}
                  value={voiceValue}
                  disabled={state.readonly}
                  onChange={onVoiceChange}
                >
                  {VIDEO_VOICE_PRESETS.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {t(voice.labelKey)}
                    </option>
                  ))}
                </select>

                <label className="mb-1 block text-xs text-[var(--text-color-tertiary)]">
                  {t('videoWorkbench.nodeSpeed')}
                </label>
                <select
                  className={FIELD_CLASS}
                  value={String(speedValue)}
                  disabled={state.readonly}
                  onChange={onSpeedChange}
                >
                  {VIDEO_VOICE_SPEEDS.map((speed) => (
                    <option key={speed} value={String(speed)}>
                      {`${speed.toFixed(1)}x`}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <p className="mb-3 text-xs leading-5 text-[var(--text-color-tertiary)]">
                {t('videoWorkbench.characterVoiceHint')}
              </p>
            )
          ) : (
            <>
              <label className="mb-1 block text-xs text-[var(--text-color-tertiary)]">
                {t('videoWorkbench.nodeModel')}
              </label>
              <select
                className={FIELD_CLASS}
                value={selectedNode.model || MODEL_OPTIONS[0]}
                disabled={state.readonly}
                onChange={onModelChange}
              >
                {MODEL_OPTIONS.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </>
          )}

          {supportsCharacter && (
            <div className="mb-2 border-t border-[var(--border-color)] pt-2">
              <VideoCharacterBindSelect
                characters={characterItems}
                readonly={state.readonly}
                characterId={selectedNode.characterId}
                selections={selectedNode.characterSelections}
                onUpdate={onCharacterUpdate}
                onEdit={(id) => setEditingCharacterId(id)}
                onCreate={() => void createCharacter()}
              />
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="video/*,audio/*,image/*"
            onChange={(event) => void onAssetFileChange(event)}
          />
          <button
            className={SECTION_BUTTON_CLASS}
            disabled={state.readonly || uploading}
            onClick={pickAssetFile}
          >
            {uploading
              ? t('videoWorkbench.uploading')
              : t('videoWorkbench.uploadAsset')}
          </button>
          {selectedAsset && (
            <p className="mb-2 truncate text-xs text-[var(--text-color-tertiary)]">
              {`${t('videoWorkbench.assetBound')}: ${selectedAsset.name}`}
            </p>
          )}
          {uploadError && <p className={ERROR_TEXT_CLASS}>{t('videoWorkbench.uploadFailed')}</p>}

          <button
            className="mb-2 w-full rounded-md bg-[var(--brand-color-6)] px-2 py-1.5 text-xs text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={
              state.readonly ||
              generating ||
              selectedNode.status === 'running' ||
              !canGenerate
            }
            title={
              canGenerate
                ? t('videoWorkbench.generate')
                : t('videoWorkbench.needPrompt')
            }
            onClick={() => void onGenerateNode()}
          >
            {generating || selectedNode.status === 'running'
              ? t('videoWorkbench.generating')
              : t('videoWorkbench.generate')}
          </button>
          {generateError && (
            <p className={ERROR_TEXT_CLASS}>{t('videoWorkbench.generateFailed')}</p>
          )}
          {selectedNode.status === 'running' && selectedNode.jobId && (
            <button
              className={DANGER_SECTION_BUTTON_CLASS}
              disabled={state.readonly || canceling}
              onClick={() => void onCancelGenerate()}
            >
              {canceling
                ? t('videoWorkbench.canceling')
                : t('videoWorkbench.cancelGenerate')}
            </button>
          )}
          {cancelError && (
            <p className={ERROR_TEXT_CLASS}>
              {t('videoWorkbench.cancelGenerateFailed')}
            </p>
          )}
          {selectedNode.status === 'failed' && selectedNode.error && (
            <p className="mb-2 break-words text-xs text-[var(--error-color-6)]">
              {selectedNode.error}
            </p>
          )}
          <button
            className={SECTION_BUTTON_CLASS}
            disabled={state.readonly || !selectedNode.assetId}
            title={
              selectedNode.assetId
                ? t('videoWorkbench.addToTimeline')
                : t('videoWorkbench.needAsset')
            }
            onClick={() =>
              actionsRef.current.appendNodeToTimeline(selectedNode.id)
            }
          >
            {t('videoWorkbench.addToTimeline')}
          </button>
          <div className="flex gap-2">
            <button
              className="flex-1 rounded-md border border-[var(--border-color)] px-2 py-1.5 text-xs text-[var(--text-color-secondary)] hover:text-[var(--brand-color-6)]"
              disabled={state.readonly}
              onClick={() => actionsRef.current.duplicateNode(selectedNode.id)}
            >
              {t('videoWorkbench.duplicateNode')}
            </button>
            <button
              className="flex-1 rounded-md border border-[var(--border-color)] px-2 py-1.5 text-xs text-[var(--text-color-secondary)] hover:text-[var(--error-color-6)]"
              disabled={state.readonly}
              onClick={() => {
                actionsRef.current.removeNode(selectedNode.id)
                setSelectedNodeId(null)
              }}
            >
              {t('videoWorkbench.deleteNode')}
            </button>
          </div>
        </>
      ) : (
        <p className={MUTED_TEXT_CLASS}>{t('videoWorkbench.inspectorEmpty')}</p>
      )}
    </aside>
  )

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-primary)]">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--border-color)] px-4">
        <span className="truncate text-sm font-medium">{project.name}</span>
        <span className="text-xs text-[var(--text-color-tertiary)]">
          {outputLabel}
        </span>
        <span className="text-xs text-[var(--text-color-tertiary)]">
          {`${t('videoWorkbench.statsDuration')} ${secondsLabel(totalDuration)}`}
        </span>
        <span className="text-xs text-[var(--text-color-tertiary)]">
          {`${clipCount} ${t('videoWorkbench.statsClips')}`}
        </span>
        <span className="text-xs text-[var(--text-color-tertiary)]">
          {`${nodes.length} ${t('videoWorkbench.statsNodes')}`}
        </span>

        <div className="ml-2 flex items-center rounded-md bg-[var(--bg-color-tertiarycontainer)] p-0.5">
          {VIEW_MODES.map((mode) => (
            <button
              key={mode}
              className={[
                'rounded px-2.5 py-1 text-xs transition-colors',
                view === mode ? ACTIVE_VIEW_BUTTON_CLASS : IDLE_VIEW_BUTTON_CLASS,
              ].join(' ')}
              onClick={() => setView(mode)}
            >
              {mode === 'canvas'
                ? t('videoWorkbench.viewCanvas')
                : t('videoWorkbench.viewTimeline')}
            </button>
          ))}
        </div>

        <span className="ml-auto text-xs text-[var(--text-color-tertiary)]">
          {state.readonly ? t('videoWorkbench.readonlyHint') : syncLabel}
        </span>
      </header>

      <div className="flex min-h-0 flex-1">
        <CwSplit
          firstSize={leftPanelSize}
          className="min-h-0 min-w-0 flex-1"
          firstMinSize="8.5rem"
          firstMaxSize="20rem"
          secondMinSize="20rem"
          dividerHitPx={5}
          onFirstSizeChange={setLeftPanelSize}
          firstSlot={leftAside}
          secondSlot={
            <CwSplit
              firstSize={stagePanelSize}
              className="min-h-0 min-w-0 flex-1"
              firstMinSize="70%"
              secondMinSize="15rem"
              dividerHitPx={5}
              onFirstSizeChange={setStagePanelSize}
              firstSlot={stageSection}
              secondSlot={inspectorAside}
            />
          }
        />
      </div>
    </div>
  )
}
