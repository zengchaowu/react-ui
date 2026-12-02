import { createElement } from 'react'
import { APP_OVERLAY_SAFE_BOTTOM_CLASS } from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CW_OVERLAY_HEADER_TITLE_CLASS } from '@zengchaowu/ui-shared/constants/cwOverlayHeaderTitle'
import { BsAiChatKnowledgePickerPage } from '../BsAiChatKnowledgePickerPage'
import { BsAiChatKnowledgePickerSheetBody } from '../BsAiChatKnowledgePickerSheetBody'
import { showDynamicSheet } from '../CwDynamicSheet/showDynamicSheet'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost/registry'
import type { KnowledgeCollection } from './types'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 aiChatList 文案，translateCwText 才能取到
import '../../i18n/domains/aiChatList'

/** 打开知识库选择：窄屏推站内页，宽屏底部 sheet */
export function openAiChatKnowledgePickerSheet(opts: {
  collections: KnowledgeCollection[]
  selectedCollectionIds: string[]
  onConfirm: (ids: string[]) => void
}): { close: () => void } {
  const stacked = tryPushCwNarrowStackPage(
    BsAiChatKnowledgePickerPage as unknown as Parameters<
      typeof tryPushCwNarrowStackPage
    >[0],
    {
      collections: opts.collections,
      selectedCollectionIds: opts.selectedCollectionIds,
      onConfirm: opts.onConfirm,
    },
  )
  if (stacked) return stacked

  let activeClose: (() => void) | null = null

  function closeSheet() {
    activeClose?.()
    activeClose = null
  }

  const { close } = showDynamicSheet({
    component: createElement(BsAiChatKnowledgePickerSheetBody, {
      collections: opts.collections,
      selectedCollectionIds: opts.selectedCollectionIds,
      close: closeSheet,
      onConfirm: opts.onConfirm,
    }),
    config: {
      direction: 'bottom',
      closeOnClickOutside: true,
      bodyPadding: false,
      dragToClose: true,
      showDragHandle: true,
      safeAreaInset: { bottom: true },
      header: createElement(
        'div',
        { className: CW_OVERLAY_HEADER_TITLE_CLASS },
        translateCwText('aiChatList.knowledge.selectTitle'),
      ),
      content: {
        class: `bg-[var(--bg-color-page)] max-h-[min(92vh,28rem)] ${APP_OVERLAY_SAFE_BOTTOM_CLASS}`,
      },
      body: {
        class: 'flex min-h-0 flex-1 flex-col overflow-hidden',
      },
    },
  })

  activeClose = close
  return { close: closeSheet }
}