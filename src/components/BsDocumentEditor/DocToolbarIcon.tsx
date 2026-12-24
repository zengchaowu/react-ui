import {
  DOC_TOOLBAR_ICONFONT_NAMES,
  DOC_TOOLBAR_INLINE_GLYPHS,
  type DocToolbarIconName,
} from "@zengchaowu/ui-shared/components/BsDocumentEditor/docToolbarIcons"
import { CwIcon } from "../CwIcon/CwIcon"

export interface DocToolbarIconProps {
  name: DocToolbarIconName
  size?: number | string
  className?: string
}

/** 文档工具栏图标：内联字形优先，其余走 iconfont sprite */
export function DocToolbarIcon({ name, size = "16px", className }: DocToolbarIconProps) {
  const dimension = typeof size === "number" ? `${size}em` : size
  const inlineIcon = DOC_TOOLBAR_INLINE_GLYPHS[name]
  return (
    <span
      className={`cw-doc-toolbar-icon inline-flex shrink-0 items-center justify-center leading-none${className ? ` ${className}` : ""}`}
      style={{ width: dimension, height: dimension, fontSize: dimension }}
    >
      {inlineIcon ? (
        <svg viewBox={inlineIcon.viewBox} className="h-full w-full" aria-hidden="true">
          {inlineIcon.paths.map((path, index) => (
            <path
              key={index}
              d={path.d}
              fill="currentColor"
              fillRule={path.evenOdd ? "evenodd" : undefined}
              clipRule={path.evenOdd ? "evenodd" : undefined}
            />
          ))}
        </svg>
      ) : (
        <CwIcon name={DOC_TOOLBAR_ICONFONT_NAMES[name]} prefix="icon" size={0} />
      )}
    </span>
  )
}

export default DocToolbarIcon
