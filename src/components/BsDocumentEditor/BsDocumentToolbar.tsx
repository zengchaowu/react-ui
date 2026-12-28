import { useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { DocListKind } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  createDocAlignCommand,
  createDocBlockTypeCommand,
  createDocColorCommand,
  createDocTextStyleCommand,
  DOC_FONT_SIZE_OPTIONS,
  DOC_LINE_HEIGHT_OPTIONS,
  resolveDocToolbarSnapshot,
} from '@zengchaowu/shared/functions/editor/doc/docToolbarState'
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
import { BsDocValueMenu } from './BsDocValueMenu'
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
  /** 正文首块是文档标题：光标落在标题里时整条工具栏置灰 */
  titleBlock?: boolean
  /** 待确认的 AI 改写建议条数：大于 0 时在工具栏露出入口与角标 */
  aiSuggestionCount?: number
  /**
   * 评论入口：宿主注入评论能力后才出现。
   *
   * `count` 是未解决条数（渲染成角标），`open` 是侧栏是否展开（按钮激活态）。
   */
  comments?: { enabled: boolean; count: number; open: boolean }
  onCommand: (command: DocEditorCommand) => void
  onOpenInsert: (anchor: HTMLElement | null) => void
  onOpenLink: (anchor: HTMLElement | null) => void
  onOpenFind: (anchor: HTMLElement | null) => void
  onOpenAiSuggestions: () => void
  onToggleComments: () => void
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
  titleBlock,
  aiSuggestionCount,
  comments,
  onCommand,
  onOpenInsert,
  onOpenLink,
  onOpenFind,
  onOpenAiSuggestions,
  onToggleComments,
  onRemoveLink,
  onLayoutChange,
}: BsDocumentToolbarProps) {
  const t = useCommonDocEditorText()
  const insertButtonRef = useRef<HTMLButtonElement | null>(null)
  const linkButtonRef = useRef<HTMLButtonElement | null>(null)
  const findButtonRef = useRef<HTMLButtonElement | null>(null)

  const [blockTypeOpen, setBlockTypeOpen] = useState(false)
  const [fontColorOpen, setFontColorOpen] = useState(false)
  const [highlightOpen, setHighlightOpen] = useState(false)
  /** 字体色 / 背景色是单向设置：选色只改这里和当前选区，选区变化不会反写工具栏 */
  const [fontColor, setFontColor] = useState<string | null>(null)
  const [highlightColor, setHighlightColor] = useState<string | null>(null)

  /**
   * 按钮的激活状态全部来自快照。
   *
   * 焦点不在正文时由快照回落默认态（段落、无格式、左对齐）：正文选区这时没变，
   * 直接跟着它走会让工具栏停留在上一行的块类型与格式。撤销 / 重做仍看真实 history。
   */
  const snapshot = resolveDocToolbarSnapshot(state, { active, titleBlock, readonly })

  const blockType = snapshot.blockType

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

  const isMarkActive = (type: string) => snapshot.markTypes.includes(type)

  /** 当前块是否在指定列表里 */
  function isListActive(kind: DocListKind): boolean {
    return snapshot.listKind === kind
  }

  function isAlignActive(align: 'left' | 'center' | 'right'): boolean {
    return snapshot.align === align
  }

  const canUndo = snapshot.canUndo
  const canRedo = snapshot.canRedo
  /** 格式类按钮是否可用：只读、光标在标题块、或光标不在正文里，判定统一在 shared 快照里 */
  const formatDisabled = !snapshot.editable

  function execute(command: DocEditorCommand) {
    if (formatDisabled) return
    onCommand(command)
  }

  function setBlockType(value: string) {
    if (formatDisabled) return
    setBlockTypeOpen(false)
    const command = createDocBlockTypeCommand(value)
    if (command) execute(command)
  }

  function applyFontColor(color: string | null) {
    if (formatDisabled) return
    setFontColorOpen(false)
    setFontColor(color)
    // 字色 / 字号 / 行距共用 textStyle 一条标记，必须合并后再下发，否则会把另外两项抹掉
    execute(createDocTextStyleCommand(snapshot.textStyle, { color }))
  }

  /** 字号 / 行距：null 表示回到默认（只清除这一项，另外两项保留） */
  const fontSize = snapshot.textStyle.fontSize ?? null
  const lineHeight = snapshot.textStyle.lineHeight ?? null

  function applyFontSize(value: string | null) {
    execute(createDocTextStyleCommand(snapshot.textStyle, { fontSize: value }))
  }

  function applyLineHeight(value: string | null) {
    execute(createDocTextStyleCommand(snapshot.textStyle, { lineHeight: value }))
  }

  function applyHighlight(color: string | null) {
    if (formatDisabled) return
    setHighlightOpen(false)
    setHighlightColor(color)
    execute(createDocColorCommand('highlight', color))
  }

  function setAlign(align: 'left' | 'center' | 'right') {
    execute(createDocAlignCommand(snapshot.headPath, align))
  }

  /** 行内格式按钮：文案走 i18n，图标名与标记类型一一对应 */
  const markButtons: Array<{ type: string; icon: DocToolbarIconName; label: string }> = [
    { type: 'bold', icon: 'bold', label: t('commonDocEditor.bold') },
    { type: 'italic', icon: 'italic', label: t('commonDocEditor.italic') },
    { type: 'underline', icon: 'underline', label: t('commonDocEditor.underline') },
    { type: 'strike', icon: 'strike', label: t('commonDocEditor.strike') },
    { type: 'code', icon: 'code', label: t('commonDocEditor.inlineCode') },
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
        disabled={formatDisabled}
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
        disabled={readonly || !canUndo}
        title={t('commonDocEditor.undo')}
        aria-label={t('commonDocEditor.undo')}
        onClick={() => execute({ type: 'undo' })}
      >
        <DocToolbarIcon name="undo" />
      </button>
      <button
        type="button"
        className={toolbarBtn}
        disabled={readonly || !canRedo}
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
          className={`inline-flex h-7 items-center gap-1 rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent${blockTypeOpen ? ' !bg-[var(--bg-color-component-hover)]' : ''}`}
          disabled={formatDisabled}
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

      <BsDocValueMenu
        title={t('commonDocEditor.fontSize')}
        value={fontSize}
        options={DOC_FONT_SIZE_OPTIONS}
        defaultLabel={t('commonDocEditor.defaultStyle')}
        disabled={formatDisabled}
        onSelect={applyFontSize}
      />
      <BsDocValueMenu
        title={t('commonDocEditor.lineHeight')}
        value={lineHeight}
        options={DOC_LINE_HEIGHT_OPTIONS}
        defaultLabel={t('commonDocEditor.defaultStyle')}
        disabled={formatDisabled}
        onSelect={applyLineHeight}
      />

      <span className={dividerClass} />

      {markButtons.map((item) => (
        <button
          key={item.type}
          type="button"
          className={`${toolbarBtn} ${isMarkActive(item.type) ? toolbarBtnOn : ''}`}
          disabled={formatDisabled}
          title={item.label}
          aria-label={item.label}
          aria-pressed={isMarkActive(item.type)}
          onClick={() => execute({ type: 'toggleMark', mark: { type: item.type } })}
        >
          <DocToolbarIcon name={item.icon} />
        </button>
      ))}

      <div className="group relative flex items-center">
        <button
          type="button"
          className={`${toolbarBtn} !rounded-r-none !pr-1 ${formatDisabled ? '' : 'group-hover:bg-[var(--bg-color-component-hover)]'} ${fontColorOpen ? toolbarBtnOn : ''}`}
          disabled={formatDisabled}
          title={t('commonDocEditor.fontColor')}
          aria-label={t('commonDocEditor.fontColor')}
          onClick={() => applyFontColor(fontColor)}
        >
          <span className="relative flex h-4 w-4 items-center justify-center">
            <DocToolbarIcon name="font-color" size="0.875rem" />
            <span
              className="absolute bottom-0 left-1/2 h-0.5 w-[0.875rem] -translate-x-1/2 rounded-full"
              style={{ backgroundColor: fontColor || 'var(--text-color-primary)' }}
              aria-hidden="true"
            />
          </span>
        </button>
        <button
          type="button"
          className={`${toolbarBtn} !min-w-4 !rounded-l-none !pl-0.5 !pr-1 ${formatDisabled ? '' : 'group-hover:bg-[var(--bg-color-component-hover)]'} ${fontColorOpen ? toolbarBtnOn : ''}`}
          disabled={formatDisabled}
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
                value={fontColor}
                defaultLabel={t('commonDocEditor.defaultColor')}
                defaultSwatch="var(--text-color-primary)"
                onSelect={applyFontColor}
              />
            </div>
          </>
        ) : null}
      </div>

      <div className="group relative flex items-center">
        <button
          type="button"
          className={`${toolbarBtn} !rounded-r-none !pr-1 ${formatDisabled ? '' : 'group-hover:bg-[var(--bg-color-component-hover)]'} ${highlightOpen ? toolbarBtnOn : ''}`}
          disabled={formatDisabled}
          title={t('commonDocEditor.highlight')}
          aria-label={t('commonDocEditor.highlight')}
          onClick={() => applyHighlight(highlightColor)}
        >
          <span className="relative flex h-4 w-4 items-center justify-center">
            <DocToolbarIcon name="highlight" size="0.875rem" />
            <span
              className="absolute bottom-0 left-1/2 h-0.5 w-[0.875rem] -translate-x-1/2 rounded-full"
              style={{ backgroundColor: highlightColor || 'transparent' }}
              aria-hidden="true"
            />
          </span>
        </button>
        <button
          type="button"
          className={`${toolbarBtn} !min-w-4 !rounded-l-none !pl-0.5 !pr-1 ${formatDisabled ? '' : 'group-hover:bg-[var(--bg-color-component-hover)]'} ${highlightOpen ? toolbarBtnOn : ''}`}
          disabled={formatDisabled}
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
                value={highlightColor}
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
        disabled={formatDisabled}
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
        disabled={formatDisabled}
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
        disabled={formatDisabled}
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
        disabled={!canCreateLink || formatDisabled}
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
          disabled={formatDisabled}
          title={item.label}
          aria-label={item.label}
          aria-pressed={isAlignActive(item.value)}
          onClick={() => setAlign(item.value)}
        >
          <DocToolbarIcon name={item.icon} />
        </button>
      ))}

      <span className={dividerClass} />

      {/* AI 改写建议：只有待确认建议时才出现，角标即待处理条数 */}
      {aiSuggestionCount ? (
        <button
          type="button"
          className={toolbarBtn}
          title={t('commonDocEditor.aiSuggestionTitle')}
          aria-label={t('commonDocEditor.aiSuggestionTitle')}
          data-role="toolbar-ai-suggestions"
          onClick={onOpenAiSuggestions}
        >
          <span className="text-xs font-semibold">AI</span>
          <span className="ml-0.5 rounded-full bg-[var(--brand-color-6)] px-1 text-[0.625rem] leading-4 text-[var(--text-color-anti)]">
            {aiSuggestionCount}
          </span>
        </button>
      ) : null}

      {/* 评论：常驻入口，不选中文字也能打开侧栏；角标是未解决条数 */}
      {comments?.enabled ? (
        <button
          type="button"
          className={`${toolbarBtn}${comments.open ? ` ${toolbarBtnOn}` : ''}`}
          title={t('commonDocEditor.commentTitle')}
          aria-label={t('commonDocEditor.commentTitle')}
          aria-pressed={comments.open}
          data-role="toolbar-comments"
          onClick={onToggleComments}
        >
          <DocToolbarIcon name="comment" />
          {comments.count ? (
            <span className="ml-0.5 rounded-full bg-[var(--brand-color-6)] px-1 text-[0.625rem] leading-4 text-[var(--text-color-anti)]">
              {comments.count}
            </span>
          ) : null}
        </button>
      ) : null}

      {/* 查找替换：占工具栏最右侧，弹层锚在这个按钮下方 */}
      <button
        ref={findButtonRef}
        type="button"
        className={toolbarBtn}
        title={t('commonDocEditor.findReplaceTitle')}
        aria-label={t('commonDocEditor.findReplaceTitle')}
        data-role="toolbar-find"
        onClick={() => onOpenFind(findButtonRef.current)}
      >
        <CwIcon name="common--action--search-line" prefix="icon" size={1} />
      </button>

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
