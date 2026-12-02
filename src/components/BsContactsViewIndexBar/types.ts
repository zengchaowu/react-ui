import type { ContactIndexBarLetter } from '@zengchaowu/shared/functions/im/imContactIndexLetter'

export interface BsContactsViewIndexBarProps {
  activeLetters: ReadonlySet<ContactIndexBarLetter>
  activeLetter?: ContactIndexBarLetter | null
  /** 添加成员等窄侧栏场景 */
  density?: 'default' | 'compact'
  /** 等价 Vue `@select` */
  onSelect?: (letter: ContactIndexBarLetter) => void
}