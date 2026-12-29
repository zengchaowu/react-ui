import { Fragment, useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import type { CwPopupInstance } from '../CwPopup/types'
import { CwIcon } from '../CwIcon/CwIcon'
import type {
  PopupPluginFunction,
  VirtualElement,
} from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import {
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import { createDocBlockShareDraft } from '@zengchaowu/shared/functions/editor/doc/docBlockShare'
import type { DocBlockShareDraft } from '@zengchaowu/shared/functions/editor/doc/docBlockShare'
import type {
  BsDocumentBlockImagePort,
  BsDocumentImSharePort,
  BsDocumentRefBlockSourcePort,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { findDocBlockElement } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { serializeDocBlockContent } from '@zengchaowu/shared/functions/editor/doc/docClipboard'
import { copyHtmlAndPlainToClipboard } from '@zengchaowu/shared/functions/dom/copyHtmlAndPlainToClipboard'
import { copyTextToClipboard } from '@zengchaowu/shared/functions/dom/copyTextToClipboard'
import {
  DOC_BLOCK_MENU_TYPES,
  canDocBlockChangeType,
  createDocBlockDeleteCommands,
  createDocBlockInsertBelowCommands,
  createDocBlockInsertRightCommands,
  createDocBlockTypeCommands,
  resolveDocBlockMenuActions,
  resolveDocBlockMenuSnapshot,
  type DocBlockMenuActionEntry,
  type DocBlockMenuAlign,
  type DocBlockMenuSubmenuContext,
  type DocBlockMenuTypeEntry,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/menu/docBlockMenu'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { showMessage } from '../../utils/appMessage'
import { BsDocColorPalette } from './BsDocColorPalette'
import { BsDocumentMenuPanel } from './BsDocumentMenuPanel'
import { BsDocumentShareImDialog } from './BsDocumentShareImDialog'
import { BsDocumentShareImageDialog } from './BsDocumentShareImageDialog'
import { DocGlyphIcon } from './DocGlyphIcon'
import { useSubmenuHover } from '../../hooks/useSubmenuHover'

export interface BsDocumentBlockMenuProps {
  modelValue: boolean
  doc: DocDocument
  path: number[] | null
  readonly: boolean
  virtualReference?: VirtualElement
  /** 段落深链生成器：缺省时「复制段落链接」置灰 */
  blockLink?: (path: readonly number[]) => string | null
  /** 发送到 IM 端口：缺省时「发送到会话」置灰 */
  shareIm?: BsDocumentImSharePort | null
  /** 块分享为图片端口：缺省时「分享为图片」置灰 */
  blockImage?: BsDocumentBlockImagePort | null
  /** 跨文档引用来源端口：缺省时块类型宫格的引用块置灰 */
  refBlockSource?: BsDocumentRefBlockSourcePort | null
  /** 编辑器正文根，用于定位待截图块 DOM */
  editorRoot?: HTMLElement | null
  /** 文档标题（宿主 host title / docMeta），用于分享草稿首行与图片文件名 */
  shareTitle?: string
  onUpdateModelValue: (value: boolean) => void
  onExecute: (commands: DocEditorCommand[]) => void
  onPickRefBlock: (path: number[]) => void
}

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

/** 二级面板从所属菜单项右侧浮出，间距比主菜单略大，避免贴着主菜单边缘 */
const subPlugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
]

/** 毛玻璃壳自带阴影极淡；用任意属性写 box-shadow（写法见斜杠面板注释） */
const panelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[15rem] p-1`
/** 二级面板壳：色板与列表都按「贴边内边距」呈现，具体宽度由内容决定 */
const subPanelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] p-1`
/** 子 CwPopup 的壳由内容自带卡片，这里不再叠加默认壳 */
const barePopupClass = 'p-0'

/**
 * 块手柄弹层：块类型宫格 + 动作列表 + 右侧二级面板。
 *
 * 结构对齐参考稿：上面 7 列 × 2 行的块类型图标，下面依次是字体颜色、
 * 缩进与对齐（右侧浮出二级面板）、复制 / 剪切 / 删除、分享、下方 / 右侧插入。
 * 条目顺序、图标与置灰状态来自 ui-shared 的 `menu/docBlockMenu`。
 */
export function BsDocumentBlockMenu({
  modelValue,
  doc,
  path,
  readonly,
  virtualReference,
  blockLink,
  shareIm,
  blockImage,
  refBlockSource,
  editorRoot,
  shareTitle,
  onUpdateModelValue,
  onExecute,
  onPickRefBlock,
}: BsDocumentBlockMenuProps) {
  const t = useCommonDocEditorText()
  /**
   * 右侧二级面板：内容完全由被悬停那一行的 `submenu` 数据决定，
   * 组件不认具体菜单名 —— 新增子菜单只改 ui-shared 的动作数据。
   *
   * 悬停切换、延时收起、面板自行关闭时的状态回收都在 shared 的 `submenuHover` 里。
   */
  const { path: submenuPath, controller: subMenu } = useSubmenuHover()
  /** 二级面板锚点：展开时那一行菜单的元素（滚动时按活引用重新量） */
  const subAnchorRef = useRef<HTMLElement | null>(null)
  const [subReference, setSubReference] = useState<VirtualElement | undefined>(undefined)
  /** 弹层实例：滚动时手动重算位置（内容区滚动不会冒泡到 window，必须捕获阶段监听） */
  const menuPopupRef = useRef<CwPopupInstance | null>(null)
  const subPopupRef = useRef<CwPopupInstance | null>(null)

  useEffect(() => {
    if (!modelValue) return
    let raf = 0
    /** 按帧重算一次弹层位置，避免滚动事件里逐条写样式 */
    const reposition = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        menuPopupRef.current?.updatePosition()
        subPopupRef.current?.updatePosition()
      })
    }
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    return () => {
      window.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [modelValue])

  /** 主菜单关闭时一并收起二级面板 */
  useEffect(() => {
    if (modelValue) return
    subMenu.close()
  }, [modelValue, subMenu])

  const snapshot = path
    ? resolveDocBlockMenuSnapshot(doc, path)
    : { typeId: 'paragraph', listKind: null, align: 'left' as DocBlockMenuAlign, indent: 0, color: null }
  /** 表格块只保留块级动作；宿主没注入 blockLink / shareIm 时对应分享动作置灰 */
  const menuActions = resolveDocBlockMenuActions(snapshot.typeId).map((entry) => {
    if (entry.id === 'copy-url' && !blockLink) return { ...entry, disabled: true }
    if (entry.id === 'share-im' && !shareIm) return { ...entry, disabled: true }
    if (entry.id === 'share-image' && !blockImage) return { ...entry, disabled: true }
    return entry
  })
  const typeEntries = DOC_BLOCK_MENU_TYPES.map((entry) =>
    entry.id === 'refBlock' ? { ...entry, disabled: !refBlockSource } : entry,
  )

  /** 发送到会话弹窗：草稿在点击时一次性生成（标题 + 摘要 + 深链纯文本） */
  const [shareOpen, setShareOpen] = useState(false)
  const [shareDraft, setShareDraft] = useState<DocBlockShareDraft | null>(null)
  const [shareImageOpen, setShareImageOpen] = useState(false)
  const [shareImageElement, setShareImageElement] = useState<HTMLElement | null>(null)
  /** 块类型宫格对表格隐藏（换类型会把整张表换成段落） */
  const canChangeType = canDocBlockChangeType(snapshot.typeId)

  /** 当前展开子菜单的那一行（数据自带 submenu，不需要单独的菜单名） */
  const activeAction = menuActions.find((action) => action.id === submenuPath[0]) ?? null

  /** 子菜单渲染上下文：条目里的命令需要文档 / 块路径 / 快照 */
  const subContext: DocBlockMenuSubmenuContext | null = path
    ? { doc, path, snapshot }
    : null

  /** 第一层子菜单内容：由被悬停那一行的 `submenu(context)` 现算 */
  const subEntries = activeAction?.submenu && subContext
    ? activeAction.submenu(subContext)
    : []

  function close() {
    onUpdateModelValue(false)
  }

  /** 展开某行的子菜单：锚点取那一行（活引用，滚动时子面板跟着走） */
  function openSubPanel(action: DocBlockMenuActionEntry, anchor: HTMLElement | null) {
    const rect = anchor?.getBoundingClientRect()
    subAnchorRef.current = anchor
    setSubReference({
      getBoundingClientRect: () => {
        const live = subAnchorRef.current
        if (live && live.isConnected) return live.getBoundingClientRect()
        return rect ?? new DOMRect()
      },
    })
    subMenu.hover(0, action.id)
  }

  /** 点击只负责展开：悬停已展开时再点一下不该把面板收掉，收起交给移开 / Esc */
  function toggleSubPanel(action: DocBlockMenuActionEntry, event: ReactMouseEvent<HTMLButtonElement>) {
    if (subMenu.isActive(0, action.id)) return
    openSubPanel(action, event.currentTarget)
  }

  /** 悬停到某一行：带子菜单就切过去，其余（含置灰 / 只读）收起当前面板 */
  function hoverAction(action: DocBlockMenuActionEntry, event: ReactMouseEvent<HTMLButtonElement>) {
    const expandable = !action.disabled && !readonly && Boolean(action.submenu)
    if (!expandable) {
      subMenu.hover(0, null)
      return
    }
    if (subMenu.isActive(0, action.id)) {
      subMenu.enter()
      return
    }
    openSubPanel(action, event.currentTarget)
  }

  function runType(entry: DocBlockMenuTypeEntry) {
    if (entry.disabled || readonly || !path) return
    if (entry.id === 'refBlock') {
      const targetPath = [...path]
      close()
      onPickRefBlock(targetPath)
      return
    }
    const commands = createDocBlockTypeCommands(doc, path, entry.id)
    if (!commands.length) return
    close()
    onExecute(commands)
  }

  /** 点击子菜单条目：执行它带来的命令（普通项 / 色板选择共用一条出口） */
  function runSubEntry(commands: DocEditorCommand[]) {
    if (readonly || !commands.length) return
    close()
    onExecute(commands)
  }

  /** 把整块内容写进剪贴板：HTML 保留结构，纯文本兜底 */
  async function copyBlock(target: number[]): Promise<boolean> {
    const content = serializeDocBlockContent(doc, target)
    const ok = await copyHtmlAndPlainToClipboard(content.html, content.text)
    showMessage(
      ok ? t('commonDocEditor.blockCopied') : t('commonDocEditor.blockCopyFailed'),
      ok ? 'success' : 'error',
    )
    return ok
  }

  /** 打开发送到 IM 会话弹窗：深链 + 标题 + 摘要在这里合成最终纯文本草稿 */
  function openShareIm(target: number[]): void {
    if (!shareIm) {
      showMessage(t('commonDocEditor.shareImUnavailable'), 'error')
      return
    }
    const url = blockLink?.(target) ?? null
    if (!url) {
      showMessage(t('commonDocEditor.blockLinkUnavailable'), 'error')
      return
    }
    const draft = createDocBlockShareDraft({
      doc,
      path: target,
      title: shareTitle ?? '',
      url,
    })
    if (!draft) {
      showMessage(t('commonDocEditor.shareImUnavailable'), 'error')
      return
    }
    setShareDraft(draft)
    setShareOpen(true)
  }

  /** 打开分享图片弹窗：先把路径映射到当前正文里的块根元素 */
  function openShareImage(target: number[]): void {
    if (!blockImage) {
      showMessage(t('commonDocEditor.shareImageUnavailable'), 'error')
      return
    }
    const element = findDocBlockElement(editorRoot ?? document, target)
    if (!element) {
      showMessage(t('commonDocEditor.shareImageElementMissing'), 'error')
      return
    }
    setShareImageElement(element)
    setShareImageOpen(true)
  }

  /** 复制段落深链：宿主没注入 blockLink 时菜单已置灰，这里再兜一层 */
  async function copyBlockLink(target: number[]): Promise<void> {
    const url = blockLink?.(target) ?? null
    if (!url) {
      showMessage(t('commonDocEditor.blockLinkUnavailable'), 'error')
      return
    }
    const ok = await copyTextToClipboard(url)
    showMessage(
      ok ? t('commonDocEditor.blockLinkCopied') : t('commonDocEditor.blockCopyFailed'),
      ok ? 'success' : 'error',
    )
  }

  function runAction(action: DocBlockMenuActionEntry, event: ReactMouseEvent<HTMLButtonElement>) {
    if (action.disabled || readonly || !path) return
    if (action.submenu) return toggleSubPanel(action, event)
    subMenu.close()
    if (action.id === 'share-im') {
      openShareIm(path)
      close()
      return
    }
    if (action.id === 'share-image') {
      openShareImage(path)
      close()
      return
    }
    if (action.id === 'copy-url') {
      void copyBlockLink(path)
      close()
      return
    }
    if (action.id === 'copy') {
      void copyBlock(path)
      close()
      return
    }
    if (action.id === 'cut') {
      // 剪切 = 复制成功后再删除；复制失败保留内容，避免用户误删
      void copyBlock(path).then((ok) => {
        if (ok) onExecute(createDocBlockDeleteCommands(doc, path))
      })
      close()
      return
    }
    if (action.id === 'delete') onExecute(createDocBlockDeleteCommands(doc, path))
    else if (action.id === 'insert-below') onExecute(createDocBlockInsertBelowCommands(doc, path))
    else if (action.id === 'insert-right') onExecute(createDocBlockInsertRightCommands(doc, path))
    else return
    close()
  }

  return (
    <Fragment>
      <CwPopup
        ref={menuPopupRef}
        modelValue={modelValue}
        virtualReference={virtualReference}
        placement="bottom-start"
        trigger="manual"
        plugins={plugins}
        popupClass={panelClass}
        triggerClass=""
        closeOnClickOutside
        extraTraps={() =>
          Array.from(document.querySelectorAll<HTMLElement>('[data-role="doc-block-submenu"]'))
        }
        onUpdateModelValue={onUpdateModelValue}
      >
        <div className="flex flex-col">
          {/* 块类型宫格：7 列 × 2 行，与参考稿一致（表格块没有可切换的文本类型） */}
          {canChangeType ? (
            <>
              <div className="grid grid-cols-7 gap-1 px-1 py-1">
                {typeEntries.map((entry) => {
                  const active = entry.id === snapshot.typeId
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={entry.disabled || readonly}
                      title={t(entry.labelKey)}
                      aria-label={t(entry.labelKey)}
                      aria-pressed={active}
                      data-role="drag-menu-block-type"
                      data-block-type={entry.id}
                      className={[
                        'flex h-6 w-6 items-center justify-center rounded',
                        active
                          ? 'bg-[var(--button-brand-tint-active-bg)] text-[var(--brand-color-6)]'
                          : 'text-[var(--text-color-primary)]',
                        entry.disabled || readonly
                          ? 'cursor-default opacity-40'
                          : 'hover:bg-[var(--bg-color-component-hover)]',
                      ].join(' ')}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => runType(entry)}
                    >
                      <DocGlyphIcon name={entry.icon} />
                    </button>
                  )
                })}
              </div>

              <span className="mx-1 my-1 h-px shrink-0 bg-[var(--border-color)]" />
            </>
          ) : null}

          <div className="flex flex-col gap-0.5">
            {menuActions.map((action) => {
              const expandable = Boolean(action.submenu)
              return (
                <Fragment key={action.id}>
                  {action.divider ? (
                    <span className="mx-1 my-1 h-px shrink-0 bg-[var(--border-color)]" />
                  ) : null}
                  <button
                    type="button"
                    disabled={action.disabled || readonly}
                    aria-expanded={expandable ? subMenu.isActive(0, action.id) : undefined}
                    data-role={`drag-menu-${action.id}`}
                    className={[
                      CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                      action.disabled || readonly
                        ? 'cursor-default opacity-40'
                        : `${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`,
                    ].join(' ')}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={(event) => hoverAction(action, event)}
                    onMouseLeave={subMenu.leave}
                    onClick={(event) => runAction(action, event)}
                  >
                    <DocGlyphIcon name={action.icon} className="text-[var(--text-color-secondary)]" />
                    <span className="min-w-0 flex-1 truncate text-left">{t(action.labelKey)}</span>
                    {expandable ? (
                      <CwIcon name="common--dir--arrow-right-line" prefix="icon" size={0.75} />
                    ) : null}
                  </button>
                </Fragment>
              )
            })}
          </div>
        </div>
      </CwPopup>

      {/* 子菜单：内容由被悬停那一行的 `submenu` 数据决定，条目自带 submenu 就继续往下一层递归 */}
      <CwPopup
        ref={subPopupRef}
        modelValue={Boolean(activeAction)}
        virtualReference={subReference}
        placement="right-start"
        trigger="manual"
        plugins={subPlugins}
        popupClass={barePopupClass}
        triggerClass=""
        closeOnClickOutside={false}
        onUpdateModelValue={(open) => {
          if (!open) subMenu.close()
        }}
      >
        {subContext ? (
          <BsDocumentMenuPanel
            entries={subEntries}
            level={0}
            path={submenuPath}
            context={subContext}
            controller={subMenu}
            subPlugins={subPlugins}
            popupClass={barePopupClass}
            panelClass={subPanelClass}
            readonly={readonly}
            onRun={runSubEntry}
          />
        ) : null}
      </CwPopup>

      {/* 发送到 IM 会话：Portal 到 body 的模态弹窗，与菜单弹层生命周期独立 */}
      <BsDocumentShareImDialog
        open={shareOpen}
        port={shareIm}
        draft={shareDraft}
        onUpdateOpen={setShareOpen}
      />

      <BsDocumentShareImageDialog
        open={shareImageOpen}
        port={blockImage}
        path={path ?? []}
        element={shareImageElement}
        title={shareTitle}
        onUpdateOpen={setShareImageOpen}
      />
    </Fragment>
  )
}

export default BsDocumentBlockMenu
