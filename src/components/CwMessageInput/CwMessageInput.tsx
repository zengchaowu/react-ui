import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type FormHTMLAttributes,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { containsEmoji } from '@zengchaowu/ui-shared/utils/emojioneEmoji'
import { clipboardImageFiles } from '@zengchaowu/ui-shared/components/CwMessageInput/functions/clipboardImageFiles'
import { docPointAtClientPosition } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomHitTest'
import { docPathKey } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { usePublicAssetBaseUrl } from '../../utils/publicAssetBaseUrl'
import { CwMessageInputMentionPanel } from '../CwMessageInputMentionPanel'
import { CwMessageInputMentionSheet } from '../CwMessageInputMentionSheet'
import BsDocumentNode from '../BsDocumentEditor/BsDocumentNode'
import { BsDocumentEditorContext } from '../BsDocumentEditor/context'
import { CwImComposerAtomContext } from './composer/context'
import { useImComposer } from './composer/useImComposer'
import { useComposerLayout } from './hooks/useComposerLayout'
import { useEmojiComposer } from './hooks/useEmojiComposer'
import { useImRichPaste } from './hooks/useImRichPaste'
import { useInlineImageClips } from './hooks/useInlineImageClips'
import { useMentions } from './hooks/useMentions'
import type {
  CwMessageInputEmits,
  CwMessageInputExpose,
  CwMessageInputProps,
} from './types'
import type { CwMessageInputFileRefInput } from '@zengchaowu/ui-shared/components/CwMessageInput/types'
import './composer/composer-field.css'

export interface CwMessageInputComponentProps extends CwMessageInputProps, CwMessageInputEmits, Omit<
  FormHTMLAttributes<HTMLFormElement>,
  'children' | 'className' | 'onSubmit' | 'onInput' | 'onChange'
> {
  className?: string
}

export const CwMessageInput = forwardRef<
  CwMessageInputExpose,
  CwMessageInputComponentProps
>(function CwMessageInput(
  {
    placeholder,
    maxLength = Number.MAX_SAFE_INTEGER,
    disabled = false,
    fixedTextareaRows,
    textareaMinRows,
    textareaMaxRows,
    textareaFieldPadYRem,
    allowComposerAttachmentPipeline = false,
    fileDropMode = 'inline',
    pendingAttachmentCount = 0,
    mentionItems,
    mentionAvatarFallbackSrc,
    droppedFilePathResolver,
    fieldLayout = 'default',
    clearOnSubmit = true,
    suspendSubmit = false,
    texts: textsProp,
    value = '',
    onDroppedFiles,
    onAttachmentPreviewContextMenu,
    onInlineImagePreview,
    mentionPanelVariant = 'popup',
    suppressVirtualKeyboard = false,
    onSend,
    onInput,
    onSubmit,
    onChange,
    onEditorFocus,
    onEditorBlur,
    onEditorPointerDown,
    className,
    ...rest
  },
  ref,
) {
  const publicAssetBaseUrl = usePublicAssetBaseUrl()
  /** 可滚动输入区（`overflow-y: auto` 在 field 上） */
  const fieldRef = useRef<HTMLDivElement | null>(null)

  const { styles, texts, placeholderResolved, fieldStyle } = useComposerLayout({
    fieldLayout,
    texts: textsProp,
    placeholder,
    fixedTextareaRows,
    textareaMinRows,
    textareaMaxRows,
    textareaFieldPadYRem,
  })

  /** 提及资料解析：宿主传入的候选池优先，缺失时只显示 label */
  function resolveMentionProfile(uid: string): { label: string; avatar?: string } {
    const id = uid.trim()
    const item = mentionItems?.find((entry) => entry.id === id)
    if (item) {
      return {
        label: item.label,
        ...(item.avatar?.trim() ? { avatar: item.avatar.trim() } : {}),
      }
    }
    return { label: id }
  }

  function isMentionInScope(uid: string): boolean {
    const id = uid.trim()
    if (!id) return false
    if (!Array.isArray(mentionItems)) return false
    return mentionItems.some((entry) => entry.id === id)
  }

  // ---- 文档内核 ----
  const {
    composer,
    state,
    rootRef,
    input,
    sync,
    handle,
    selecting,
    composingKeyRef,
    blockRenderKey,
    focus,
    blur,
    caretRect,
    getHtml,
    getPlainText,
    getFileRefs,
    insertFileRef,
    insertText,
    clear,
  } = useImComposer({
    modelValue: () => value,
    disabled: () => disabled,
    suppressVirtualKeyboard: () => suppressVirtualKeyboard,
    scrollRef: () => fieldRef.current,
    publicAssetBaseUrl,
    placeholder: placeholderResolved,
    removeAriaLabel: texts.fileRefDeleteTitle,
    resolveMentionProfile,
    isMentionInScope,
    onDocChange: () => notifyContentChanged(),
    onSelectionChange: () => onComposerSelectionChange(),
    onEnter: () => handleSend(),
    onFocus: () => onEditorFocus?.(),
    onBlur: () => onEditorBlur?.(),
    onImagePreview: (previewSrc) => openInlineImageClipPreview(previewSrc),
    onImageRemove: (previewSrc) => {
      if (!previewSrc.startsWith('blob:')) return
      try {
        URL.revokeObjectURL(previewSrc)
      } catch {
        /* ignore */
      }
    },
  })

  /** 顶层块路径缓存：未变更的块保持同一个 path 引用，避免整篇重渲染 */
  const topLevelPathsRef = useRef<number[][]>([])
  function topLevelPath(index: number): number[] {
    let path = topLevelPathsRef.current[index]
    if (!path) {
      path = [index]
      topLevelPathsRef.current[index] = path
    }
    return path
  }

  // ---- 内容变更 ----
  function notifyContentChanged(): void {
    onInput?.(getPlainText())
    onChange?.(getHtml())
    /** 输入后把表情字符图片化（与旧编辑器 onUpdate 时机一致） */
    requestAnimationFrame(() => convertEmojiCharsToNodes())
  }

  // ---- @ 提及 ----
  const {
    mentionPopupRef,
    mentionHighlightIndex,
    mentionSheetSearch,
    setMentionSheetSearch,
    mentionQuery,
    filteredMentionItems,
    mentionSheetItems,
    mentionPopupVisible,
    mentionSheetVisible,
    mentionPickerOpen,
    mentionVirtualRef,
    scheduleMentionReposition,
    demoteOutOfScopeMentions,
    cancelMention,
    pickMention,
  } = useMentions({
    composer,
    state,
    fieldRef,
    caretRect,
    mentionItems,
    mentionPanelVariant,
    disabled,
    isMentionInScope,
  })

  /** 光标变化：提及浮层打开时跟随重定位 */
  function onComposerSelectionChange(): void {
    if (mentionPopupVisible) scheduleMentionReposition()
  }

  // ---- 剪贴板 ----
  const { pasteImRichFromClipboard } = useImRichPaste({ composer, publicAssetBaseUrl })

  // ---- 文件 / 图片 clip ----
  const {
    insertImageClips,
    insertDroppedFiles,
    hasInlineImageClips,
    openInlineImageClipPreview,
    dispatchDroppedFiles,
    ingestDroppedFiles,
  } = useInlineImageClips({
    composer,
    disabled,
    allowComposerAttachmentPipeline,
    droppedFilePathResolver,
    onDroppedFiles,
    onAttachmentPreviewContextMenu,
    onInlineImagePreview,
  })

  // ---- 表情 ----
  const { handleTextPasteWithEmoji, convertEmojiCharsToNodes } = useEmojiComposer({
    disabled,
    composer,
    insertText,
  })

  // ---- 外部状态同步 ----
  useEffect(() => {
    if (disabled) blur()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  // 提及候选项切换会话后降级
  useEffect(() => {
    if (!mentionItems) return
    demoteOutOfScopeMentions()
  }, [demoteOutOfScopeMentions, mentionItems])

  /**
   * 原生 beforeinput：React 的合成事件对 inputType 覆盖不全，这里直接挂在正文上。
   * 监听只注册一次，通过 ref 转发到最新一次渲染的输入内核。
   */
  const inputRef = useRef(input)
  inputRef.current = input
  useEffect(() => {
    const node = rootRef.current
    if (!node) return
    const handler = (event: Event) => {
      if (!(event instanceof InputEvent)) return
      inputRef.current.onBeforeInput(event)
    }
    node.addEventListener('beforeinput', handler)
    return () => node.removeEventListener('beforeinput', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- 键盘 / 剪贴板 / 拖拽 ----

  /** 富文本剪贴板标记：粘贴时据此区分「项目内复制」与「外部 HTML」 */
  const IM_RICH_HTML_MARKER = /data-cw-(?:mention|file|inline-image)|\bdata-emoji=/i

  function onPaste(event: ClipboardEvent): void {
    if (disabled) return
    const images = clipboardImageFiles(event)
    if (images.length > 0) {
      if (fileDropMode === 'attach' && onDroppedFiles) {
        event.preventDefault()
        dispatchDroppedFiles(images)
        return
      }
      if (allowComposerAttachmentPipeline) {
        event.preventDefault()
        if (onDroppedFiles) dispatchDroppedFiles(images)
        else void insertImageClips(images)
        return
      }
    }
    if (pasteImRichFromClipboard(event)) return
    const text = event.clipboardData?.getData('text/plain') ?? ''
    const html = event.clipboardData?.getData('text/html') ?? ''
    const preferPlainForCodeLike =
      text.length > 0 &&
      /[<>]/.test(text) &&
      html.trim().length > 0 &&
      !html.includes('data-pm-slice') &&
      !IM_RICH_HTML_MARKER.test(html)
    if (preferPlainForCodeLike || (text && containsEmoji(text))) {
      event.preventDefault()
      handleTextPasteWithEmoji(text)
      return
    }
    input.onPaste(event)
  }

  function onDrop(event: DragEvent): void {
    if (disabled) return
    const dt = event.dataTransfer
    if (!dt?.files?.length) {
      input.onDrop(event)
      return
    }
    const files = Array.from(dt.files).filter((file) => file.name.length > 0)
    if (files.length === 0) return
    /** attach：本地文件一律进待传附件栏，绝不插内联 clip */
    if (fileDropMode === 'attach') {
      if (!onDroppedFiles) return
      event.preventDefault()
      event.stopPropagation()
      dispatchDroppedFiles(files)
      return
    }
    if (!allowComposerAttachmentPipeline) return
    if (onDroppedFiles) {
      event.preventDefault()
      event.stopPropagation()
      dispatchDroppedFiles(files)
      return
    }
    const root = rootRef.current
    const point = root ? docPointAtClientPosition(root, event.clientX, event.clientY) : null
    if (!point) return
    event.preventDefault()
    event.stopPropagation()
    composer.controller.execute({
      type: 'setSelection',
      selection: { anchor: point, head: { ...point } },
    })
    void insertDroppedFiles(files)
  }

  // ---- 发送 ----
  function canSend(): boolean {
    if (disabled || suspendSubmit) return false
    const plain = getPlainText()
    if (plain.length > maxLength) return false
    if (plain.trim().length > 0) return true
    if (pendingAttachmentCount > 0) return true
    return hasInlineImageClips()
  }

  function handleSend(): void {
    if (mentionPickerOpen && mentionQuery != null) return
    if (!canSend()) return
    demoteOutOfScopeMentions()
    const html = getHtml()
    onSubmit?.({ html, files: [] })
    onSend?.(html)
    if (clearOnSubmit) clear()
  }

  /** 分栏等场景下 field 被 flex 撑高时，点击下方空白也应聚焦输入框 */
  function onFieldShellPointerDown(event: ReactMouseEvent<HTMLDivElement>): void {
    if (disabled) return
    const target = event.target as HTMLElement | null
    if (target?.closest('button, a, [role="button"], input, textarea, select')) return
    if (target?.closest('.cw-im-composer')) return
    if (suppressVirtualKeyboard) {
      onEditorPointerDown?.()
      return
    }
    event.preventDefault()
    focus('end')
  }

  // ---- 上下文 ----
  const editorContextValue = useMemo(
    () => ({
      controller: composer.controller,
      state,
      readonly: disabled,
      selecting,
      placeholder: placeholderResolved,
      composingKey: composingKeyRef,
      blockRenderKey,
      scrollToBlock: (path: readonly number[]) => {
        rootRef.current
          ?.querySelector<HTMLElement>(`[data-doc-path="${docPathKey(path)}"]`)
          ?.scrollIntoView({ block: 'nearest' })
      },
    }),
    [blockRenderKey, composer.controller, composingKeyRef, disabled, placeholderResolved, rootRef, selecting, state],
  )

  const atomContextValue = useMemo(
    () => ({
      controller: composer.controller,
      publicAssetBaseUrl,
      removeAriaLabel: texts.fileRefDeleteTitle,
      resolveMentionProfile,
      isMentionInScope,
      onImagePreview: openInlineImageClipPreview,
      onImageRemove: (previewSrc: string) => {
        if (!previewSrc.startsWith('blob:')) return
        try {
          URL.revokeObjectURL(previewSrc)
        } catch {
          /* ignore */
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [composer.controller, isMentionInScope, mentionItems, openInlineImageClipPreview, publicAssetBaseUrl, texts.fileRefDeleteTitle],
  )

  // ---- 外部暴露 ----
  const actionsRef = useRef({
    insertText,
    getEditor: () => handle,
    getHTML: getHtml,
    getPlainText,
    insertFileRef,
    getFileRefs,
    ingestDroppedFiles,
    canSubmit: canSend,
    submit: handleSend,
    focus: () => focus('end'),
    blur,
    clear,
  })
  actionsRef.current = {
    insertText,
    getEditor: () => handle,
    getHTML: getHtml,
    getPlainText,
    insertFileRef,
    getFileRefs,
    ingestDroppedFiles,
    canSubmit: canSend,
    submit: handleSend,
    focus: () => focus('end'),
    blur,
    clear,
  }

  useImperativeHandle(
    ref,
    () => ({
      insertText: (text: string) => actionsRef.current.insertText(text),
      getEditor: () => actionsRef.current.getEditor(),
      getHTML: () => actionsRef.current.getHTML(),
      getPlainText: () => actionsRef.current.getPlainText(),
      insertFileRef: (ref0: CwMessageInputFileRefInput) =>
        actionsRef.current.insertFileRef(ref0),
      getFileRefs: () => actionsRef.current.getFileRefs(),
      ingestDroppedFiles: (files: File[]) => actionsRef.current.ingestDroppedFiles(files),
      canSubmit: () => actionsRef.current.canSubmit(),
      submit: () => actionsRef.current.submit(),
      focus: () => actionsRef.current.focus(),
      blur: () => actionsRef.current.blur(),
      clear: () => actionsRef.current.clear(),
    }),
    [],
  )

  const docContent = state.doc.content

  return (
    <form
      {...rest}
      className={[styles.root, className].filter(Boolean).join(' ')}
      onSubmit={(event) => {
        event.preventDefault()
        handleSend()
      }}
    >
      {mentionPopupVisible && mentionPanelVariant !== 'sheet' && (
        <CwMessageInputMentionPanel
          ref={mentionPopupRef}
          value={mentionPopupVisible}
          virtualReference={mentionVirtualRef}
          items={filteredMentionItems}
          highlightIndex={mentionHighlightIndex}
          mentionAvatarFallbackSrc={mentionAvatarFallbackSrc}
          texts={{ mentionNoMatch: texts.mentionNoMatch }}
          onSelect={pickMention}
        />
      )}

      {mentionSheetVisible && mentionPanelVariant === 'sheet' && (
        <CwMessageInputMentionSheet
          value={mentionSheetVisible}
          searchQuery={mentionSheetSearch}
          items={mentionSheetItems}
          highlightIndex={mentionHighlightIndex}
          mentionAvatarFallbackSrc={mentionAvatarFallbackSrc}
          texts={{ mentionNoMatch: texts.mentionNoMatch }}
          onSearchQueryChange={setMentionSheetSearch}
          onSelect={pickMention}
          onDismiss={cancelMention}
        />
      )}

      <div className={styles.fieldShell} onMouseDown={onFieldShellPointerDown}>
        <div
          ref={fieldRef}
          className={[styles.field, disabled ? styles.fieldDisabled : ''].filter(Boolean).join(' ')}
          style={fieldStyle}
        >
          <div className="cw-im-composer-wrap">
            <BsDocumentEditorContext.Provider value={editorContextValue}>
              <CwImComposerAtomContext.Provider value={atomContextValue}>
                <div
                  ref={rootRef}
                  className="cw-im-composer max-w-none outline-none min-h-[var(--size-touch-target)]"
                  contentEditable={!disabled}
                  suppressContentEditableWarning
                  spellCheck={false}
                  role="textbox"
                  aria-multiline="true"
                  aria-label={placeholderResolved || undefined}
                  onKeyDown={(event) => input.onKeydown(event.nativeEvent)}
                  onPaste={(event) => onPaste(event.nativeEvent)}
                  onCopy={(event) => input.onCopy(event.nativeEvent, false)}
                  onCut={(event) => input.onCut(event.nativeEvent)}
                  onDrop={(event) => onDrop(event.nativeEvent)}
                  onCompositionStart={(event) => input.onCompositionStart(event.nativeEvent)}
                  onCompositionEnd={(event) => input.onCompositionEnd(event.nativeEvent)}
                  onFocus={(event) => sync.onBodyFocusIn(event.nativeEvent)}
                  onBlur={(event) => sync.onBodyFocusOut(event.nativeEvent)}
                  onPointerDown={(event) => {
                    if (event.nativeEvent.isTrusted) onEditorPointerDown?.()
                    sync.onPointerDown(event.nativeEvent)
                  }}
                  onClick={(event) => input.onClick(event.nativeEvent)}
                  onDoubleClick={(event) => input.onDoubleClick(event.nativeEvent)}
                >
                  {docContent.map((node, index) => (
                    <BsDocumentNode
                      key={blockRenderKey(topLevelPath(index))}
                      node={node!}
                      path={topLevelPath(index)}
                    />
                  ))}
                </div>
              </CwImComposerAtomContext.Provider>
            </BsDocumentEditorContext.Provider>
          </div>
        </div>
      </div>
    </form>
  )
})

export default CwMessageInput
