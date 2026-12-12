import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent } from '@zengchaowu/ui-shared-rich-text-react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import type { Transaction } from '@zengchaowu/ui-shared-rich-text/pm-state'
import { isDocumentLinkActive } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/link'
import { isEditableTarget } from '@zengchaowu/shared/vue-hooks/dom/useModKeyShortcut'
import { countDocumentChars } from '@zengchaowu/shared/functions/editor/countDocumentChars'
import { DocToolbarIcon } from './DocToolbarIcon'
import { CwIcon } from '../CwIcon/CwIcon'
import { CwDiv } from '../CwDiv'
import { showMessage } from '../../utils/appMessage'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useDocumentSlash } from './useDocumentSlash'
import { useDocumentInsert } from './useDocumentInsert'
import { useDocumentLink } from './useDocumentLink'
import { useDocumentAiFlash } from './useDocumentAiFlash'
import { BsDocumentHeader } from './BsDocumentHeader'
import BsDocumentSlashPanel from './BsDocumentSlashPanel'
import BsDocumentInsertPanel from './BsDocumentInsertPanel'
import BsDocumentLinkPopup from './BsDocumentLinkPopup'
import BsDocumentLinkBubble from './BsDocumentLinkBubble'
import { BsDocColorPalette } from './BsDocColorPalette'
import { DOC_HIGHLIGHT_COLORS, DOC_TEXT_COLORS } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/docColorPalettes'
import { WORK_TIPTAP_CONTENT_CLASS } from '@zengchaowu/ui-shared/constants/workTiptapContentClass'
import { chainOf } from './commands'
import {
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import type { DocToolbarIconName } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/docToolbarIcons'
import type { BsYjsDocumentEditorProps } from './types'

const toolbarBtn =
  'inline-flex h-7 min-w-7 items-center justify-center rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--text-color-primary)]'
const toolbarBtnOn = '!bg-[var(--button-brand-tint-active-bg)] !text-[var(--brand-color-6)] hover:!bg-[var(--button-brand-tint-active-bg)] hover:!text-[var(--brand-color-6)]'
/** 协同文档编辑器：飞书风工具栏 + 正文 + 「/」命令菜单 */
export default function BsYjsDocumentEditor({ state }: BsYjsDocumentEditorProps) {
  const t = useCommonDocEditorText()

  const editor = state.editor
  const readonly = state.readonly === true

  const {
    slashOpen,
    slashIndex,
    slashReference,
    slashItems,
    syncSlashMenu,
    applySlashItem,
    setSlashOpen,
    setSlashIndex,
    onSlashKeydown,
  } = useDocumentSlash({ editor, readonly })

  const insertButtonRef = useRef<HTMLButtonElement | null>(null)
  const linkButtonRef = useRef<HTMLButtonElement | null>(null)
  const {
    linkOpen,
    linkReference,
    linkTitle,
    linkUrl,
    linkStyle,
    linkEditing,
    bubbleOpen,
    bubbleReference,
    setLinkOpen,
    setLinkTitle,
    setLinkUrl,
    setLinkStyle,
    setBubbleOpen,
    syncLinkUi,
    onLinkMouseOver,
    onLinkMouseOut,
    setLinkBubbleHovered,
    openLinkEditor,
    saveLink,
    removeLink,
    openBubbleLink,
    copyBubbleLink,
  } = useDocumentLink({ editor, readonly })
  const {
    insertOpen,
    insertReference,
    insertItems,
    setInsertOpen,
    openInsertPanel,
    applyInsertItem,
    applyTableSize,
  } = useDocumentInsert({
    editor,
    readonly,
    handlers: state.insert,
    onLink: () => openLinkEditor(linkButtonRef.current),
  })

  /** AI 改完正文后闪一下改动处，token 相同表示同一次改动，不重复播放 */
  useDocumentAiFlash(editor, state.aiFlash, !readonly)

  /** 编辑器 transaction 计数：选区 / 内容变化后让工具栏与撤销可用性重算 */
  const [selectionTick, setSelectionTick] = useState(0)
  const [highlightOpen, setHighlightOpen] = useState(false)
  const [fontColorOpen, setFontColorOpen] = useState(false)
  const [blockTypeOpen, setBlockTypeOpen] = useState(false)
  /** 记住最近一次选中的颜色，拆分按钮左侧直接复用（默认项表示清除） */
  const [lastHighlightColor, setLastHighlightColor] = useState<string | null>(null)
  const [lastFontColor, setLastFontColor] = useState<string | null>(null)
  const editorRef = useRef(editor)
  editorRef.current = editor
  const readonlyRef = useRef(readonly)
  readonlyRef.current = readonly

  /** 正文字数：由编辑器统计（宿主无需跟着 transaction 算），空白不计 */
  const wordCount = useMemo(() => {
    void selectionTick
    if (!editor) return undefined
    return countDocumentChars(editor.state.doc.textContent)
  }, [editor, selectionTick])

  /** 标题区：宿主只提供数据与保存动作，字数由编辑器补上；封面截图模式只留标题 */
  const headerState = useMemo(() => {
    const header = state.header
    if (!header) return null
    return {
      ...header,
      readonly: header.readonly === true || readonly,
      wordCount,
      hideMeta: header.hideMeta === true || state.captureMode === true,
    }
  }, [state.header, state.captureMode, readonly, wordCount])

  // 对应 Vue watch(() => state.editor, { immediate: true })
  useEffect(() => {
    if (!editor) return
    const handler = ({ transaction }: { transaction: Transaction }) => {
      setSelectionTick((value) => value + 1)
      syncSlashMenu(editor, transaction)
      syncLinkUi()
    }
    editor.on('transaction', handler)
    return () => {
      editor.off('transaction', handler)
    }
  }, [editor, syncSlashMenu, syncLinkUi])

  const blockType = useMemo(() => {
    void selectionTick
    if (!editor) return 'paragraph'
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      if (editor.isActive('heading', { level })) return `h${level}`
    }
    return 'paragraph'
  }, [editor, selectionTick])
  const blockTypes = useMemo<Array<{ value: string; icon: DocToolbarIconName; label: string }>>(
    () => [
      { value: 'paragraph', icon: 'block-paragraph', label: t('commonDocEditor.paragraph') },
      { value: 'h1', icon: 'block-h1', label: t('commonDocEditor.heading1') },
      { value: 'h2', icon: 'block-h2', label: t('commonDocEditor.heading2') },
      { value: 'h3', icon: 'block-h3', label: t('commonDocEditor.heading3') },
      { value: 'h4', icon: 'block-h4', label: t('commonDocEditor.heading4') },
      { value: 'h5', icon: 'block-h5', label: t('commonDocEditor.heading5') },
      { value: 'h6', icon: 'block-h6', label: t('commonDocEditor.heading6') },
    ],
    [t],
  )
  const blockTypeLabel = useMemo(
    () => blockTypes.find((item) => item.value === blockType)?.label ?? '',
    [blockTypes, blockType],
  )

  function isActive(
    nameOrAttrs: string | Record<string, unknown>,
    attrs?: Record<string, unknown>,
  ) {
    void selectionTick
    if (!editor) return false
    if (typeof nameOrAttrs === 'object') return editor.isActive(nameOrAttrs)
    return editor.isActive(nameOrAttrs, attrs)
  }

  function run(fn: (target: Editor) => void) {
    if (readonly || !editor) return
    fn(editor)
  }

  /** 光标位于链接首尾时按链接外部处理，避免继续输入仍继承链接 */
  const linkActive = useMemo(() => {
    void selectionTick
    return editor ? isDocumentLinkActive(editor) : false
  }, [editor, selectionTick])

  /** 创建链接必须有选中文本；光标落在已有链接内时仍可打开编辑弹窗 */
  const canCreateLink = useMemo(() => {
    void selectionTick
    if (!editor) return false
    return !editor.state.selection.empty || linkActive
  }, [editor, selectionTick, linkActive])

  /** 高亮扩展由宿主注册，这里只声明命令形态，避免组件库硬依赖 extension-highlight */
  type DocHighlightCommands = {
    setHighlight: (attributes: { color: string }) => { run: () => boolean }
    unsetHighlight: () => { run: () => boolean }
  }

  /** 文字颜色扩展同样由宿主注册（Tiptap Color 写在 textStyle mark 上） */
  type DocColorCommands = {
    setColor: (color: string) => { run: () => boolean }
    unsetColor: () => { run: () => boolean }
  }

  function applyHighlight(color: string | null) {
    setHighlightOpen(false)
    setLastHighlightColor(color)
    run((target) =>
      color
        ? (target.chain().focus() as unknown as DocHighlightCommands).setHighlight({ color }).run()
        : (target.chain().focus() as unknown as DocHighlightCommands).unsetHighlight().run(),
    )
  }

  function applyFontColor(color: string | null) {
    setFontColorOpen(false)
    setLastFontColor(color)
    run((target) =>
      color
        ? (target.chain().focus() as unknown as DocColorCommands).setColor(color).run()
        : (target.chain().focus() as unknown as DocColorCommands).unsetColor().run(),
    )
  }

  const currentHighlight = useMemo(() => {
    void selectionTick
    return (editor?.getAttributes('highlight').color as string | undefined) ?? null
  }, [editor, selectionTick])

  const currentFontColor = useMemo(() => {
    void selectionTick
    return (editor?.getAttributes('textStyle').color as string | undefined) ?? null
  }, [editor, selectionTick])

  function onSelectHighlight(color: string | null) {
    applyHighlight(color)
  }

  function onSelectFontColor(color: string | null) {
    applyFontColor(color)
  }

  const canUndo = useMemo(() => {
    void selectionTick
    return editor?.can().undo() ?? false
  }, [editor, selectionTick])

  const canRedo = useMemo(() => {
    void selectionTick
    return editor?.can().redo() ?? false
  }, [editor, selectionTick])

  function onBlockTypeChange(value: string) {
    setBlockTypeOpen(false)
    if (value === 'paragraph') {
      run((target) => target.chain().focus().setParagraph().run())
      return
    }
    const level = Number(value.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6
    if (!Number.isInteger(level) || level < 1 || level > 6) return
    run((target) => target.chain().focus().toggleHeading({ level }).run())
  }

  function setLink() {
    if (linkActive) {
      removeLink()
      return
    }
    openLinkEditor(linkButtonRef.current)
  }

  /**
   * 页面级快捷键兜底。
   * 编辑器聚焦时撤销/重做由 Tiptap Collaboration 扩展处理；
   * 焦点在正文之外（点过工具栏、页面空白处等）时由此处转发给编辑器，避免快捷键失效。
   * Ctrl/Cmd+S 对协同文档没有真实保存动作，拦截浏览器「保存网页」并给出同步状态提示。
   */
  function onWindowKeydown(ev: KeyboardEvent) {
    if (!(ev.metaKey || ev.ctrlKey) || ev.altKey) return
    const key = ev.key.toLowerCase()

    if (key === 's') {
      ev.preventDefault()
      if (readonly) return
      const syncState = state.syncState
      if (state.collabError || syncState === 'offline') {
        showMessage(t('commonDocEditor.saveOffline'), 'error')
      } else if (syncState === 'connecting' || syncState === undefined) {
        showMessage(t('commonDocEditor.savePending'), 'warning')
      } else {
        showMessage(t('commonDocEditor.saveSynced'), 'success')
      }
      return
    }

    if (isEditableTarget(ev.target)) return
    if (key === 'z' && ev.shiftKey) {
      ev.preventDefault()
      run((target) => target.chain().focus().redo().run())
    } else if (key === 'z') {
      ev.preventDefault()
      run((target) => target.chain().focus().undo().run())
    } else if (key === 'y') {
      ev.preventDefault()
      run((target) => target.chain().focus().redo().run())
    }
  }

  /** 键盘监听回调读最新实现，避免重新绑定 */
  const windowKeydownRef = useRef(onWindowKeydown)
  windowKeydownRef.current = onWindowKeydown

  useEffect(() => {
    const listener = (ev: KeyboardEvent) => windowKeydownRef.current(ev)
    window.addEventListener('keydown', listener, true)
    return () => {
      window.removeEventListener('keydown', listener, true)
    }
  }, [])

  const slashKeydownRef = useRef(onSlashKeydown)
  slashKeydownRef.current = onSlashKeydown

  // 对应 Vue watch(() => state.editor, { immediate: true }) 里的正文 keydown 绑定
  useEffect(() => {
    if (!editor) return
    const dom = editor.view.dom
    const listener = (ev: Event) => slashKeydownRef.current(ev as KeyboardEvent)
    dom.addEventListener('keydown', listener, true)
    return () => {
      dom.removeEventListener('keydown', listener, true)
    }
  }, [editor])

  useEffect(() => {
    const dom = editor?.view.dom
    if (!dom) return
    if (slashOpen && slashItems.length) {
      dom.setAttribute('aria-controls', 'cw-doc-slash-listbox')
      const active = slashItems[slashIndex]
      if (active) dom.setAttribute('aria-activedescendant', `cw-doc-slash-${active.id}`)
      else dom.removeAttribute('aria-activedescendant')
    } else {
      dom.removeAttribute('aria-controls')
      dom.removeAttribute('aria-activedescendant')
    }
    return () => {
      dom.removeAttribute('aria-controls')
      dom.removeAttribute('aria-activedescendant')
    }
  }, [editor, slashOpen, slashIndex, slashItems])

  function openInsertMenu() {
    openInsertPanel(insertButtonRef.current)
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-color-container)]">
      {state.collabError ? (
        <p className="mx-3 mt-2 shrink-0 rounded border border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-2 py-1.5 text-xs text-[var(--text-color-primary)]">
          {state.collabError}
        </p>
      ) : null}

      {/* 飞书风工具栏（无 AI） */}
      {editor && !readonly ? (
        <div
          className="flex shrink-0 flex-wrap items-center justify-center gap-0.5 border-b border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 py-1.5"
          role="toolbar"
        >
          <button
            ref={insertButtonRef}
            type="button"
            className={toolbarBtn}
            title={t('commonDocEditor.insert')}
            aria-label={t('commonDocEditor.insert')}
            aria-expanded={insertOpen}
            onClick={openInsertMenu}
          >
            <DocToolbarIcon name="insert" />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={toolbarBtn}
            disabled={!canUndo}
            title={t('commonDocEditor.undo')}
            aria-label={t('commonDocEditor.undo')}
            onClick={() => run((target) => target.chain().focus().undo().run())}
          >
            <DocToolbarIcon name="undo" />
          </button>
          <button
            type="button"
            className={toolbarBtn}
            disabled={!canRedo}
            title={t('commonDocEditor.redo')}
            aria-label={t('commonDocEditor.redo')}
            onClick={() => run((target) => target.chain().focus().redo().run())}
          >
            <DocToolbarIcon name="redo" />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <div className="relative">
            <button
              type="button"
              className={`inline-flex h-7 items-center gap-1 rounded border-0 px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] ${
                blockTypeOpen ? 'bg-[var(--bg-color-component-hover)]' : 'bg-transparent'
              }`}
              title={t('commonDocEditor.textStyle')}
              aria-label={t('commonDocEditor.textStyle')}
              aria-expanded={blockTypeOpen}
              onClick={() => setBlockTypeOpen((open) => !open)}
            >
              <span className="whitespace-nowrap">{blockTypeLabel}</span>
              <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
            </button>
            {blockTypeOpen && (
              <>
                <div
                  className="fixed inset-0 z-[var(--z-index-sticky)]"
                  onClick={() => setBlockTypeOpen(false)}
                />
                <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
                  <div className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} flex w-40 flex-col gap-1 p-1`}>
                    {blockTypes.map((item) => {
                      const selected = item.value === blockType
                      return (
                        <button
                          key={item.value}
                          type="button"
                          className={[
                            CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                            selected
                              ? `${CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS} text-[var(--brand-color-6)]`
                              : CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
                          ].join(' ')}
                          onClick={() => onBlockTypeChange(item.value)}
                        >
                          <DocToolbarIcon name={item.icon} />
                          <span className="flex-1 whitespace-nowrap text-left">{item.label}</span>
                          {selected && <DocToolbarIcon name="check" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive('bold') && toolbarBtnOn].filter(Boolean).join(' ')}
            title={t('commonDocEditor.bold')}
            aria-label={t('commonDocEditor.bold')}
            aria-pressed={isActive('bold')}
            onClick={() => run((target) => target.chain().focus().toggleBold().run())}
          >
            <DocToolbarIcon name="bold" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('italic') && toolbarBtnOn].filter(Boolean).join(' ')}
            title={t('commonDocEditor.italic')}
            aria-label={t('commonDocEditor.italic')}
            aria-pressed={isActive('italic')}
            onClick={() => run((target) => target.chain().focus().toggleItalic().run())}
          >
            <DocToolbarIcon name="italic" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('underline') && toolbarBtnOn].filter(Boolean).join(' ')}
            title={t('commonDocEditor.underline')}
            aria-label={t('commonDocEditor.underline')}
            aria-pressed={isActive('underline')}
            onClick={() => run((target) => chainOf(target).toggleUnderline().run())}
          >
            <DocToolbarIcon name="underline" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('strike') && toolbarBtnOn].filter(Boolean).join(' ')}
            title={t('commonDocEditor.strike')}
            aria-label={t('commonDocEditor.strike')}
            aria-pressed={isActive('strike')}
            onClick={() => run((target) => target.chain().focus().toggleStrike().run())}
          >
            <DocToolbarIcon name="strike" />
          </button>

          <div className="relative flex items-center">
            <button
              type="button"
              className={[toolbarBtn, '!rounded-r-none !pr-1', currentFontColor && toolbarBtnOn]
                .filter(Boolean)
                .join(' ')}
              title={t('commonDocEditor.fontColor')}
              aria-label={t('commonDocEditor.fontColor')}
              onClick={() => applyFontColor(lastFontColor)}
            >
              <span className="relative flex h-4 w-4 items-center justify-center">
                <DocToolbarIcon name="font-color" size="0.875rem" />
                <span
                  className="absolute bottom-0 left-1/2 h-0.5 w-[0.875rem] -translate-x-1/2 rounded-full"
                  style={{
                    backgroundColor:
                      currentFontColor || lastFontColor || 'var(--text-color-primary)',
                  }}
                  aria-hidden="true"
                />
              </span>
            </button>
            <button
              type="button"
              className={[
                toolbarBtn,
                '!min-w-4 !rounded-l-none !pl-0.5 !pr-1',
                fontColorOpen && toolbarBtnOn,
              ]
                .filter(Boolean)
                .join(' ')}
              title={t('commonDocEditor.fontColor')}
              aria-label={t('commonDocEditor.fontColor')}
              aria-expanded={fontColorOpen}
              onClick={() => setFontColorOpen((open) => !open)}
            >
              <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
            </button>
            {fontColorOpen && (
              <>
                <div
                  className="fixed inset-0 z-[var(--z-index-sticky)]"
                  onClick={() => setFontColorOpen(false)}
                />
                <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
                  <BsDocColorPalette
                    colors={DOC_TEXT_COLORS}
                    value={currentFontColor}
                    defaultLabel={t('commonDocEditor.defaultColor')}
                    defaultSwatch="var(--text-color-primary)"
                    onSelect={onSelectFontColor}
                  />
                </div>
              </>
            )}
          </div>

          <div className="relative flex items-center">
            <button
              type="button"
              className={[toolbarBtn, '!rounded-r-none !pr-1', currentHighlight && toolbarBtnOn]
                .filter(Boolean)
                .join(' ')}
              title={t('commonDocEditor.highlight')}
              aria-label={t('commonDocEditor.highlight')}
              onClick={() => applyHighlight(lastHighlightColor)}
            >
              <DocToolbarIcon name="highlight" />
            </button>
            <button
              type="button"
              className={[
                toolbarBtn,
                '!min-w-4 !rounded-l-none !pl-0.5 !pr-1',
                highlightOpen && toolbarBtnOn,
              ]
                .filter(Boolean)
                .join(' ')}
              title={t('commonDocEditor.highlight')}
              aria-label={t('commonDocEditor.highlight')}
              aria-expanded={highlightOpen}
              onClick={() => setHighlightOpen((open) => !open)}
            >
              <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
            </button>
            {highlightOpen && (
              <>
                <div
                  className="fixed inset-0 z-[var(--z-index-sticky)]"
                  onClick={() => setHighlightOpen(false)}
                />
                <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
                  <BsDocColorPalette
                    colors={DOC_HIGHLIGHT_COLORS}
                    value={currentHighlight}
                    defaultLabel={t('commonDocEditor.noColor')}
                    onSelect={onSelectHighlight}
                  />
                </div>
              </>
            )}
          </div>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive('bulletList') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.bulletList')}
            aria-label={t('commonDocEditor.bulletList')}
            aria-pressed={isActive('bulletList')}
            onClick={() => run((target) => target.chain().focus().toggleBulletList().run())}
          >
            <DocToolbarIcon name="bullet-list" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('orderedList') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.orderedList')}
            aria-label={t('commonDocEditor.orderedList')}
            aria-pressed={isActive('orderedList')}
            onClick={() => run((target) => target.chain().focus().toggleOrderedList().run())}
          >
            <DocToolbarIcon name="ordered-list" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('taskList') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.taskList')}
            aria-label={t('commonDocEditor.taskList')}
            aria-pressed={isActive('taskList')}
            onClick={() => run((target) => chainOf(target).toggleTaskList().run())}
          >
            <DocToolbarIcon name="task-list" />
          </button>
          <button
            ref={linkButtonRef}
            type="button"
            className={[toolbarBtn, linkActive && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t(linkActive ? 'commonDocEditor.linkUnlink' : 'commonDocEditor.link')}
            aria-label={t(linkActive ? 'commonDocEditor.linkUnlink' : 'commonDocEditor.link')}
            aria-pressed={linkActive}
            disabled={!canCreateLink}
            onClick={setLink}
          >
            <DocToolbarIcon name={linkActive ? 'unlink' : 'link'} />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive({ textAlign: 'left' }) && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.alignLeft')}
            aria-label={t('commonDocEditor.alignLeft')}
            aria-pressed={isActive({ textAlign: 'left' })}
            onClick={() => run((target) => chainOf(target).setTextAlign('left').run())}
          >
            <DocToolbarIcon name="align-left" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive({ textAlign: 'center' }) && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.alignCenter')}
            aria-label={t('commonDocEditor.alignCenter')}
            aria-pressed={isActive({ textAlign: 'center' })}
            onClick={() => run((target) => chainOf(target).setTextAlign('center').run())}
          >
            <DocToolbarIcon name="align-center" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive({ textAlign: 'right' }) && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.alignRight')}
            aria-label={t('commonDocEditor.alignRight')}
            aria-pressed={isActive({ textAlign: 'right' })}
            onClick={() => run((target) => chainOf(target).setTextAlign('right').run())}
          >
            <DocToolbarIcon name="align-right" />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive('blockquote') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.blockquote')}
            aria-label={t('commonDocEditor.blockquote')}
            aria-pressed={isActive('blockquote')}
            onClick={() => run((target) => target.chain().focus().toggleBlockquote().run())}
          >
            <DocToolbarIcon name="quote" />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('codeBlock') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.codeBlock')}
            aria-label={t('commonDocEditor.codeBlock')}
            aria-pressed={isActive('codeBlock')}
            onClick={() => run((target) => target.chain().focus().toggleCodeBlock().run())}
          >
            <DocToolbarIcon name="code" />
          </button>
        </div>
      ) : null}

      <CwDiv
        data-cw-thumb-capture
        className="min-h-0 flex-1"
        persistScrollbar
        hideScrollbar={state.captureMode}
        viewportClass={state.captureMode ? '!overflow-hidden' : ''}
        contentClass={state.captureMode ? 'max-w-none px-14 pb-4 pt-6' : 'mx-auto max-w-[52rem] px-6 pb-16 pt-10 sm:px-12'}
      >
        {headerState ? <BsDocumentHeader state={headerState} /> : null}
        {editor ? (
          <EditorContent
            editor={editor}
            className={WORK_TIPTAP_CONTENT_CLASS}
            onMouseOver={onLinkMouseOver}
            onMouseOut={onLinkMouseOut}
          />
        ) : null}
      </CwDiv>

      <BsDocumentSlashPanel
        modelValue={slashOpen}
        items={slashItems}
        activeIndex={slashIndex}
        virtualReference={slashReference}
        onChange={setSlashOpen}
        onSelect={applySlashItem}
        onHighlight={setSlashIndex}
      />

      <BsDocumentInsertPanel
        modelValue={insertOpen}
        items={insertItems}
        virtualReference={insertReference}
        onChange={setInsertOpen}
        onSelect={applyInsertItem}
        onTableSelect={applyTableSize}
      />

      <BsDocumentLinkPopup
        modelValue={linkOpen}
        reference={linkReference}
        editing={linkEditing}
        title={linkTitle}
        url={linkUrl}
        linkStyle={linkStyle}
        onChange={setLinkOpen}
        onTitleChange={setLinkTitle}
        onUrlChange={setLinkUrl}
        onLinkStyleChange={setLinkStyle}
        onSave={saveLink}
        onRemove={removeLink}
      />

      <BsDocumentLinkBubble
        modelValue={bubbleOpen}
        reference={bubbleReference}
        readonly={readonly}
        onChange={setBubbleOpen}
        onOpen={openBubbleLink}
        onEdit={() => openLinkEditor()}
        onCopy={copyBubbleLink}
        onRemove={removeLink}
        onHover={setLinkBubbleHovered}
      />
    </div>
  )
}