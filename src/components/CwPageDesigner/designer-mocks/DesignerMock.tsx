import type { DesignerMockBlock } from '@zengchaowu/page-dsl'

export interface DesignerMockProps {
  blocks: DesignerMockBlock[]
}

/**
 * DesignerMock —— 设计器占位块里的示意层渲染器。
 *
 * 输入是一组声明式区块（来自 page-dsl 的 DesignerPreviewSpec.mock），输出纯装饰的示意图。
 * 不绑定任何业务数据、不响应交互，只用于「这个组件长什么样」的预览。
 */
export function DesignerMock({ blocks }: DesignerMockProps) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      {blocks.map((block, index) => {
        if (block.kind === 'title') {
          return (
            <div key={index} className="text-xs font-medium text-[var(--text-color-primary)]">
              {block.text}
            </div>
          )
        }

        if (block.kind === 'line') {
          return (
            <div
              key={index}
              className={['h-2 rounded-full bg-[var(--fill-color-secondary)]', block.width]
                .filter(Boolean)
                .join(' ')}
            />
          )
        }

        if (block.kind === 'row') {
          return (
            <div
              key={index}
              className="flex items-center justify-between gap-2 rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 py-1"
            >
              <span className="truncate text-xs text-[var(--text-color-primary)]">
                {block.label}
              </span>
              {block.trailing ? (
                <span className="shrink-0 text-xs text-[var(--text-color-secondary)]">
                  {block.trailing}
                </span>
              ) : null}
            </div>
          )
        }

        if (block.kind === 'input') {
          return (
            <div
              key={index}
              className="rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] px-2 py-1 text-xs text-[var(--text-color-secondary)]"
            >
              {block.placeholder}
            </div>
          )
        }

        if (block.kind === 'chips') {
          return (
            <div key={index} className="flex flex-wrap items-center gap-1.5">
              {(block.items ?? []).map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[var(--border-color)] px-2 py-0.5 text-xs text-[var(--text-color-secondary)]"
                >
                  {item}
                </span>
              ))}
            </div>
          )
        }

        if (block.kind === 'buttons') {
          return (
            <div key={index} className="flex items-center justify-end gap-1.5">
              {(block.items ?? []).map((item, i) => (
                <span
                  key={item}
                  className={[
                    'rounded px-2 py-0.5 text-xs',
                    i === (block.items?.length ?? 0) - 1
                      ? 'bg-[var(--primary-color)] text-[var(--text-color-white)]'
                      : 'border border-[var(--border-color)] text-[var(--text-color-secondary)]',
                  ].join(' ')}
                >
                  {item}
                </span>
              ))}
            </div>
          )
        }

        if (block.kind === 'panel') {
          return (
            <div
              key={index}
              className="rounded-lg border border-dashed border-[var(--border-color)] bg-[var(--bg-color-container)] p-2 shadow-sm"
            >
              <div className="mb-1 text-xs font-medium text-[var(--text-color-primary)]">
                {block.title}
              </div>
              {(block.items ?? []).map((item) => (
                <div
                  key={item}
                  className="truncate rounded px-1 py-0.5 text-xs text-[var(--text-color-secondary)]"
                >
                  {item}
                </div>
              ))}
            </div>
          )
        }

        if (block.kind === 'handles') {
          return (
            <div
              key={index}
              className="relative mx-auto h-16 w-full max-w-[12rem] rounded border border-dashed border-[var(--primary-color)]"
            >
              <span className="absolute -left-1 -top-1 h-2 w-2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -bottom-1 -left-1 h-2 w-2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -bottom-1 -right-1 h-2 w-2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-sm bg-[var(--primary-color)]" />
              <span className="absolute -right-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-sm bg-[var(--primary-color)]" />
            </div>
          )
        }

        if (block.kind === 'icon') {
          return (
            <div
              key={index}
              className="flex h-12 w-12 items-center justify-center rounded border border-[var(--border-color)] text-xl text-[var(--primary-color)]"
            >
              {block.glyph}
            </div>
          )
        }

        if (block.kind === 'envelope') {
          return (
            <div
              key={index}
              className="mx-auto flex h-20 w-full max-w-[10rem] flex-col items-center justify-center gap-1 rounded-lg bg-[var(--danger-color)] text-xs text-[var(--text-color-white)]"
            >
              <span className="text-lg">🧧</span>
              <span>{block.text}</span>
            </div>
          )
        }

        return null
      })}
    </div>
  )
}

export default DesignerMock