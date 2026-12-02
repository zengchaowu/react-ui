import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import {
  imContactAvatarUrl,
  imContactDisplayLabel,
  imContactPeerUserId,
} from '@zengchaowu/shared/functions/im/imContactDisplay'
import {
  buildImContactPickerExcludeIdSet,
  filterImContactsBySearchQuery,
  filterSelectableImContactsForPicker,
  sortImContactsForPicker,
} from '@zengchaowu/shared/functions/im/imContactPickerFilter'
import {
  groupItemsByContactIndexLetter,
  type ContactIndexBarLetter,
} from '@zengchaowu/shared/functions/im/imContactIndexLetter'
import { showApiError } from '../../../utils/appMessage'

/**
 * 会话「添加成员」选择器。数据源与当前用户 id 由 app 注入：
 * `currentUserId` 传 app 侧 `getAuthSub()`；`loadContacts` 走各 app 的
 * `apis/im` + `lib/imContacts` 组装。
 */
export function useConversationInviteMembersPicker(options: {
  excludeUserIds: readonly string[]
  /** 当前用户 id（app 侧 `getAuthSub()`，未登录为 null） */
  currentUserId: string | null
  /** 加载并丰富联系人资料（app 侧注入） */
  loadContacts: () => Promise<ImContact[]>
}) {
  const me = options.currentUserId
  const { excludeUserIds, loadContacts } = options

  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [contacts, setContacts] = useState<ImContact[]>([])
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(() => new Set())
  const [activeIndexLetter, setActiveIndexLetter] = useState<ContactIndexBarLetter | null>(null)

  const excludeIdSet = useMemo(
    () => buildImContactPickerExcludeIdSet(excludeUserIds, me),
    [excludeUserIds, me],
  )

  const labelForContact = useCallback((c: ImContact): string => imContactDisplayLabel(c), [])

  const avatarForContact = useCallback(
    (c: ImContact): string | undefined => imContactAvatarUrl(c),
    [],
  )

  const selectableContacts = useMemo(
    () => filterSelectableImContactsForPicker(contacts, excludeIdSet, me),
    [contacts, excludeIdSet, me],
  )

  const filtered = useMemo(
    () =>
      sortImContactsForPicker(
        filterImContactsBySearchQuery(selectableContacts, query, labelForContact),
        labelForContact,
      ),
    [selectableContacts, query, labelForContact],
  )

  const pinnedList = useMemo(() => filtered.filter((c) => c.pinned), [filtered])
  const othersList = useMemo(() => filtered.filter((c) => !c.pinned), [filtered])

  const letterGroups = useMemo(
    () => groupItemsByContactIndexLetter(othersList, labelForContact),
    [othersList, labelForContact],
  )

  const indexActiveLetters = useMemo(() => {
    const set = new Set<ContactIndexBarLetter>()
    for (const group of letterGroups) {
      set.add(group.letter)
    }
    return set
  }, [letterGroups])

  const isSearching = query.trim().length > 0
  const selectedCount = selectedUserIds.size
  const canSubmit = selectedCount > 0

  const isContactSelected = useCallback(
    (c: ImContact): boolean => {
      const uid = imContactPeerUserId(c, me)
      return uid.length > 0 && selectedUserIds.has(uid)
    },
    [me, selectedUserIds],
  )

  const toggleContact = useCallback(
    (c: ImContact) => {
      const uid = imContactPeerUserId(c, me)
      if (!uid) return
      setSelectedUserIds((prev) => {
        const next = new Set(prev)
        if (next.has(uid)) next.delete(uid)
        else next.add(uid)
        return next
      })
    },
    [me],
  )

  const selectedUserIdsList = useCallback((): string[] => [...selectedUserIds], [selectedUserIds])

  const refreshContacts = useCallback(async () => {
    setLoading(true)
    try {
      setContacts(await loadContacts())
    } catch (e) {
      showApiError(e)
    } finally {
      setLoading(false)
    }
  }, [loadContacts])

  const refreshContactsRef = useRef(refreshContacts)
  refreshContactsRef.current = refreshContacts

  useEffect(() => {
    void refreshContactsRef.current()
  }, [])

  return {
    loading,
    query,
    setQuery,
    filtered,
    pinnedList,
    letterGroups,
    indexActiveLetters,
    activeIndexLetter,
    setActiveIndexLetter,
    isSearching,
    selectedCount,
    canSubmit,
    labelForContact,
    avatarForContact,
    isContactSelected,
    toggleContact,
    selectedUserIdsList,
    refreshContacts,
  }
}