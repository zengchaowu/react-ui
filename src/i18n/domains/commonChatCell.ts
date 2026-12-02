/** 聊天消息渲染文案：消息气泡、消息列表、消息列、多选与引用。 */
import type { I18nTranslation } from "@zengchaowu/shared/reactive/createReactiveI18n";
import { createCwDomainI18n } from "../index";

export const zhCN: I18nTranslation = {
  inlineClip: {
    previewImage: "预览 {name}",
  },
  cell: {
    inlineAttachmentsTitle: "{count} 个附件，点击查看",
    inlineAttachmentsAria: "查看本条消息附件列表",
    peerProfileAria: "查看 {name} 的资料",
    peerExpandAria: "展开 {name} 的消息",
    peerCollapseAria: "折叠 {name} 的消息",
  },
  bubbles: {
    fileFallback: "文件",
    planningNextMoves: "正在规划下一步",
  },
  upload: {
    failed: "发送失败",
    sending: "发送中",
    preparing: "正在准备上传…",
    storageProgress: "本机已传 {percent}% · 正在写入对象存储…",
    storage: "正在写入对象存储…",
    uploadingPercent: "上传中 {percent}%",
    uploading: "上传中…",
    downloadingPercent: "下载中 {percent}%",
    downloading: "下载中…",
  },
  file: {
    showInFolder: "在文件夹中显示",
    download: "下载",
  },
  media: {
    noPreview: "暂无预览",
    videoThumbnailAlt: "视频缩略图",
  },
  voice: {
    play: "播放语音",
    pause: "暂停语音",
    uploading: "上传中",
    uploadFailed: "上传失败",
    playBlocked: "无法播放语音，请检查媒体音量",
    playFailed: "语音文件播放失败",
    playFailedDetail: "语音文件播放失败：{detail}",
  },
  sticker: {
    alt: "表情",
  },
  ownEdit: {
    placeholder: "编辑消息",
  },
  columnHeader: {
    cancel: "取消",
    selectedCount: "已选 {count} 条",
    selectAll: "全选",
    unselectAll: "全不选",
    memberCount: "{count} 人",
    online: "在线",
    offline: "离线",
    conversationSettings: "会话设置",
  },
  multiSelect: {
    ariaLabel: "多选操作",
  },
  quote: {
    missing: "引用内容不存在",
    ariaLabel: "引用 {name}",
    dismiss: "取消引用",
  },
  readonlyList: {
    quoteTargetMissing: "原消息不在当前列表中",
    noDownloadUrl: "暂无可下载链接",
  },
  fileChange: {
    open: "打开",
    openInEditorTitle: "在编辑器中打开",
    unchangedLines: "… {count} 行未变更 …",
    noLineChanges: "无行变更",
  },
};

export const en: I18nTranslation = {
  inlineClip: {
    previewImage: "Preview {name}",
  },
  cell: {
    inlineAttachmentsTitle: "{count} attachments, click to view",
    inlineAttachmentsAria: "View this message's attachments",
    peerProfileAria: "View {name}'s profile",
    peerExpandAria: "Expand {name}'s messages",
    peerCollapseAria: "Collapse {name}'s messages",
  },
  bubbles: {
    fileFallback: "File",
    planningNextMoves: "Planning next moves",
  },
  upload: {
    failed: "Failed to send",
    sending: "Sending",
    preparing: "Preparing upload…",
    storageProgress: "Uploaded {percent}% locally · Writing to object storage…",
    storage: "Writing to object storage…",
    uploadingPercent: "Uploading {percent}%",
    uploading: "Uploading…",
    downloadingPercent: "Downloading {percent}%",
    downloading: "Downloading…",
  },
  file: {
    showInFolder: "Show in folder",
    download: "Download",
  },
  media: {
    noPreview: "No preview",
    videoThumbnailAlt: "Video thumbnail",
  },
  voice: {
    play: "Play voice message",
    pause: "Pause voice message",
    uploading: "Uploading",
    uploadFailed: "Upload failed",
    playBlocked: "Unable to play voice message. Please check the media volume",
    playFailed: "Failed to play voice message",
    playFailedDetail: "Failed to play voice message: {detail}",
  },
  sticker: {
    alt: "Sticker",
  },
  ownEdit: {
    placeholder: "Edit message",
  },
  columnHeader: {
    cancel: "Cancel",
    selectedCount: "{count} selected",
    selectAll: "Select all",
    unselectAll: "Unselect all",
    memberCount: "{count} members",
    online: "Online",
    offline: "Offline",
    conversationSettings: "Conversation settings",
  },
  multiSelect: {
    ariaLabel: "Multi-select actions",
  },
  quote: {
    missing: "Quoted content unavailable",
    ariaLabel: "Quote {name}",
    dismiss: "Cancel quote",
  },
  readonlyList: {
    quoteTargetMissing: "The original message is not in the current list",
    noDownloadUrl: "No download link available",
  },
  fileChange: {
    open: "Open",
    openInEditorTitle: "Open in editor",
    unchangedLines: "… {count} unchanged lines …",
    noLineChanges: "No line changes",
  },
};

export const useCommonChatCellText = createCwDomainI18n("commonChatCell", zhCN, en);
