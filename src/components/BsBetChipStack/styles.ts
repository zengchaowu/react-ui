/** 下注格金额角标的 Tailwind class 契约 */
export const betChipStackBase = {
  root: 'pointer-events-none absolute inset-0',
  badge:
    'absolute max-w-[88%] overflow-hidden rounded-[0.22rem] bg-[var(--scrim-base)] px-[0.14rem] py-[0.02rem] leading-[1.25] whitespace-nowrap',
  mine: 'top-[0.06rem] right-[0.1rem] text-[0.56rem] font-extrabold text-[var(--warning-color-5)]',
  pool: 'bottom-[0.06rem] left-[0.1rem] text-[0.5rem] not-italic text-[var(--warning-color-3)]',
  mineSm: 'text-[0.68rem]',
  poolSm: 'text-[0.6rem]',
} as const