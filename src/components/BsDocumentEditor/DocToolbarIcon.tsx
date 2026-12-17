import {
  DOC_TOOLBAR_ICONFONT_NAMES,
  type DocToolbarIconName,
} from "@zengchaowu/ui-shared/components/BsDocumentEditor/docToolbarIcons"
import { CwIcon } from "../CwIcon/CwIcon"

/**
 * iconfont sprite 由 sync-asset 从远端 asset.js 抽取，远端少一个 symbol，
 * 走 sprite 的图标就会整块空白（编辑 / 取消链接反复消失就是这个原因）。
 * 这两个图标直接内联设计稿的参考 SVG，不再依赖 sprite。
 */
const INLINE_ICONS: Partial<
  Record<DocToolbarIconName, { viewBox: string; path: string; evenOdd?: boolean }>
> = {
  edit: {
    viewBox: "0 0 16 16",
    evenOdd: true,
    path: "m4.96 13.96 7.5-7.5 1.25-1.25c.707-.709.707-1.71.707-1.71 0-1.002-.708-1.71-.708-1.71-.708-.708-1.71-.708-1.71-.708-1 0-1.709.708-1.709.708L9.04 3.04l-7.5 7.5a.65.65 0 0 0-.19.46v2.5c0 .359.29.65.65.65h2.5a.65.65 0 0 0 .46-.19ZM12 5.08l.79-.79c.327-.327.327-.79.327-.79 0-.463-.327-.79-.327-.79-.327-.328-.79-.328-.79-.328-.463 0-.79.327-.79.327l-.791.79 1.58 1.582Zm-.92.92-6.85 6.85H2.65v-1.581l6.85-6.85 1.58 1.58ZM14 12.85H8.5a.65.65 0 1 0 0 1.3H14a.65.65 0 0 0 0-1.3Z",
  },
  unlink: {
    viewBox: "0 0 16 16",
    path: "M12.54 7.54a.65.65 0 1 0 .92.92l.5-.5C15.185 6.734 15.185 5 15.185 5c0-1.734-1.225-2.96-1.225-2.96C12.734.814 11 .814 11 .814 9.266.814 8.04 2.04 8.04 2.04l-.5.5a.65.65 0 1 0 .92.92l.5-.5c.845-.846 2.04-.846 2.04-.846 1.195 0 2.04.846 2.04.846.846.845.846 2.04.846 2.04 0 1.195-.846 2.04-.846 2.04l-.5.5ZM2.04 2.96a.65.65 0 0 1 .92-.92l11 11a.65.65 0 1 1-.92.92l-11-11Zm9.42 2.5a.65.65 0 1 0-.92-.92l-1 1a.65.65 0 1 0 .92.92l1-1Zm-8 3a.65.65 0 0 0-.92-.92l-.5.5C.814 9.266.814 11 .814 11c0 1.734 1.226 2.96 1.226 2.96C3.266 15.185 5 15.185 5 15.185c1.734 0 2.96-1.225 2.96-1.225l.5-.5a.65.65 0 1 0-.92-.92l-.5.5c-.845.846-2.04.846-2.04.846-1.195 0-2.04-.846-2.04-.846-.846-.845-.846-2.04-.846-2.04 0-1.195.846-2.04.846-2.04l.5-.5Zm3 2a.65.65 0 1 0-.92-.92l-1 1a.65.65 0 1 0 .92.92l1-1Z",
  },
}

export interface DocToolbarIconProps {
  name: DocToolbarIconName
  size?: number | string
  className?: string
}

/** 文档工具栏图标：内联 SVG 优先，其余走 iconfont sprite */
export function DocToolbarIcon({ name, size = "16px", className }: DocToolbarIconProps) {
  const dimension = typeof size === "number" ? `${size}em` : size
  const inlineIcon = INLINE_ICONS[name]
  return (
    <span
      className={`cw-doc-toolbar-icon inline-flex shrink-0 items-center justify-center leading-none${className ? ` ${className}` : ""}`}
      style={{ width: dimension, height: dimension, fontSize: dimension }}
    >
      {inlineIcon ? (
        <svg viewBox={inlineIcon.viewBox} className="h-full w-full" aria-hidden="true">
          <path
            d={inlineIcon.path}
            fill="currentColor"
            fillRule={inlineIcon.evenOdd ? "evenodd" : undefined}
            clipRule={inlineIcon.evenOdd ? "evenodd" : undefined}
          />
        </svg>
      ) : (
        <CwIcon name={DOC_TOOLBAR_ICONFONT_NAMES[name]} prefix="icon" size={0} />
      )}
    </span>
  )
}

export default DocToolbarIcon
