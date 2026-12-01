import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import { CwEditableTable } from './CwEditableTable'
import type { CwEditableGrid } from '@zengchaowu/ui-shared/components/CwEditableTable/types'

const sampleGrid: CwEditableGrid = {
  cells: [
    ['季度', '销售额', '同比'],
    ['Q1', 128000, '12%'],
    ['Q2', 156400, '18%'],
    ['Q3', 142900, '9%'],
  ],
  merges: [],
  colWidths: [120, 140, 100],
}

function cloneSample(): CwEditableGrid {
  return {
    cells: sampleGrid.cells.map((row) => row.slice()),
    merges: [],
    colWidths: (sampleGrid.colWidths ?? []).slice(),
  }
}

const meta: Meta<typeof CwEditableTable> = {
  title: '1. Components/Display/CwEditableTable',
  component: CwEditableTable,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '基于 CwDataTable 的可编辑网格内核：单元格编辑、行列拖拽、合并区域、右键菜单、剪贴板。撤销/重做由宿主注入。文档内嵌表格用 layout="content" 与内容等高。',
      },
    },
  },
  argTypes: {
    layout: { control: { type: 'select' }, options: ['fill', 'content'] },
    mode: { control: { type: 'select' }, options: ['edit', 'preview'] },
    headerRow: { control: 'boolean' },
    showRowNumber: { control: 'boolean' },
    readonly: { control: 'boolean' },
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {
  args: {
    layout: 'fill',
    headerRow: true,
    showRowNumber: true,
    formulaBar: true,
    mode: 'edit',
  },
  render: (args) => {
    const [grid, setGrid] = useState<CwEditableGrid>(cloneSample)
    return (
      <div className="h-[420px] w-full p-4">
        <CwEditableTable {...args} modelValue={grid} onModelValueChange={setGrid} />
      </div>
    )
  },
}

/** 文档内嵌形态：内容多高表格多高，没有行号列与公式栏 */
export const ContentLayout: Story = {
  args: {
    layout: 'content',
    headerRow: true,
    showRowNumber: false,
    mode: 'edit',
  },
  render: (args) => {
    const [grid, setGrid] = useState<CwEditableGrid>(cloneSample)
    return (
      <div className="w-full max-w-[720px] p-4">
        <CwEditableTable {...args} modelValue={grid} onModelValueChange={setGrid} />
      </div>
    )
  },
}
