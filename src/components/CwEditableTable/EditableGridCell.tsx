import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type {
  CSSProperties,
  ChangeEvent,
  FocusEvent as ReactFocusEvent,
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from 'react'
import { editableTableBase } from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import type { CwEditableCellBlock } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { designPxToRem } from '@zengchaowu/ui-shared/functions/ui/cwRemSize'
import { blocksHaveImage } from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'
import type { EditableCommitMove, EditableDraftStore, EditableRemoteBadge } from './types'
import EditableGridCellContent from './EditableGridCellContent'

const NOOP_SUBSCRIBE = () => () => {}
/** 标量格的空块列表：保持同一个引用，重渲染时 props 不变 */
const NO_BLOCKS: CwEditableCellBlock[] = []

export type EditableGridCellProps = Omit<
  HTMLAttributes<HTMLSpanElement | HTMLTextAreaElement>,
  'onInput' | 'onSelect' | 'css'
> & {
  /** Vue attrs 透传的 data-* 属性 */
  [dataAttr: `data-${string}`]: string | undefined
  text: string
  /** 富内容块：含图片时按块布局渲染（图文混排 / 同格多图） */
  blocks?: CwEditableCellBlock[]
  placeholder?: string
  align: 'left' | 'center' | 'right'
  css?: Record<string, string>
  selected: boolean
  editing: boolean
  readonly: boolean
  /** 进入编辑的触发方式：double = 单击选中/双击编辑；single = 单击即编辑 */
  editTrigger?: 'double' | 'single'
  /** 正在编辑时的内容，和上方编辑栏共用 */
  draft?: string
  /**
   * 草稿的订阅源：单元格直接订阅它，父组件就不用把 draft 放进表格配置里，
   * 否则每敲一个字都会重建整张表。
   */
  draftStore?: EditableDraftStore | null
  /** 选中后直接打字时，光标放在末尾 */
  typeover?: string | null
  autofocus?: boolean
  /** grid：参与底层网格线；merge：仅 overlay 内显示内容 */
  surface?: 'grid' | 'merge'
  borderShadow?: string
  borderRight?: boolean
  borderBottom?: boolean
  /** 其他协作者停在这一格时的标记 */
  remote?: EditableRemoteBadge | null
  /** 图片块删除按钮的无障碍文案 */
  removeLabel?: string
  /** 图片改宽手柄的无障碍文案 */
  resizeLabel?: string
  /** 删掉格子里的一张图片：只报块下标，坐标由调用方补齐 */
  onRemoveBlock?: (index: number) => void
  /** 调整一张图片的宽度比例：只报块下标，坐标由调用方补齐 */
  onResizeBlock?: (index: number, width: number) => void
  onSelect?: () => void
  onEdit?: () => void
  onInput?: (value: string) => void
  onCommit?: (payload: { value: string; move: EditableCommitMove }) => void
  onCancel?: () => void
}

export function EditableGridCell({
  text,
  blocks = NO_BLOCKS,
  placeholder = '',
  align,
  css,
  selected,
  editing,
  readonly,
  draft = '',
  draftStore = null,
  typeover = null,
  autofocus = false,
  editTrigger = 'double',
  surface = 'grid',
  borderShadow = '',
  borderRight = false,
  borderBottom = false,
  remote = null,
  removeLabel = '',
  resizeLabel = '',
  onRemoveBlock,
  onResizeBlock,
  onSelect,
  onEdit,
  onInput,
  onCommit,
  onCancel,
  ...rest
}: EditableGridCellProps) {
  const editorCss = {
    ...(css ?? {}),
    ...(borderShadow ? { boxShadow: borderShadow } : {}),
  } as CSSProperties

  const boxCss = (() => {
    const next = { ...(css ?? {}) }
    delete next.color
    delete next.fontWeight
    delete next.fontStyle
    delete next.textDecoration
    delete next.fontSize
    delete next.lineHeight
    return next as CSSProperties
  })()

  const spillCss = (() => {
    const next: Record<string, string> = {}
    if (css?.color) next.color = css.color
    if (css?.fontWeight) next.fontWeight = css.fontWeight
    if (css?.fontStyle) next.fontStyle = css.fontStyle
    if (css?.textDecoration) next.textDecoration = css.textDecoration
    if (css?.fontSize) next.fontSize = css.fontSize
    if (css?.lineHeight) next.lineHeight = css.lineHeight
    return next as CSSProperties
  })()

  /** 远端选区头像：贴单元格右下角，整格画一圈同色内描边 */
  const remoteBadgeCss = {
    width: designPxToRem(16),
    height: designPxToRem(16),
    backgroundColor: remote?.color ?? 'var(--cw-excel-selection)',
  } as CSSProperties

  function alignClass(forInput: boolean) {
    if (align === 'right') {
      return forInput ? editableTableBase.cellInputRight : editableTableBase.cellTextRight
    }
    if (align === 'center') {
      return forInput ? editableTableBase.cellInputCenter : editableTableBase.cellTextCenter
    }
    return ''
  }

  /** 有图片块的格子没有文本可改：双击 / 单击只保持选中 */
  const hasImage = blocksHaveImage(blocks)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const focusTokenRef = useRef(0)
  /** 事件外（卸载、延迟聚焦）也要读到最新的 props */
  const liveRef = useRef({ editing, draft, session: false, closed: false })
  liveRef.current.editing = editing
  liveRef.current.draft = draft

  /** 只有正在编辑的这一格订阅草稿，击键时父组件不需要重渲染 */
  const liveDraft = useSyncExternalStore(
    draftStore ? draftStore.subscribe : NOOP_SUBSCRIBE,
    draftStore ? draftStore.get : getStaticDraft,
  )
  function getStaticDraft() {
    return liveRef.current.draft
  }
  liveRef.current.draft = draftStore ? liveDraft : draft

  useLayoutEffect(() => {
    if (!editing) {
      focusTokenRef.current += 1
      return
    }
    if (!autofocus) return
    liveRef.current.session = true
    liveRef.current.closed = false
    const token = ++focusTokenRef.current
    const original = liveRef.current.draft
    // useLayoutEffect 在 DOM 提交后、绘制前跑，等价 Vue watch + await nextTick，避免聚焦/全选晚一帧
    if (token !== focusTokenRef.current) return
    const input = inputRef.current
    if (!input) return
    // 用户已经接着打了字，不能再全选，否则下一个数字会把整段替换掉。
    if (document.activeElement === input && input.value !== original) return
    input.focus()
    if (editTrigger === 'single') {
      // 单击即编辑：光标落在点击位置；选中后直接打字（typeover）时落到末尾
      const caret = typeover != null ? null : clickCaretRef.current
      clickCaretRef.current = null
      const at = caret == null ? input.value.length : Math.min(caret, input.value.length)
      input.setSelectionRange(at, at)
    } else if (typeover == null) {
      // 双击 / F2 进编辑：光标落位即可，不进全选（全选会让用户以为内容被整体替换）
      const at = clickCaretRef.current ?? input.value.length
      clickCaretRef.current = null
      input.setSelectionRange(Math.min(at, input.value.length), Math.min(at, input.value.length))
    } else input.setSelectionRange(input.value.length, input.value.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  function handleFocus() {
    liveRef.current.session = true
    liveRef.current.closed = false
  }

  function handleInput(event: ChangeEvent<HTMLTextAreaElement>) {
    onInput?.(event.target.value)
  }

  function insertNewline() {
    const input = inputRef.current
    if (!input) return
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? start
    const next = `${input.value.slice(0, start)}\n${input.value.slice(end)}`
    onInput?.(next)
    setTimeout(() => {
      const el = inputRef.current
      if (!el) return
      el.setSelectionRange(start + 1, start + 1)
    }, 0)
  }

  function handleEdit(event: ReactMouseEvent) {
    if (readonly || liveRef.current.editing) return
    // 有图片的格子没有文本可改：双击只保持选中，改图走右键「插入图片」
    if (hasImage) {
      onSelect?.()
      return
    }
    // 双击进编辑：光标落在双击的位置（F2 没有坐标，落到末尾），不要全选内容
    clickCaretRef.current = caretOffsetAtPoint(event.clientX, event.clientY)
    onEdit?.()
  }

  /** 记录按下位置：拖动选区（位移超过阈值）时不进入编辑 */
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null)
  /** 单击进入编辑时，按点击位置换算出的字符偏移 */
  const clickCaretRef = useRef<number | null>(null)

  /** 用浏览器的 caret 定位拿到点击处的文本偏移；点在空白/非文本节点时返回 null */
  function caretOffsetAtPoint(x: number, y: number): number | null {
    const doc = document as Document & {
      caretRangeFromPoint?: (px: number, py: number) => Range | null
      caretPositionFromPoint?: (px: number, py: number) => { offsetNode: Node; offset: number } | null
    }
    const range = doc.caretRangeFromPoint?.(x, y)
    if (range) {
      if (range.startContainer.nodeType === Node.TEXT_NODE) return range.startOffset
      return null
    }
    const pos = doc.caretPositionFromPoint?.(x, y)
    if (pos && pos.offsetNode.nodeType === Node.TEXT_NODE) return pos.offset
    return null
  }

  function handleCellPointerDown(event: ReactMouseEvent) {
    pointerDownRef.current = { x: event.clientX, y: event.clientY }
  }

  function handleCellClick(event: ReactMouseEvent) {
    const start = pointerDownRef.current
    pointerDownRef.current = null
    const dragged = !!start && (Math.abs(event.clientX - start.x) > 4 || Math.abs(event.clientY - start.y) > 4)
    if (editTrigger !== 'single') {
      onSelect?.()
      return
    }
    // 单击即编辑：拖动（框选）、只读、已在编辑、有图片的格子都按选中处理，其余直接进编辑
    if (readonly || liveRef.current.editing || dragged || hasImage) {
      onSelect?.()
      return
    }
    clickCaretRef.current = caretOffsetAtPoint(event.clientX, event.clientY)
    onEdit?.()
  }

  function finish(move: EditableCommitMove | 'cancel') {
    const live = liveRef.current
    if (!live.editing || !live.session || live.closed) return
    live.closed = true
    live.session = false
    if (move === 'cancel') {
      onCancel?.()
      return
    }
    // 用输入框里的实时内容提交：草稿走订阅源时父组件可能还没把值传回来
    const value = inputRef.current?.value ?? live.draft
    onCommit?.({ value, move })
  }
  const finishRef = useRef(finish)
  finishRef.current = finish

  function handleBlur(event: ReactFocusEvent<HTMLTextAreaElement>) {
    const next = event.relatedTarget
    if (next instanceof Element && next.closest('.cw-excel-input')) return
    finish('stay')
  }

  function handleKeydown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    // 输入法选词中的回车是确认候选词，不能当成换行
    if (event.nativeEvent.isComposing) return
    // 编辑态回车就是换行；换格交给 Tab / Shift+Tab，退出编辑交给 Esc 或点到别的格子
    if (event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      insertNewline()
    } else if (event.key === 'Tab') {
      event.preventDefault()
      event.stopPropagation()
      finish(event.shiftKey ? 'left' : 'right')
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      finish('cancel')
    }
  }

  useEffect(() => {
    return () => {
      // 没焦点的镜像输入框被表格重画卸掉时，不能把正在编辑栏里打的字提交掉并抢走焦点。
      if (document.activeElement !== inputRef.current) return
      finishRef.current('stay')
    }
  }, [])

  if (editing) {
    return (
      <textarea
        {...rest}
        ref={inputRef}
        rows={1}
        className={[editableTableBase.cellInput, alignClass(true), editTrigger === 'single' ? '' : editableTableBase.cellSelected]
          .filter(Boolean)
          .join(' ')}
        data-excel-grid={surface === 'grid' ? 'plain' : undefined}
        data-excel-br={borderRight ? '' : undefined}
        data-excel-bb={borderBottom ? '' : undefined}
        style={editorCss}
        value={liveDraft}
        placeholder={placeholder}
        onChange={handleInput}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeydown}
        onMouseDown={(event) => event.stopPropagation()}
      />
    )
  }

  return (
    <span
      {...rest}
      className={[
        editableTableBase.cellText,
        alignClass(false),
        !text && placeholder ? editableTableBase.cellPlaceholder : '',
        selected ? editableTableBase.cellSelected : '',
        readonly || hasImage ? 'cursor-cell' : editTrigger === 'single' ? 'cursor-text' : 'cursor-cell',
        borderShadow ? 'z-[var(--z-index-above-high)]' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-excel-grid={surface === 'grid' ? 'plain' : undefined}
      data-excel-br={borderRight ? '' : undefined}
      data-excel-bb={borderBottom ? '' : undefined}
      style={boxCss}
      onClick={handleCellClick}
      onPointerDown={handleCellPointerDown}
      onDoubleClick={handleEdit}
    >
      {borderShadow ? (
        <span
          className="pointer-events-none absolute inset-0 z-[var(--z-index-above)]"
          style={{ boxShadow: borderShadow }}
        />
      ) : null}
      <EditableGridCellContent
        blocks={blocks}
        text={text}
        placeholder={placeholder}
        align={align}
        textCss={spillCss}
        editable={!readonly}
        removeLabel={removeLabel}
        resizeLabel={resizeLabel}
        onRemoveBlock={onRemoveBlock}
        onResizeBlock={onResizeBlock}
      />
      {remote ? (
        <>
          <span
            className="pointer-events-none absolute inset-0 z-[var(--z-index-above-top)]"
            style={{ boxShadow: `inset 0 0 0 2px ${remote.color}` }}
          />
          <span
            className="pointer-events-none absolute bottom-0 right-0 z-[var(--z-index-above-top)] flex items-center justify-center overflow-hidden rounded-full text-xs font-semibold leading-none text-[var(--text-color-anti)]"
            style={remoteBadgeCss}
            title={remote.name}
          >
            {remote.avatar ? (
              <img
                src={remote.avatar}
                alt=""
                className="block h-full w-full object-cover"
                draggable={false}
              />
            ) : (
              remote.initial
            )}
          </span>
        </>
      ) : null}
    </span>
  )
}

export default EditableGridCell
