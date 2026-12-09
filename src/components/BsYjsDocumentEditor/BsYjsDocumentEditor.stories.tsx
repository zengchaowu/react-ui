import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import StarterKit from '@zengchaowu/ui-shared-rich-text/starter-kit'
import { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import BsYjsDocumentEditor from './BsYjsDocumentEditor'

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

/** 用真实 Tiptap 实例演示工具栏与正文排版 */
function DemoHost({ captureMode }: BsYjsDocumentEditorStoryArgs) {
  const [editor] = useState(
    () =>
      new Editor({
        content:
          '<h1>协同文档</h1><p>选中文字后可以切换标题、加粗、列表；右上角光标会显示协作者的实时位置。</p>',
        extensions: [StarterKit.configure({ history: false })],
      }),
  )

  useEffect(() => () => editor.destroy(), [editor])

  return (
    <BsYjsDocumentEditor
      state={{ editor, captureMode, syncState: 'online' }}
    />
  )
}

export const Basic: Story = {
  args: { captureMode: false },
  render: (args) => <DemoHost captureMode={args.captureMode} />,
}

export const CaptureMode: Story = {
  args: { captureMode: true },
  render: (args) => <DemoHost captureMode={args.captureMode} />,
}
