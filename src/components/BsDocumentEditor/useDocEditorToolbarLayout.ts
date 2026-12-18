/**
 * 工具栏布局偏好（React 绑定）。
 *
 * 布局值与持久化都在 ui-shared 的 `shell/docToolbarLayout`，这里只加一层 state。
 */
import { useCallback, useState } from 'react'
import {
  docToolbarLayoutStorage,
  readDocToolbarLayout,
  writeDocToolbarLayout,
  type DocToolbarLayout,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/shell/docToolbarLayout'

/** 工具栏布局依赖 */
export interface DocEditorToolbarLayoutOptions {
  /** 宿主指定的初始布局；不传时读上次保存的偏好 */
  initial?: DocToolbarLayout
}

/** 工具栏布局：单行 / 双行 / 隐藏 */
export function useDocEditorToolbarLayout(options: DocEditorToolbarLayoutOptions = {}) {
  const [layout, setLayoutState] = useState<DocToolbarLayout>(
    () => options.initial ?? readDocToolbarLayout(docToolbarLayoutStorage()),
  )
  /** 最近一次可见的布局：从「隐藏」恢复时用它 */
  const [lastVisible, setLastVisible] = useState<'single' | 'double'>(
    layout === 'double' ? 'double' : 'single',
  )

  const set = useCallback((next: DocToolbarLayout) => {
    setLayoutState(next)
    if (next !== 'hidden') setLastVisible(next)
    writeDocToolbarLayout(docToolbarLayoutStorage(), next)
  }, [])

  /** 从「隐藏」恢复：回到隐藏前的那一种布局 */
  const show = useCallback(() => {
    set(lastVisible)
  }, [lastVisible, set])

  return { layout, lastVisible, set, show }
}
