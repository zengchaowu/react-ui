import type { Meta, StoryObj } from '@storybook/react'
import { createEmptyVideoProject } from '@zengchaowu/shared/functions/video/createEmptyVideoProject'
import { createVideoNode } from '@zengchaowu/shared/functions/video/graph'
import { createDefaultVideoCharacterDims } from '@zengchaowu/shared/functions/video/character'
import type {
  VideoWorkbenchActions,
  VideoWorkbenchState,
} from '@zengchaowu/shared/functions/video/workbench'
import type { VideoLibraryAsset } from '@zengchaowu/shared/types/videoLibrary'
import type { VideoCharacter } from '@zengchaowu/shared/types/videoCharacter'
import PageVideoWorkbench from './PageVideoWorkbench'

/** 演示用账号级角色：同一角色在不同状态下有不同长相与音色 */
const demoCharacter: VideoCharacter = {
  id: 'char-lan',
  userId: 'u-demo',
  name: '阿岚',
  baseAppearancePrompt: '银发少女，黑色风衣',
  defaultVoiceType: 'zh_female_cancan_mars_bigtts',
  dims: createDefaultVideoCharacterDims(),
  createdAt: '2026-12-07T00:00:00.000Z',
}

const project = createEmptyVideoProject({ name: '示例短片' })
project.nodes = [
  {
    ...createVideoNode('script', { id: 'n-script', x: 40, y: 40 }),
    title: '开场剧本',
    prompt: '雨夜霓虹街道，主角撑伞回头',
  },
  {
    ...createVideoNode('image', { id: 'n-char', x: 40, y: 190 }),
    title: '主角定妆',
    prompt: '银发少女，黑色风衣，愤怒',
    characterId: demoCharacter.id,
    characterSelections: { emotion: 'angry', look: 'battle' },
  },
  {
    ...createVideoNode('video', { id: 'n-shot', x: 320, y: 110 }),
    title: '镜头 01',
    prompt: '低角度跟拍，雨滴慢动作',
    model: 'seedance-2.5',
  },
]
project.edges = [
  { id: 'e1', from: 'n-script', to: 'n-shot' },
  { id: 'e2', from: 'n-char', to: 'n-shot' },
]

/** 演示用产出素材与片段：时间线视图能看到可拖拽 / 裁剪的片段 */
project.assets = [
  {
    id: 'asset-shot',
    kind: 'video',
    name: '镜头 01.mp4',
    url: 'https://www.w3schools.com/html/mov_bbb.mp4',
    duration: 6,
  },
]
project.nodes = project.nodes.map((node) =>
  node.id === 'n-shot' ? { ...node, assetId: 'asset-shot', status: 'done' } : node,
)
project.tracks = project.tracks.map((track) =>
  track.kind === 'video'
    ? {
        ...track,
        clips: [
          {
            id: 'clip-1',
            assetId: 'asset-shot',
            kind: 'video',
            start: 0,
            duration: 6,
            in: 0,
            speed: 1,
            volume: 1,
            opacity: 1,
          },
        ],
      }
    : track,
)

/** 演示用账号级素材库：左栏「素材库」页签里可直接点选复用 */
const libraryItems: VideoLibraryAsset[] = [
  {
    id: 'lib-shot-1',
    kind: 'video',
    name: '镜头 01.mp4',
    url: 'https://www.w3schools.com/html/mov_bbb.mp4',
    duration: 6,
    prompt: '低角度跟拍，雨滴慢动作',
    createdAt: '2026-12-07T00:00:00.000Z',
  },
  {
    id: 'lib-shot-2',
    kind: 'video',
    name: '镜头 02.mp4',
    url: 'https://www.w3schools.com/html/mov_bbb.mp4',
    duration: 6,
    prompt: '霓虹灯牌特写',
    createdAt: '2026-12-07T00:00:00.000Z',
  },
]

const state: VideoWorkbenchState = {
  project,
  readonly: false,
  syncState: 'online',
  library: { items: libraryItems, loading: false, error: false },
  characters: {
    items: [demoCharacter],
    loading: false,
    error: false,
  },
}

const actions: VideoWorkbenchActions = {
  addNode: () => {},
  moveNode: () => {},
  updateNode: () => {},
  connectNodes: () => {},
  removeNode: () => {},
  duplicateNode: () => {},
  removeEdge: () => {},
  appendNodeToTimeline: () => {},
  attachNodeAsset: () => {},
  refreshLibrary: async () => {},
  useLibraryAsset: () => {},
  refreshCharacters: async () => {},
  createCharacter: async () => {},
  updateCharacter: async () => {},
  removeCharacter: async () => {},
  uploadNodeAsset: async () => {},
  generateNode: async () => {},
  cancelGenerate: async () => {},
  moveClip: () => {},
  trimClip: () => {},
  splitClip: () => {},
  removeClip: () => {},
}

const meta: Meta<typeof PageVideoWorkbench> = {
  title: '4. Pages/PageVideoWorkbench',
  component: PageVideoWorkbench,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '视频工作台：节点画布 + 时间线双视图，左栏节点 / 素材库 / 角色，右栏检查器与角色编辑器。',
      },
    },
  },
  tags: ['autodocs'],
}
export default meta

type Story = StoryObj<typeof PageVideoWorkbench>

/** 默认 story：完整视频工作台 */
export const Default: Story = {
  render: () => (
    <div className="h-[46rem] w-full">
      <PageVideoWorkbench state={state} actions={actions} />
    </div>
  ),
}
