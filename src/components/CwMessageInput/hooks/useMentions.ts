import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { ImComposer } from '@zengchaowu/shared/functions/im/createImComposer'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocCaretRect } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomCaret'
import type { CwMessageInputMentionPanelHandle } from '../../CwMessageInputMentionPanel'
import type { CwMessageInputMentionItem } from '@zengchaowu/ui-shared/components/CwMessageInput/types'

/** @ 提及：候选过滤、浮层/Sheet 状态、键盘导航与选中/取消 */
export function useMentions(options: {
  composer: ImComposer
  state: DocEditorState
  fieldRef: RefObject<HTMLElement | null>
  /** 当前光标矩形：提及浮层据此定位 */
  caretRect: () => DocCaretRect | null
  mentionItems: CwMessageInputMentionItem[] | null | undefined
  mentionPanelVariant: 'popup' | 'sheet'
  disabled: boolean
  /** 该 uid 是否仍在成员池 */
  isMentionInScope: (uid: string) => boolean
}) {
  const { composer, state, fieldRef, mentionItems, mentionPanelVariant, disabled, isMentionInScope } =
    options

  const caretRectRef = useRef(options.caretRect)
  caretRectRef.current = options.caretRect

  const mentionPopupRef = useRef<CwMessageInputMentionPanelHandle | null>(null)
  const [mentionHighlightIndex, setMentionHighlightIndex] = useState(0)
  const [mentionSheetSearch, setMentionSheetSearch] = useState('')

  const mentionEnabled = Array.isArray(mentionItems)

  /** 虚拟引用：把当前光标矩形交给浮层定位 */
  const mentionVirtualRef = useMemo(
    () => ({
      getBoundingClientRect: (): DOMRect => {
        const rect = caretRectRef.current()
        if (rect) return new DOMRect(rect.left, rect.top + rect.height, 0, 0)
        const field = fieldRef.current
        if (field) {
          const r = field.getBoundingClientRect()
          return new DOMRect(r.left, r.bottom, 0, 0)
        }
        return new DOMRect(0, 0, 0, 0)
      },
    }),
    [fieldRef],
  )

  /**
   * 光标前的 `@` 查询。
   *
   * 直接读文档模型：选区 / 文档一变（`state` 换引用）就重新计算，
   * 不再需要 tiptap 时代的「交互 tick」手动触发。
   */
  const mentionQuery = useMemo(() => {
    if (!mentionEnabled) return null
    void state
    return composer.mentionQuery()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composer, mentionEnabled, state])

  const filteredMentionItems = useMemo((): CwMessageInputMentionItem[] => {
    if (!Array.isArray(mentionItems) || mentionItems.length === 0) return []
    if (!mentionQuery) return []
    const raw = mentionQuery.filter.trim().toLowerCase()
    const isCodeRef = (item: CwMessageInputMentionItem) =>
      item.kind === 'file' || item.kind === 'folder'
    /** 仅 `@`：成员全量 + 少量文件/目录；`@` 后有字则按 label / id / path 过滤 */
    if (!raw) {
      const users: CwMessageInputMentionItem[] = []
      const refs: CwMessageInputMentionItem[] = []
      for (const item of mentionItems) {
        if (isCodeRef(item)) refs.push(item)
        else users.push(item)
      }
      return [...users, ...refs.slice(0, 24)]
    }
    return mentionItems.filter((item) => {
      const label = item.label.toLowerCase()
      const id = (item.id ?? '').toLowerCase()
      const path = (item.path ?? '').toLowerCase()
      return label.includes(raw) || id.includes(raw) || path.includes(raw)
    })
  }, [mentionItems, mentionQuery])

  const mentionSheetItems = useMemo(
    (): CwMessageInputMentionItem[] => (Array.isArray(mentionItems) ? mentionItems : []),
    [mentionItems],
  )

  const mentionUiActive = !!(
    mentionEnabled &&
    mentionQuery &&
    Array.isArray(mentionItems) &&
    mentionItems.length > 0
  )

  const mentionPopupVisible =
    mentionPanelVariant !== 'sheet' && mentionUiActive && filteredMentionItems.length > 0

  const mentionSheetVisible = mentionPanelVariant === 'sheet' && mentionUiActive

  const mentionPickerOpen = mentionPopupVisible || mentionSheetVisible

  const activeMentionCandidates = useMemo((): CwMessageInputMentionItem[] => {
    if (mentionPanelVariant === 'sheet') {
      const items = mentionSheetItems
      const raw = mentionSheetSearch.trim().toLowerCase()
      if (!raw) return items.slice()
      return items.filter((item) => {
        const label = item.label.toLowerCase()
        const id = (item.id ?? '').toLowerCase()
        return label.includes(raw) || id.includes(raw)
      })
    }
    return filteredMentionItems
  }, [filteredMentionItems, mentionPanelVariant, mentionSheetItems, mentionSheetSearch])

  const scheduleMentionReposition = useCallback((): void => {
    requestAnimationFrame(() => {
      mentionPopupRef.current?.updatePosition()
    })
  }, [])

  /** 不在成员池的 @ 节点降级为普通文本（切换会话 / 粘贴跨会话 @ 后） */
  const demoteOutOfScopeMentions = useCallback((): void => {
    composer.demoteMentions(isMentionInScope)
  }, [composer, isMentionInScope])

  const cancelMention = useCallback((): void => {
    composer.cancelMention()
    setMentionSheetSearch('')
  }, [composer])

  const pickMention = useCallback(
    (item: CwMessageInputMentionItem): void => {
      const kind = item.kind === 'file' || item.kind === 'folder' ? item.kind : 'user'
      if (kind === 'file' || kind === 'folder') {
        const path = String(item.path ?? '').trim()
        if (!path) return
        // 先删掉 `@查询词`，再在原位插入文件 chip
        composer.cancelMention()
        composer.insertFileRef({
          path,
          label: String(item.label ?? '').trim(),
          ...(kind === 'folder' ? { isDirectory: true } : {}),
        })
      } else {
        composer.pickMention({ id: item.id, label: item.label })
      }
      setMentionSheetSearch('')
    },
    [composer],
  )

  const scrollMentionHighlightIntoView = useCallback((): void => {
    requestAnimationFrame(() => {
      const rows = activeMentionCandidates
      const i = Math.min(mentionHighlightIndex, Math.max(0, rows.length - 1))
      const id = rows[i]?.id
      if (!id) return
      document
        .getElementById(`cw-message-input-mention-opt-${id}`)
        ?.scrollIntoView({ block: 'nearest' })
    })
  }, [activeMentionCandidates, mentionHighlightIndex])

  const mentionKeyboardActive = useCallback(
    (): boolean =>
      (mentionPopupVisible || mentionSheetVisible) && mentionQuery != null && !disabled,
    [disabled, mentionPopupVisible, mentionQuery, mentionSheetVisible],
  )

  const handleMentionKeyboardDown = useCallback(
    (event: KeyboardEvent): void => {
      const inUi = (mentionPopupVisible || mentionSheetVisible) && mentionQuery != null && !disabled
      if (!inUi) return

      const list = activeMentionCandidates
      const listLen = list.length

      const isNavKey =
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Home' ||
        event.key === 'End' ||
        event.key === 'Tab'

      if (listLen > 0 && isNavKey) {
        if (event.ctrlKey || event.metaKey) return
        event.preventDefault()
        event.stopPropagation()
        if (event.key === 'ArrowDown') {
          setMentionHighlightIndex((prev) => (prev + 1) % listLen)
        } else if (event.key === 'ArrowUp') {
          setMentionHighlightIndex((prev) => (prev - 1 + listLen) % listLen)
        } else if (event.key === 'Home') {
          setMentionHighlightIndex(0)
        } else if (event.key === 'End') {
          setMentionHighlightIndex(listLen - 1)
        } else {
          setMentionHighlightIndex((prev) =>
            event.shiftKey ? (prev - 1 + listLen) % listLen : (prev + 1) % listLen,
          )
        }
        scrollMentionHighlightIntoView()
        return
      }

      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        cancelMention()
        return
      }

      if (event.key === 'Enter' && !event.shiftKey) {
        if (event.isComposing || event.keyCode === 229) return
        event.preventDefault()
        event.stopPropagation()
        if (listLen > 0) {
          const idx = Math.min(mentionHighlightIndex, listLen - 1)
          pickMention(list[idx]!)
        }
      }
    },
    [
      activeMentionCandidates,
      cancelMention,
      disabled,
      mentionHighlightIndex,
      mentionPopupVisible,
      mentionQuery,
      mentionSheetVisible,
      pickMention,
      scrollMentionHighlightIntoView,
    ],
  )

  // 打开时重置高亮
  useEffect(() => {
    if (mentionPopupVisible) setMentionHighlightIndex(0)
  }, [mentionPopupVisible])

  useEffect(() => {
    if (!mentionSheetVisible) return
    setMentionHighlightIndex(0)
    setMentionSheetSearch(mentionQuery?.filter ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentionSheetVisible])

  // Sheet 搜索跟随光标处 @ 过滤词
  useEffect(() => {
    if (!mentionSheetVisible) return
    const filter = mentionQuery?.filter
    if (filter != null) setMentionSheetSearch(filter)
  }, [mentionQuery?.filter, mentionSheetVisible])

  // 候选变化时收敛高亮下标
  useEffect(() => {
    const listLen = activeMentionCandidates.length
    setMentionHighlightIndex((prev) => (prev >= listLen ? Math.max(0, listLen - 1) : prev))
  }, [activeMentionCandidates])

  // 提及面板打开时：在 window **捕获阶段**拦截按键
  useEffect(() => {
    if (!mentionKeyboardActive()) return
    const handler = (event: KeyboardEvent): void => handleMentionKeyboardDown(event)
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [handleMentionKeyboardDown, mentionKeyboardActive])

  return {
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
    activeMentionCandidates,
    mentionVirtualRef,
    scheduleMentionReposition,
    demoteOutOfScopeMentions,
    cancelMention,
    pickMention,
    mentionKeyboardActive,
    handleMentionKeyboardDown,
  }
}
