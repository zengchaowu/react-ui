import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import StarterKit from '@zengchaowu/ui-shared-rich-text/starter-kit'
import { Editor, Node } from '@zengchaowu/ui-shared-rich-text/core'
import { ReactNodeViewRenderer } from '@zengchaowu/ui-shared-rich-text-react'
import { BsDocumentSelectAll } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/selectAll'
import BsYjsDocumentEditor from './BsYjsDocumentEditor'
import { createBsDocumentImageNodeView } from './createBsDocumentImageNodeView'
import { createBsDocumentCodeBlockExtension } from './createBsDocumentCodeBlockExtension'

type BsYjsDocumentEditorStoryArgs = {
  captureMode: boolean
}

const meta: Meta<BsYjsDocumentEditorStoryArgs> = {
  title: '1. Components/Doc/BsYjsDocumentEditor',
  component: BsYjsDocumentEditor,
  parameters: {
    docs: {
      description: {
        component:
          '协同文档编辑器：工具栏 + ProseMirror 正文 + 远端光标头像。对外只暴露 state，Yjs / Hocuspocus 连接由宿主的 shared 协同会话负责。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    captureMode: { control: 'boolean' },
  },
}
export default meta
type Story = StoryObj<typeof meta>

/** 演示用图片节点：属性协议与宿主一致，只省略真实上传 */
const StoryImage = Node.create({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes: () => ({
    src: { default: null },
    alt: { default: null },
    width: { default: null },
    align: { default: null },
  }),
  parseHTML: () => [{ tag: 'img[src]' }],
  renderHTML: ({ node }: { node: { attrs: Record<string, unknown> } }) => [
    'img',
    { src: node.attrs.src, alt: node.attrs.alt },
  ],
  addNodeView() {
    return ReactNodeViewRenderer(
      createBsDocumentImageNodeView({
        uploadImage: async (file: File) => ({ publicUrl: URL.createObjectURL(file) }),
      }),
    )
  },
})

/** 演示用代码块节点：复用宿主的 NodeView 与高度协议 */
const StoryCodeBlock = Node.create({
  name: 'codeBlock',
  group: 'block',
  content: 'text*',
  marks: '',
  code: true,
  defining: true,
  addAttributes: () => ({ language: { default: null } }),
  parseHTML: () => [{ tag: 'pre', preserveWhitespace: 'full' }],
  renderHTML: ({ node }: { node: { attrs: Record<string, unknown> } }) => [
    'pre',
    ['code', { class: node.attrs.language ? `language-${node.attrs.language}` : null }, 0],
  ],
})

/** 内联 SVG，避免 Storybook 依赖外网图片 */
const DEMO_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='180'%3E%3Crect width='320' height='180' fill='%23cfe3ff'/%3E%3C/svg%3E"

const DEMO_CONTENT = [
  '<h1>协同文档</h1>',
  '<p>选中文字后可以切换标题、加粗、列表；右上角光标会显示协作者的实时位置。</p>',
  `<img src="${DEMO_IMAGE}" alt="示例图片">`,
  '<pre><code>const answer = 42\nconsole.log(answer)</code></pre>',
  '<p>正文参考 /表 后续说明</p>',
].join('')

/** 用真实 Tiptap 实例演示工具栏与正文排版 */
function DemoHost({ captureMode }: BsYjsDocumentEditorStoryArgs) {
  const [editor] = useState(
    () =>
      new Editor({
        content: DEMO_CONTENT,
        extensions: [
          StarterKit.configure({ codeBlock: false }),
          StoryImage,
          createBsDocumentCodeBlockExtension({ codeBlock: StoryCodeBlock }),
          BsDocumentSelectAll,
        ],
      }),
  )

  useEffect(() => () => editor.destroy(), [editor])

  return <BsYjsDocumentEditor state={{ editor, captureMode, syncState: 'online' }} />
}

export const Basic: Story = {
  args: { captureMode: false },
  render: (args) => <DemoHost captureMode={args.captureMode} />,
}

export const CaptureMode: Story = {
  args: { captureMode: true },
  render: (args) => <DemoHost captureMode={args.captureMode} />,
}
