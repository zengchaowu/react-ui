/** 声音开关的 Tailwind class 契约；定位与配色由机台容器用 --gst-* 变量提供 */
export const gameSoundToggleBase = {
  root: '[position:var(--gst-position)] top-[var(--gst-top)] left-[var(--gst-left)] z-[var(--gst-z)] grid h-[1.86rem] w-[1.86rem] cursor-pointer place-items-center rounded-full border border-[var(--gst-border)] bg-[var(--gst-bg)] text-[var(--gst-color)] backdrop-blur-[4px]',
  off: 'border-[var(--gst-off-border)] text-[var(--gst-off-color)]',
} as const