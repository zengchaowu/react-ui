/**
 * 选中文字后出现的「评论」气泡按钮（React 端）。
 *
 * 位置由编辑器按选区矩形算好（相对正文外层），这里只负责渲染与点击，
 * 不参与选区与锚点逻辑，与 Vue 端同构。
 */
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'

export interface BsDocumentCommentBubbleProps {
  /** 相对正文外层的定位（px）；null 表示不显示 */
  position: { left: number; top: number } | null
  onAdd: () => void
}

export function BsDocumentCommentBubble({ position, onAdd }: BsDocumentCommentBubbleProps) {
  const t = useCommonDocEditorText()
  if (!position) return null
  return (
    <button
      type="button"
      className="bs-doc-comment-bubble absolute z-[var(--z-index-sticky)] inline-flex h-7 items-center gap-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 text-xs text-[var(--text-color-primary)] shadow-sm hover:bg-[var(--bg-color-component-hover)]"
      style={{ left: `${position.left}px`, top: `${position.top}px` }}
      aria-label={t('commonDocEditor.commentAdd')}
      title={t('commonDocEditor.commentAdd')}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onAdd}
    >
      <DocToolbarIcon name="comment" />
      <span>{t('commonDocEditor.commentAdd')}</span>
    </button>
  )
}

export default BsDocumentCommentBubble
