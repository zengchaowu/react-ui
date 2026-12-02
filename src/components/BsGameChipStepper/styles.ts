/** 筹码步进器的 Tailwind class 契约；主题色由机台容器覆盖 --gms-* 变量 */
export const gameChipStepperBase = {
  root: 'flex shrink-0 items-center gap-[0.15rem] rounded-[0.35rem] border border-[var(--gms-border)] bg-[var(--gms-bg)] p-[0.1rem]',
  step: 'h-[1.6rem] w-[1.6rem] cursor-pointer rounded-[0.25rem] border border-[var(--gms-step-border)] bg-[var(--gms-step-bg)] text-[0.95rem] font-extrabold leading-none text-[var(--gms-fg)] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-45',
  value:
    'w-[2.5rem] flex-none overflow-hidden whitespace-nowrap text-center text-[0.9rem] font-extrabold text-[var(--gms-accent)]',
} as const