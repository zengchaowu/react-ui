import { useState } from 'react'
import {
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { CwIcon } from '../CwIcon/CwIcon'
import { DocToolbarIcon } from './DocToolbarIcon'

export interface BsDocValueMenuProps {
  /** 按钮 title / aria-label */
  title: string
  /** 当前值；null 表示未设置 */
  value: string | null
  /** 可选档位：`value` 写进属性，`label` 是显示文本 */
  options: ReadonlyArray<{ value: string; label: string }>
  /** 未设置时按钮上的文案 */
  defaultLabel: string
  /** 只读或光标不在正文时置灰 */
  disabled?: boolean
  onSelect: (value: string | null) => void
}

/**
 * 工具栏取值下拉（字号 / 行距）。
 *
 * 只负责「当前值展示 + 档位弹层」，写哪个属性由调用方拼命令，
 * 档位本身来自 shared 的预设常量，两端工具栏共用同一份交互。
 */
export function BsDocValueMenu({
  title,
  value,
  options,
  defaultLabel,
  disabled,
  onSelect,
}: BsDocValueMenuProps) {
  const [open, setOpen] = useState(false)

  /** 当前值不在预设里（比如从外部粘贴进来的字号）时直接显示原值 */
  const currentLabel = value ? (options.find((item) => item.value === value)?.label ?? value) : defaultLabel

  function select(next: string | null) {
    setOpen(false)
    onSelect(next)
  }

  return (
    <div className="relative">
      <button
        type="button"
        className={`inline-flex h-7 min-w-10 items-center justify-center gap-1 rounded border-0 bg-transparent px-1.5 text-[length:var(--font-size-body)] leading-none text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent${open ? ' !bg-[var(--bg-color-component-hover)]' : ''}`}
        disabled={disabled}
        title={title}
        aria-label={title}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="whitespace-nowrap">{currentLabel}</span>
        <CwIcon name="common--dir--arrow-down-filled" prefix="icon" size={0.5} />
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-[var(--z-index-sticky)]" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
            <div className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} flex w-24 flex-col gap-1 p-1`}>
              <button
                type="button"
                className={[
                  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                  value
                    ? CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS
                    : `${CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS} text-[var(--brand-color-6)]`,
                ].join(' ')}
                onClick={() => select(null)}
              >
                <span className="flex-1 whitespace-nowrap text-left">{defaultLabel}</span>
                {value ? null : <DocToolbarIcon name="check" className="shrink-0" />}
              </button>
              {options.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={[
                    CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                    item.value === value
                      ? `${CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS} text-[var(--brand-color-6)]`
                      : CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
                  ].join(' ')}
                  onClick={() => select(item.value)}
                >
                  <span className="flex-1 whitespace-nowrap text-left">{item.label}</span>
                  {item.value === value ? <DocToolbarIcon name="check" className="shrink-0" /> : null}
                </button>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

export default BsDocValueMenu
