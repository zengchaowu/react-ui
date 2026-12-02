import { CwButton } from '../CwButton'
import CwImagePreview from '../CwImagePreview/CwImagePreview'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'

export interface BsAiChatShareImageDialogProps {
  imageUrl: string
  /** 正在执行分享动作（显示按钮 loading） */
  sharing?: boolean
  /** 关闭预览 */
  onClose?: () => void
  /** 打开分享面板（微信好友 / 朋友圈 / 保存相册 / 其他应用） */
  onShare?: () => void
}

/** 分享图片全屏预览内容 */
export default function BsAiChatShareImageDialog({
  imageUrl,
  sharing = false,
  onClose,
  onShare,
}: BsAiChatShareImageDialogProps) {
  const t = useAiChatUserText()

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        onClose?.()
      }}
    >
      <div className="min-h-0 flex-1 overflow-hidden px-2 pb-2 pt-14">
        <CwImagePreview
          src={imageUrl}
          alt={t('aiChatUser.share.imageAlt')}
          enableWheelZoom
          allowDragWhenNotScaled
        />
      </div>
      <div
        className="flex shrink-0 items-center justify-center gap-3 px-4 pt-2"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
      >
        <CwButton
          type="primary"
          size="medium"
          loading={sharing}
          onClick={() => onShare?.()}
        >
          {t('aiChatUser.share.action')}
        </CwButton>
      </div>
      <button
        type="button"
        className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white"
        aria-label={t('aiChatUser.share.close')}
        onClick={() => onClose?.()}
      >
        <span className="text-lg leading-none">×</span>
      </button>
    </div>
  )
}