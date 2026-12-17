import { useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { DocBlockType, DocListKind } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { docActiveMarkTypes, docMarkAttrs } from '@zengchaowu/shared/functions/editor/doc/docMarks'
import { canRedoDocHistory, canUndoDocHistory } from '@zengchaowu/shared/functions/editor/doc/docHistory'
import { getDocNode } from '@zengchaowu/shared/functions/editor/doc/docTree'
import { compareDocPoints } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { DOC_HIGHLIGHT_COLORS, DOC_TEXT_COLORS } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docColorPalettes'
import {
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import type { DocToolbarIconName } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docToolbarIcons'
import { CwIcon } from '../CwIcon/CwIcon'
import { DocToolbarIcon } from './DocToolbarIcon'
import { BsDocColorPalette } from './BsDocColorPalette'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

const toolbarBtn =
  'inline-flex h-7 min-w-7 items-center justify-center rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent'
const toolbarBtnOn =
  '!bg-[var(--button-brand-tint-active-bg)] !text-[var(--brand-color-6)] hover:!bg-[var(--button-brand-tint-active-bg)] hover:!text-[var(--brand-color-6)]'
const dividerClass = 'mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]'

export interface BsDocumentToolbarProps {
  state: DocEditorState
  readonly: boolean
  layout: 'single' | 'double'
  linkActive: boolean
  canCreateLink: boolean
  /**
   * 焦点是否在正文里。
   *
   * 在标题 / 元信息这类正文之外的输入框里编辑时，正文选区没有变化，
   * 工具栏若继续跟着它走就会显示「上次停留那一行」的块类型与格式；
   * 传 false 让工具栏回到默认态（段落、无格式）。
   */
  active?: boolean
  onCommand: (command: DocEditorCommand) => void
  onOpenInsert: (anchor: HTMLElement | null) => void
  onOpenLink: (anchor: HTMLElement | null) => void
  onRemoveLink: () => void
  onLayoutChange: (layout: 'single' | 'double' | 'hidden') => void
}

/**
 * 文档工具栏：文本样式、行内格式、列表、对齐、引用 / 代码块与布局切换。
 *
 * 所有按钮都只执行一条数据化命令（`DocEditorCommand`），按钮的激活状态由
 * 文档状态与选区推导，不持有任何编辑器内核引用。
 */
export function BsDocumentToolbar({
  state,
  readonly,
  layout,
  linkActive,
  canCreateLink,
  active,
  onCommand,
  onOpenInsert,
  onOpenLink,
  onRemoveLink,
  onLayoutChange,
}: BsDocumentToolbarProps) {
  const t = useCommonDocEditorText()
  const insertButtonRef = useRef<HTMLButtonElement | null>(null)
  const linkButtonRef = useRef<HTMLButtonElement | null>(null)

  const [blockTypeOpen, setBlockTypeOpen] = useState(false)
  const [fontColorOpen, setFontColorOpen] = useState(false)
  const [highlightOpen, setHighlightOpen] = useState(false)
  const [lastFontColor, setLastFontColor] = useState<string | null>(null)
  const [lastHighlightColor, setLastHighlightColor] = useState<string | null>(null)

  /**
   * 焦点不在正文时，用一份最小文档状态推导所有控件。
   *
   * 正文选区这时根本没变，直接跟着它走会让工具栏停留在上一行的块类型与格式；
   * 换成空段落 + 折叠到文首的选区，按钮状态自然回到默认（段落、无格式、左对齐）。
   * 撤销 / 重做可用性仍看真实 history。
   */
  const view: DocEditorState = active === false
    ? {
        ...state,
        doc: { type: 'doc', content: [{ type: 'paragraph' }] },
        selection: { anchor: { path: [0], offset: 0 }, head: { path: [0], offset: 0 } },
        storedMarks: [],
      }
    : state

  /**
   * 块属性看「选区起点」所在的块。
   *
   * 跨块选区的 head 可能停在下一块开头（浏览器双击 / 三击空白时就是这样），
   * 按 head 取块类型会把「选中整段正文」显示成下一行的标题。
   */
  const blockPath = compareDocPoints(view.selection.anchor, view.selection.head) <= 0
    ? view.selection.anchor.path
    : view.selection.head.path

  const caretNode = getDocNode(view.doc, blockPath)
  const blockType = caretNode?.type === 'heading'
    ? `h${Number(caretNode.attrs?.level ?? 1)}`
    : 'paragraph'

  const blockTypes: Array<{ value: string; icon: DocToolbarIconName; label: string }> = [
    { value: 'paragraph', icon: 'block-paragraph', label: t('commonDocEditor.paragraph') },
    { value: 'h1', icon: 'block-h1', label: t('commonDocEditor.heading1') },
    { value: 'h2', icon: 'block-h2', label: t('commonDocEditor.heading2') },
    { value: 'h3', icon: 'block-h3', label: t('commonDocEditor.heading3') },
    { value: 'h4', icon: 'block-h4', label: t('commonDocEditor.heading4') },
    { value: 'h5', icon: 'block-h5', label: t('commonDocEditor.heading5') },
    { value: 'h6', icon: 'block-h6', label: t('commonDocEditor.heading6') },
  ]
  const blockTypeLabel = blockTypes.find((item) => item.value === blockType)?.label ?? ''

  /** 折叠光标时用「待输入格式」，有选区时用选区内文字的实际格式 */
  const { anchor, head } = view.selection
  const collapsed = anchor.path.join(',') === head.path.join(',') && anchor.offset === head.offset
  const activeMarkTypes = collapsed
    ? new Set((view.storedMarks ?? []).map((mark) => mark.type))
    : new Set(docActiveMarkTypes(view.doc, view.selection))

  const isMarkActive = (type: string) => activeMarkTypes.has(type)

  /** 当前块是否在指定列表里 */
  function isListActive(kind: DocListKind): boolean {
    const itemPath = blockPath.slice(0, -1)
    const listPath = blockPath.slice(0, -2)
    const list = getDocNode(view.doc, listPath)
    if (!list || list.type !== kind) return false
    const item = getDocNode(view.doc, itemPath)
    return item?.type === 'listItem' || item?.type === 'taskItem'
  }

  const isBlockquoteActive = () => getDocNode(view.doc, blockPath.slice(0, -1))?.type === 'blockquote'
  const isCodeBlockActive = () => getDocNode(view.doc, blockPath)?.type === 'codeBlock'

  function isAlignActive(align: 'left' | 'center' | 'right'): boolean {
    const value = getDocNode(view.doc, blockPath)?.attrs?.textAlign
    if (align === 'left') return value !== 'center' && value !== 'right'
    return value === align
  }

  const canUndo = canUndoDocHistory(state.history)
  const canRedo = canRedoDocHistory(state.history)
  /**
   * 某个标记当前的属性：折叠光标看待输入格式，有选区看选区内文字的实际标记。
   *
   * 只查选区文字不够：折叠光标下点颜色只是记进 `storedMarks`，还没有落到任何文字上，
   * 按文字查永远是 null，色板就永远显示不出选中态。
   */
  const currentMarkAttrs = (type: string): Record<string, unknown> | null => {
    if (active === false) return null
    if (collapsed) {
      return (view.storedMarks ?? []).find((mark) => mark.type === type)?.attrs ?? null
    }
    return docMarkAttrs(view.doc, view.selection, type)
  }

  const currentFontColor = (currentMarkAttrs('textStyle')?.color as string) ?? null
  const currentHighlight = (currentMarkAttrs('highlight')?.color as string) ?? null

  function execute(command: DocEditorCommand) {
    if (readonly) return
    onCommand(command)
  }

  function setBlockType(value: string) {
    setBlockTypeOpen(false)
    if (value === 'paragraph') {
      execute({ type: 'setBlockType', blockType: { type: 'paragraph' } })
      return
    }
    const level = Number(value.slice(1))
    if (!Number.isInteger(level) || level < 1 || level > 6) return
    const blockTypeCommand: DocBlockType = { type: 'heading', level: level as 1 | 2 | 3 | 4 | 5 | 6 }
    execute({ type: 'setBlockType', blockType: blockTypeCommand })
  }

  function applyFontColor(color: string | null) {
    setFontColorOpen(false)
    setLastFontColor(color)
    if (color) execute({ type: 'setMark', mark: { type: 'textStyle', attrs: { color } } })
    else execute({ type: 'unsetMark', markType: 'textStyle' })
  }

  function applyHighlight(color: string | null) {
    setHighlightOpen(false)
    setLastHighlightColor(color)
    if (color) execute({ type: 'setMark', mark: { type: 'highlight', attrs: { color } } })
    else execute({ type: 'unsetMark', markType: 'highlight' })
  }

  function setAlign(align: 'left' | 'center' | 'right') {
    execute({ type: 'setNodeAttrs', path: [...head.path], attrs: { textAlign: align } })
  }

  /** 行内格式按钮：文案走 i18n，图标名与标记类型一一对应 */
  const markButtons: Array<{ type: string; icon: DocToolbarIconName; label: string }> = [
    { type: 'bold', icon: 'bold', label: t('commonDocEditor.bold') },
    { type: 'italic', icon: 'italic', label: t('commonDocEditor.italic') },
    { type: 'underline', icon: 'underline', label: t('commonDocEditor.underline') },
    { type: 'strike', icon: 'strike', label: t('commonDocEditor.strike') },
  ]

  /** 对齐按钮 */
  const alignButtons: Array<{ value: 'left' | 'center' | 'right'; icon: DocToolbarIconName; label: string }> = [
    { value: 'left', icon: 'align-left', label: t('commonDocEditor.alignLeft') },
    { value: 'center', icon: 'align-center', label: t('commonDocEditor.alignCenter') },
    { value: 'right', icon: 'align-right', label: t('commonDocEditor.alignRight') },
  ]

  /**
   * 点工具栏时不要抢焦点。
   *
   * 按钮默认会把焦点从正文移到按钮上，浏览器随即丢掉原生选区，
   * 表现就是「选中几个字点加粗，选区背景色没了」。
   */
  function onToolbarMouseDown(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
    event.preventDefault()
  }

  return (
    <div
      className="flex shrink-0 flex-wrap items-center justify-center gap-0.5 border-b border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 py-1.5"
      role="toolbar"
      onMouseDown={onToolbarMouseDown}
    >
      <button
        ref={insertButtonRef}
        type="button"
        className={toolbarBtn}
        title={t('commonDocEditor.insert')}
        aria-label={t('commonDocEditor.insert')}
        onClick={() => onOpenInsert(insertButtonRef.current)}
      >
        <DocToolbarIcon name="insert" />
      </button>

      <span className={dividerClass} />

      <button
        type="button"
        className={toolbarBtn}
        disabled={!canUndo}
        title={t('commonDocEditor.undo')}
        aria-label={t('commonDocEditor.undo')}
        onClick={() => execute({ type: 'undo' })}
      >
        <DocToolbarIcon name="undo" />
      </button>
      <button
        type="button"
        className={toolbarBtn}
        disabled={!canRedo}
        title={t('commonDocEditor.redo')}
        aria-label={t('commonDocEditor.redo')}
        onClick={() => execute({ type: 'redo' })}
      >
        <DocToolbarIcon name="redo" />
      </button>

      <span className={dividerClass} />

      <div className="relative">
        <button
          type="button"
          className={`inline-flex h-7 items-center gap-1 rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)]${blockTypeOpen ? ' !bg-[var(--bg-color-component-hover)]' : ''}`}
          title={t('commonDocEditor.textStyle')}
          aria-label={t('commonDocEditor.textStyle')}
          aria-expanded={blockTypeOpen}
          onClick={() => setBlockTypeOpen((open) => !open)}
        >
          <span className="whitespace-nowrap">{blockTypeLabel}</span>
          <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
        </button>
        {blockTypeOpen ? (
          <>
            <div className="fixed inset-0 z-[var(--z-index-sticky)]" onClick={() => setBlockTypeOpen(false)} />
            <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
              <div className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} flex w-40 flex-col gap-1 p-1`}>
                {blockTypes.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={[
                      CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                      item.value === blockType
                        ? `${CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS} text-[var(--brand-color-6)]`
                        : CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
                    ].join(' ')}
                    onClick={() => setBlockType(item.value)}
                  >
                    <DocToolbarIcon name={item.icon} className="shrink-0" />
                    <span className="flex-1 whitespace-nowrap text-left">{item.label}</span>
                    {item.value === blockType ? <DocToolbarIcon name="check" className="shrink-0" /> : null}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : null}
      </div>

      <span className={dividerClass} />

      {markButtons.map((item) => (
        <button
          key={item.type}
          type="button"
          className={`${toolbarBtn} ${isMarkActive(item.type) ? toolbarBtnOn : ''}`}
          title={item.label}
          aria-label={item.label}
          aria-pressed={isMarkActive(item.type)}
          onClick={() => execute({ type: 'toggleMark', mark: { type: item.type } })}
        >
          <DocToolbarIcon name={item.icon} />
        </button>
      ))}

      <div className="relative flex items-center">
        <button
          type="button"
          className={`${toolbarBtn} !rounded-r-none !pr-1`}
          title={t('commonDocEditor.fontColor')}
          aria-label={t('commonDocEditor.fontColor')}
          onClick={() => applyFontColor(lastFontColor)}
        >
          <span className="relative flex h-4 w-4 items-center justify-center">
            <DocToolbarIcon name="font-color" size="0.875rem" />
            <span
              className="absolute bottom-0 left-1/2 h-0.5 w-[0.875rem] -translate-x-1/2 rounded-full"
              style={{ backgroundColor: currentFontColor || lastFontColor || 'var(--text-color-primary)' }}
              aria-hidden="true"
            />
          </span>
        </button>
        <button
          type="button"
          className={`${toolbarBtn} !min-w-4 !rounded-l-none !pl-0.5 !pr-1 ${fontColorOpen ? toolbarBtnOn : ''}`}
          title={t('commonDocEditor.fontColor')}
          aria-label={t('commonDocEditor.fontColor')}
          aria-expanded={fontColorOpen}
          onClick={() => setFontColorOpen((open) => !open)}
        >
          <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
        </button>
        {fontColorOpen ? (
          <>
            <div className="fixed inset-0 z-[var(--z-index-sticky)]" onClick={() => setFontColorOpen(false)} />
            <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
              <BsDocColorPalette
                colors={DOC_TEXT_COLORS}
                value={currentFontColor}
                defaultLabel={t('commonDocEditor.defaultColor')}
                defaultSwatch="var(--text-color-primary)"
                onSelect={applyFontColor}
              />
            </div>
          </>
        ) : null}
      </div>

      <div className="relative flex items-center">
        <button
          type="button"
          className={`${toolbarBtn} !rounded-r-none !pr-1`}
          title={t('commonDocEditor.highlight')}
          aria-label={t('commonDocEditor.highlight')}
          onClick={() => applyHighlight(lastHighlightColor)}
        >
          <span className="relative flex h-4 w-4 items-center justify-center">
            <DocToolbarIcon name="highlight" size="0.875rem" />
            <span
              className="absolute bottom-0 left-1/2 h-0.5 w-[0.875rem] -translate-x-1/2 rounded-full"
              style={{ backgroundColor: currentHighlight || lastHighlightColor || 'transparent' }}
              aria-hidden="true"
            />
          </span>
        </button>
        <button
          type="button"
          className={`${toolbarBtn} !min-w-4 !rounded-l-none !pl-0.5 !pr-1 ${highlightOpen ? toolbarBtnOn : ''}`}
          title={t('commonDocEditor.highlight')}
          aria-label={t('commonDocEditor.highlight')}
          aria-expanded={highlightOpen}
          onClick={() => setHighlightOpen((open) => !open)}
        >
          <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
        </button>
        {highlightOpen ? (
          <>
            <div className="fixed inset-0 z-[var(--z-index-sticky)]" onClick={() => setHighlightOpen(false)} />
            <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
              <BsDocColorPalette
                colors={DOC_HIGHLIGHT_COLORS}
                value={currentHighlight}
                defaultLabel={t('commonDocEditor.noColor')}
                onSelect={applyHighlight}
              />
            </div>
          </>
        ) : null}
      </div>

      {layout === 'double' ? <span className="basis-full" aria-hidden="true" /> : <span className={dividerClass} />}

      <button
        type="button"
        className={`${toolbarBtn} ${isListActive('bulletList') ? toolbarBtnOn : ''}`}
        title={t('commonDocEditor.bulletList')}
        aria-label={t('commonDocEditor.bulletList')}
        aria-pressed={isListActive('bulletList')}
        onClick={() => execute({ type: 'toggleList', kind: 'bulletList' })}
      >
        <DocToolbarIcon name="bullet-list" />
      </button>
      <button
        type="button"
        className={`${toolbarBtn} ${isListActive('orderedList') ? toolbarBtnOn : ''}`}
        title={t('commonDocEditor.orderedList')}
        aria-label={t('commonDocEditor.orderedList')}
        aria-pressed={isListActive('orderedList')}
        onClick={() => execute({ type: 'toggleList', kind: 'orderedList' })}
      >
        <DocToolbarIcon name="ordered-list" />
      </button>
      <button
        type="button"
        className={`${toolbarBtn} ${isListActive('taskList') ? toolbarBtnOn : ''}`}
        title={t('commonDocEditor.taskList')}
        aria-label={t('commonDocEditor.taskList')}
        aria-pressed={isListActive('taskList')}
        onClick={() => execute({ type: 'toggleList', kind: 'taskList' })}
      >
        <DocToolbarIcon name="task-list" />
      </button>
      <button
        ref={linkButtonRef}
        type="button"
        className={`${toolbarBtn} ${linkActive ? toolbarBtnOn : ''}`}
        title={t(linkActive ? 'commonDocEditor.linkUnlink' : 'commonDocEditor.link')}
        aria-label={t(linkActive ? 'commonDocEditor.linkUnlink' : 'commonDocEditor.link')}
        aria-pressed={linkActive}
        disabled={!canCreateLink}
        onClick={() => {
          if (linkActive) onRemoveLink()
          else onOpenLink(linkButtonRef.current)
        }}
      >
        <DocToolbarIcon name={linkActive ? 'unlink' : 'link'} />
      </button>

      <span className={dividerClass} />

      {alignButtons.map((item) => (
        <button
          key={item.value}
          type="button"
          className={`${toolbarBtn} ${isAlignActive(item.value) ? toolbarBtnOn : ''}`}
          title={item.label}
          aria-label={item.label}
          aria-pressed={isAlignActive(item.value)}
          onClick={() => setAlign(item.value)}
        >
          <DocToolbarIcon name={item.icon} />
        </button>
      ))}

      <span className={dividerClass} />

      <button
        type="button"
        className={`${toolbarBtn} ${isBlockquoteActive() ? toolbarBtnOn : ''}`}
        title={t('commonDocEditor.blockquote')}
        aria-label={t('commonDocEditor.blockquote')}
        aria-pressed={isBlockquoteActive()}
        onClick={() => execute({ type: 'setBlockType', blockType: { type: 'blockquote' } })}
      >
        <DocToolbarIcon name="quote" />
      </button>
      <button
        type="button"
        className={`${toolbarBtn} ${isCodeBlockActive() ? toolbarBtnOn : ''}`}
        title={t('commonDocEditor.codeBlock')}
        aria-label={t('commonDocEditor.codeBlock')}
        aria-pressed={isCodeBlockActive()}
        onClick={() => execute({ type: 'setBlockType', blockType: { type: 'codeBlock' } })}
      >
        <DocToolbarIcon name="code" />
      </button>

      <span className={dividerClass} />

      <button
        type="button"
        className={toolbarBtn}
        title={t('commonDocEditor.toolbarHidden')}
        aria-label={t('commonDocEditor.toolbarHidden')}
        onClick={() => onLayoutChange('hidden')}
      >
        <CwIcon name="common--dir--arrow-up-line" prefix="icon" size={1} />
      </button>
    </div>
  )
}

export default BsDocumentToolbar
