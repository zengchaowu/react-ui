/**
 * 节点视图注册表（React 端）。
 *
 * 文档树渲染只做「取注册表 → 渲染」，不再写按节点类型的条件长链；
 * 新增一种复杂节点（如新的 embed 块）只要在这里登记一个组件。
 *
 * 两种视图分开注册：
 * - `nodeViews`：块级视图，入参 `node` / `path`，需要选中态的自己声明；
 * - `atomViews`：图片与表格两用（行内 / 独占一行），额外接收 `inline` / `atomStart` / `selected`。
 */
import type { ComponentType } from 'react'
import {
  DOC_ATTACHMENT_NODE,
  DOC_BLOCK_MATH_NODE,
  DOC_DOC_LINK_NODE,
  DOC_EMOJI_NODE,
  DOC_IMAGE_NODE,
  DOC_INLINE_MATH_NODE,
  DOC_SHEET_NODE,
  DOC_TABLE_NODE,
  DOC_TAG_NODE,
  DOC_TOC_NODE,
} from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type {
  DocNodeViewProps,
  DocNodeViewRegistry,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/plugins'
import { BsDocumentCodeBlock } from './BsDocumentCodeBlock'
import { BsDocumentRule } from './BsDocumentRule'
import { BsDocumentImageBlock } from './BsDocumentImageBlock'
import { BsDocumentTableBlock } from './BsDocumentTableBlock'
import { BsDocumentTocBlock } from './BsDocumentTocBlock'
import { BsDocumentMathBlock } from './BsDocumentMathBlock'
import { BsDocumentAttachmentBlock } from './BsDocumentAttachmentBlock'
import { BsDocumentEmojiBlock } from './BsDocumentEmojiBlock'
import { BsDocumentTagBlock } from './BsDocumentTagBlock'
import { BsDocumentDocLinkBlock } from './BsDocumentDocLinkBlock'
import { BsDocumentSheetBlock } from './BsDocumentSheetBlock'

/** 注册项：`selectable` 表示视图需要块级选中态 */
export interface DocNodeViewEntry {
  component: ComponentType<DocNodeViewProps>
  selectable?: boolean
}

/** 块级视图：独占一行的节点（图片 / 表格也允许作为块出现） */
const nodeViewRegistry: DocNodeViewRegistry<DocNodeViewEntry> = {
  codeBlock: { component: BsDocumentCodeBlock },
  horizontalRule: { component: BsDocumentRule, selectable: true },
  [DOC_IMAGE_NODE]: { component: BsDocumentImageBlock, selectable: true },
  [DOC_TABLE_NODE]: { component: BsDocumentTableBlock, selectable: true },
  [DOC_TOC_NODE]: { component: BsDocumentTocBlock },
  [DOC_BLOCK_MATH_NODE]: { component: BsDocumentMathBlock },
  [DOC_ATTACHMENT_NODE]: { component: BsDocumentAttachmentBlock, selectable: true },
  [DOC_DOC_LINK_NODE]: { component: BsDocumentDocLinkBlock, selectable: true },
  [DOC_SHEET_NODE]: { component: BsDocumentSheetBlock, selectable: true },
}

/** 行内 atom 视图（图片 / 表格在块级与行内两种位置复用同一组件） */
const atomViewRegistry: DocNodeViewRegistry<DocNodeViewEntry> = {
  [DOC_IMAGE_NODE]: { component: BsDocumentImageBlock, selectable: true },
  [DOC_TABLE_NODE]: { component: BsDocumentTableBlock, selectable: true },
  [DOC_INLINE_MATH_NODE]: { component: BsDocumentMathBlock },
  [DOC_EMOJI_NODE]: { component: BsDocumentEmojiBlock, selectable: true },
  [DOC_TAG_NODE]: { component: BsDocumentTagBlock, selectable: true },
}

/** 取块级节点视图；未登记返回 null，渲染层回落到通用分支 */
export function resolveDocNodeView(type: string): DocNodeViewEntry | null {
  return nodeViewRegistry[type] ?? null
}

/** 取行内 atom 视图；未登记返回 null（硬换行等由渲染层内置处理） */
export function resolveDocAtomView(type: string): DocNodeViewEntry | null {
  return atomViewRegistry[type] ?? null
}

/** 登记 / 覆盖一个块级节点视图（宿主扩展用） */
export function registerDocNodeView(type: string, entry: DocNodeViewEntry): void {
  nodeViewRegistry[type] = entry
}

/** 登记 / 覆盖一个行内 atom 视图 */
export function registerDocAtomView(type: string, entry: DocNodeViewEntry): void {
  atomViewRegistry[type] = entry
}
