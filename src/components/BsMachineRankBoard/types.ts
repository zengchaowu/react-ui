import type { BsMachineRankBoardBotBetPayload } from '@zengchaowu/ui-shared/components/BsMachineRankBoard/types'

export type * from '@zengchaowu/ui-shared/components/BsMachineRankBoard/types'

/** React 端事件回调（对应 Vue `BsMachineRankBoardEmits`） */
export interface BsMachineRankBoardHandlers {
  /** 有新机器人到点下注；调用方负责播放音效 */
  onBotBet?: (payload: BsMachineRankBoardBotBetPayload) => void
  /** 面板展开状态变化 */
  onOpenChange?: (open: boolean) => void
}