import {
  DOC_TOOLBAR_ICONFONT_NAMES,
  type DocToolbarIconName,
} from "@zengchaowu/ui-shared/components/BsYjsDocumentEditor/docToolbarIcons"
import { CwIcon } from "../CwIcon/CwIcon"

export interface DocToolbarIconProps {
  name: DocToolbarIconName
  size?: number | string
}

export function DocToolbarIcon({ name, size = "16px" }: DocToolbarIconProps) {
  const dimension = typeof size === "number" ? `${size}em` : size
  // 编辑 / 取消链接的参考 SVG 含镂空轮廓，直接走 Symbol，避免字体化后形状发生变化
  const mode = name === "edit" || name === "unlink" ? "symbol" : "font"
  return (
    <span
      className="cw-doc-toolbar-icon inline-flex shrink-0 items-center justify-center leading-none"
      style={{ width: dimension, height: dimension, fontSize: dimension }}
    >
      <CwIcon
        name={DOC_TOOLBAR_ICONFONT_NAMES[name]}
        prefix="icon"
        size={0}
        mode={mode}
        className={mode === "symbol" ? "h-full w-full" : ""}
      />
    </span>
  )
}
