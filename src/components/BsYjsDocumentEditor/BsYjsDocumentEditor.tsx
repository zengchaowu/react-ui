import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { EditorContent } from '@zengchaowu/ui-shared-rich-text-react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import { isEditableTarget } from '@zengchaowu/shared/vue-hooks/dom/useModKeyShortcut'
import { CwIcon } from '../CwIcon'
import { showMessage } from '../../utils/appMessage'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { useDocumentSlash } from './useDocumentSlash'
import { chainOf } from './commands'
import type { BsYjsDocumentEditorProps } from './types'

const toolbarBtn =
  'inline-flex h-7 min-w-7 items-center justify-center rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-secondary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[var(--text-color-secondary)]'
const toolbarBtnOn = 'bg-[var(--button-brand-tint-hover-bg)] text-[var(--brand-color-6)]'
const tiptapClass = [
  '[&_.ProseMirror]:min-h-[18rem] [&_.ProseMirror]:text-[length:var(--font-size-body-md)] [&_.ProseMirror]:leading-[1.75] [&_.ProseMirror]:text-[var(--text-color-primary)] [&_.ProseMirror]:outline-none',
  '[&_.ProseMirror>*+*]:mt-[0.25em]',
  '[&_.ProseMirror_p.is-editor-empty:first-child]:before:pointer-events-none [&_.ProseMirror_p.is-editor-empty:first-child]:before:float-left [&_.ProseMirror_p.is-editor-empty:first-child]:before:h-0 [&_.ProseMirror_p.is-editor-empty:first-child]:before:text-[var(--text-color-placeholder)] [&_.ProseMirror_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]',
  '[&_.ProseMirror_h1]:mb-[0.35em] [&_.ProseMirror_h1]:mt-[1.1em] [&_.ProseMirror_h1]:text-2xl [&_.ProseMirror_h1]:font-[650] [&_.ProseMirror_h1]:leading-[1.4]',
  '[&_.ProseMirror_h2]:mb-[0.3em] [&_.ProseMirror_h2]:mt-[1em] [&_.ProseMirror_h2]:text-xl [&_.ProseMirror_h2]:font-[650] [&_.ProseMirror_h2]:leading-[1.4]',
  '[&_.ProseMirror_h3]:mb-[0.25em] [&_.ProseMirror_h3]:mt-[0.9em] [&_.ProseMirror_h3]:text-[1.0625rem] [&_.ProseMirror_h3]:font-[650] [&_.ProseMirror_h3]:leading-[1.45]',
  '[&_.ProseMirror_ul]:my-[0.35em] [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-6',
  '[&_.ProseMirror_ol]:my-[0.35em] [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-6',
  '[&_.ProseMirror_ul[data-type=taskList]]:list-none [&_.ProseMirror_ul[data-type=taskList]]:pl-[0.15rem]',
  '[&_.ProseMirror_ul[data-type=taskList]_li]:flex [&_.ProseMirror_ul[data-type=taskList]_li]:items-start [&_.ProseMirror_ul[data-type=taskList]_li]:gap-2',
  '[&_.ProseMirror_ul[data-type=taskList]_li>label]:mt-[0.35rem]',
  '[&_.ProseMirror_ul[data-type=taskList]_li>div]:flex-1',
  '[&_.ProseMirror_li]:my-[0.12em]',
  '[&_.ProseMirror_blockquote]:my-[0.65em] [&_.ProseMirror_blockquote]:border-l-[3px] [&_.ProseMirror_blockquote]:border-[var(--border-color)] [&_.ProseMirror_blockquote]:py-[0.15rem] [&_.ProseMirror_blockquote]:pl-[0.85rem] [&_.ProseMirror_blockquote]:text-[var(--text-color-secondary)]',
  '[&_.ProseMirror_code]:rounded [&_.ProseMirror_code]:bg-[var(--bg-color-secondarycontainer)] [&_.ProseMirror_code]:px-[0.35em] [&_.ProseMirror_code]:py-[0.1em] [&_.ProseMirror_code]:font-mono [&_.ProseMirror_code]:text-[0.92em]',
  '[&_.ProseMirror_pre]:my-[0.65em] [&_.ProseMirror_pre]:overflow-x-auto [&_.ProseMirror_pre]:rounded-lg [&_.ProseMirror_pre]:border [&_.ProseMirror_pre]:border-[var(--border-color)] [&_.ProseMirror_pre]:bg-[var(--bg-color-secondarycontainer)] [&_.ProseMirror_pre]:px-4 [&_.ProseMirror_pre]:py-[0.85rem]',
  '[&_.ProseMirror_pre_code]:bg-transparent [&_.ProseMirror_pre_code]:p-0',
  '[&_.ProseMirror_hr]:my-[1.1em] [&_.ProseMirror_hr]:border-0 [&_.ProseMirror_hr]:border-t [&_.ProseMirror_hr]:border-[var(--border-color)]',
  '[&_.ProseMirror_a]:text-[var(--brand-color-6)] [&_.ProseMirror_a]:underline [&_.ProseMirror_a]:underline-offset-[0.15em]',
  // 远端光标（竖线 + 头像）的尺寸与定位写在 collaborationCursor.ts 里，走行内样式：
  // Tailwind 任意变体会把类名里的 `__` 当空格转义坏，规则整条失效，头像就会挤进正文。
].join(' ')

/** 协同文档编辑器：飞书风工具栏 + 标题 + 正文 + 「/」命令菜单 */
export default function BsYjsDocumentEditor({
  state,
  actions,
}: BsYjsDocumentEditorProps) {
  const t = useCommonDocEditorText()

  const editor = state.editor
  const readonly = state.readonly === true

  const {
    slashOpen,
    slashIndex,
    slashPos,
    slashItems,
    syncSlashMenu,
    applySlashItem,
    onSlashKeydown,
  } = useDocumentSlash({ editor, readonly })

  /** 编辑器 transaction 计数：选区 / 内容变化后让工具栏与撤销可用性重算 */
  const [selectionTick, setSelectionTick] = useState(0)
  const [titleDraft, setTitleDraft] = useState(state.title || '')
  /** 防抖提交读最新输入值（对应 Vue 里 titleDraft ref 的同步可读） */
  const titleDraftRef = useRef(titleDraft)
  titleDraftRef.current = titleDraft
  const titleSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 对应 Vue watch(() => state.title)：外部改了标题就同步到输入框
  useEffect(() => {
    setTitleDraft((prev) => (state.title !== prev ? state.title || '' : prev))
  }, [state.title])

  // 对应 Vue watch(() => state.editor, { immediate: true })
  useEffect(() => {
    if (!editor) return
    const handler = () => {
      setSelectionTick((value) => value + 1)
      syncSlashMenu(editor)
    }
    editor.on('transaction', handler)
    return () => {
      editor.off('transaction', handler)
    }
  }, [editor, syncSlashMenu])

  const blockType = useMemo(() => {
    void selectionTick
    if (!editor) return 'paragraph'
    if (editor.isActive('heading', { level: 1 })) return 'h1'
    if (editor.isActive('heading', { level: 2 })) return 'h2'
    if (editor.isActive('heading', { level: 3 })) return 'h3'
    return 'paragraph'
  }, [editor, selectionTick])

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

  const canUndo = useMemo(() => {
    void selectionTick
    return editor?.can().undo() ?? false
  }, [editor, selectionTick])

  const canRedo = useMemo(() => {
    void selectionTick
    return editor?.can().redo() ?? false
  }, [editor, selectionTick])

  function onBlockTypeChange(event: ChangeEvent<HTMLSelectElement>) {
    const value = event.target.value
    run((target) => {
      if (value === 'h1') target.chain().focus().toggleHeading({ level: 1 }).run()
      else if (value === 'h2') target.chain().focus().toggleHeading({ level: 2 }).run()
      else if (value === 'h3') target.chain().focus().toggleHeading({ level: 3 }).run()
      else target.chain().focus().setParagraph().run()
    })
  }

  function setLink() {
    run((target) => {
      const prev = target.getAttributes('link').href as string | undefined
      const url = window.prompt(t('commonDocEditor.linkPrompt'), prev || 'https://')
      if (url === null) return
      if (!url.trim()) {
        chainOf(target).extendMarkRange('link').unsetLink().run()
        return
      }
      chainOf(target).extendMarkRange('link').setLink({ href: url.trim() }).run()
    })
  }

  /** 标题防抖提交，避免每敲一个字都打接口 */
  function pushTitle(immediate = false) {
    if (readonly) return
    if (titleSaveTimerRef.current) clearTimeout(titleSaveTimerRef.current)
    const commit = () => {
      titleSaveTimerRef.current = null
      const next = titleDraftRef.current.trim() || t('commonDocEditor.untitled')
      actions?.updateTitle?.(next)
    }
    if (immediate) commit()
    else titleSaveTimerRef.current = setTimeout(commit, 400)
  }

  function onTitleBlur() {
    if (readonly) return
    const next = titleDraftRef.current.trim() || t('commonDocEditor.untitled')
    titleDraftRef.current = next
    setTitleDraft(next)
    pushTitle(true)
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
      // 正文实时同步，只有标题是防抖提交：这里立即落一次，避免 Ctrl+S 后标题还没保存
      if (titleSaveTimerRef.current) {
        clearTimeout(titleSaveTimerRef.current)
        titleSaveTimerRef.current = null
      }
      pushTitle(true)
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

  useEffect(
    () => () => {
      if (titleSaveTimerRef.current) clearTimeout(titleSaveTimerRef.current)
    },
    [],
  )

  function openInsertMenu() {
    run((target) => {
      chainOf(target).insertContent('/').run()
    })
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
          className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 py-1.5"
          role="toolbar"
        >
          <button
            type="button"
            className={toolbarBtn}
            disabled={!canUndo}
            title={t('commonDocEditor.undo')}
            aria-label={t('commonDocEditor.undo')}
            onClick={() => run((target) => target.chain().focus().undo().run())}
          >
            <CwIcon name="common--action--revert-line" prefix="icon" size={1.125} />
          </button>
          <button
            type="button"
            className={toolbarBtn}
            disabled={!canRedo}
            title={t('commonDocEditor.redo')}
            aria-label={t('commonDocEditor.redo')}
            onClick={() => run((target) => target.chain().focus().redo().run())}
          >
            <CwIcon
              name="common--action--revert-line"
              prefix="icon"
              size={1.125}
              style={{ transform: 'scaleX(-1)' }}
            />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={toolbarBtn}
            title={t('commonDocEditor.insert')}
            onClick={openInsertMenu}
          >
            <CwIcon name="common--status--plus-line" prefix="icon" size={1.125} />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <select
            className="h-7 cursor-pointer rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] text-[var(--text-color-secondary)] outline-none hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
            value={blockType}
            title={t('commonDocEditor.textStyle')}
            onChange={onBlockTypeChange}
          >
            <option value="paragraph">{t('commonDocEditor.paragraph')}</option>
            <option value="h1">{t('commonDocEditor.heading1')}</option>
            <option value="h2">{t('commonDocEditor.heading2')}</option>
            <option value="h3">{t('commonDocEditor.heading3')}</option>
          </select>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, 'font-semibold', isActive('bold') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.bold')}
            onClick={() => run((target) => target.chain().focus().toggleBold().run())}
          >
            B
          </button>
          <button
            type="button"
            className={[toolbarBtn, 'italic', isActive('italic') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.italic')}
            onClick={() => run((target) => target.chain().focus().toggleItalic().run())}
          >
            I
          </button>
          <button
            type="button"
            className={[toolbarBtn, 'underline', isActive('underline') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.underline')}
            onClick={() => run((target) => chainOf(target).toggleUnderline().run())}
          >
            U
          </button>
          <button
            type="button"
            className={[toolbarBtn, 'line-through', isActive('strike') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.strike')}
            onClick={() => run((target) => target.chain().focus().toggleStrike().run())}
          >
            S
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive('bulletList') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.bulletList')}
            onClick={() => run((target) => target.chain().focus().toggleBulletList().run())}
          >
            •
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('orderedList') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.orderedList')}
            onClick={() => run((target) => target.chain().focus().toggleOrderedList().run())}
          >
            1.
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('taskList') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.taskList')}
            onClick={() => run((target) => chainOf(target).toggleTaskList().run())}
          >
            <CwIcon name="common--status--checkbox-line" prefix="icon" size={1.125} />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('link') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.link')}
            onClick={setLink}
          >
            <CwIcon name="common--action--link-line" prefix="icon" size={1.125} />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive({ textAlign: 'left' }) && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.alignLeft')}
            onClick={() => run((target) => chainOf(target).setTextAlign('left').run())}
          >
            <CwIcon name="draw--align--left-line" prefix="icon" size={1.125} />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive({ textAlign: 'center' }) && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.alignCenter')}
            onClick={() => run((target) => chainOf(target).setTextAlign('center').run())}
          >
            <CwIcon
              name="draw--align--center-horizontal-line"
              prefix="icon"
              size={1.125}
            />
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive({ textAlign: 'right' }) && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.alignRight')}
            onClick={() => run((target) => chainOf(target).setTextAlign('right').run())}
          >
            <CwIcon name="draw--align--right-line" prefix="icon" size={1.125} />
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]" />

          <button
            type="button"
            className={[toolbarBtn, isActive('blockquote') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.blockquote')}
            onClick={() => run((target) => target.chain().focus().toggleBlockquote().run())}
          >
            “
          </button>
          <button
            type="button"
            className={[toolbarBtn, isActive('codeBlock') && toolbarBtnOn]
              .filter(Boolean)
              .join(' ')}
            title={t('commonDocEditor.codeBlock')}
            onClick={() => run((target) => target.chain().focus().toggleCodeBlock().run())}
          >
            <CwIcon name="common--nav--code-line" prefix="icon" size={1.125} />
          </button>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto w-full max-w-[52rem] px-6 pb-16 pt-10 sm:px-12">
          <textarea
            className="m-0 w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[2rem] font-bold leading-[1.35] tracking-tight text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-placeholder)]"
            rows={1}
            value={titleDraft}
            readOnly={readonly}
            placeholder={t('commonDocEditor.titlePlaceholder')}
            onChange={(event) => {
              const value = event.target.value
              titleDraftRef.current = value
              setTitleDraft(value)
              pushTitle()
            }}
            onBlur={onTitleBlur}
          />

          {state.ownerName || state.createdAtLabel ? (
            <div className="mt-3 mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[length:var(--font-size-body)] text-[var(--text-color-secondary)]">
              {state.ownerName ? (
                <span className="inline-flex items-center gap-1">{state.ownerName}</span>
              ) : null}
              {state.createdAtLabel ? (
                <span className="inline-flex items-center gap-1">{state.createdAtLabel}</span>
              ) : null}
            </div>
          ) : null}

          {editor ? <EditorContent editor={editor} className={tiptapClass} /> : null}
        </div>
      </div>

      {slashOpen && slashItems.length ? (
        <div
          className="fixed z-[var(--z-index-dropdown)] max-h-[18rem] w-64 overflow-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1.5 shadow-[var(--shadow-2)]"
          style={{ left: `${slashPos.left}px`, top: `${slashPos.top}px` }}
        >
          {slashItems.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={[
                'flex w-full cursor-pointer flex-col gap-0.5 rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]',
                idx === slashIndex
                  ? 'bg-[var(--bg-color-component-hover)]'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onMouseDown={(event) => {
                event.preventDefault()
                applySlashItem(item)
              }}
            >
              <span className="text-[length:var(--font-size-body)] font-medium">
                {item.label}
              </span>
              <span className="origin-left scale-[0.92] text-[length:var(--font-size-body)] text-[var(--text-color-secondary)]">
                {item.description}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}