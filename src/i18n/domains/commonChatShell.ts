/** 聊天外壳与输入文案：会话页、输入区、工具栏、导航壳、历史面板。 */
import type { I18nTranslation } from "@zengchaowu/shared/reactive/createReactiveI18n";
import { createCwDomainI18n } from "../index";

export const zhCN: I18nTranslation = {
  common: {
    cancel: "取消",
    confirm: "确定",
    close: "关闭",
    back: "返回",
  },
  chatLayout: {
    pageConfigLoadFailed: "页面配置加载失败",
    pageConfigLoading: "加载页面配置",
  },
  historyFilter: {
    title: "筛选",
    reset: "重置",
    sender: "发送人",
    mention: "@用户",
    time: "时间",
    pickPlaceholder: "点击选择",
    startPlaceholder: "开始：点击选择",
    endPlaceholder: "截止：点击选择",
  },
  historyPanel: {
    tabRecords: "聊天记录",
    tabFile: "文件",
    tabImage: "图片",
    tabLink: "链接",
    searchPlaceholder: "搜索",
    empty: "暂无匹配记录",
  },
  forwardPicker: {
    title: "转发到",
    empty: "暂无可选会话",
    send: "发送",
  },
  conversation: {
    avatarFallback: "会",
  },
  newConversation: {
    peerPlaceholder: "用户 ID 或手机号",
    emptyId: "请输入用户 ID 或手机号",
    self: "不能与自己创建会话",
  },
  observability: {
    title: "页面遇到问题",
    description:
      "已记录错误信息。请尝试刷新；若仍失败请联系支持并提供应用版本。",
    reload: "刷新页面",
  },
  shell: {
    downloadClient: "下载{platform}客户端",
    desktopLabel: "桌面版",
    mine: "我的",
    me: "我",
    connDotPreview: "预览：未连接实时通道",
    checkUpdate: "检查更新",
    productName: "朝夕",
    productNameAi: "朝夕 AI",
    updateTitle: "{productName} 更新",
  },
  microphone: {
    deniedAndroid: "未获得麦克风权限。请在系统「设置 → 应用 → {app} → 权限」中允许「麦克风」，然后重试。",
    deniedIos: "未获得麦克风权限。请在系统「设置 → {app}」中允许「麦克风」，然后重试。",
    deniedHarmony: "未获得麦克风权限。请在系统「设置 → 应用和服务 → {app}」中允许麦克风，然后重试。",
    deniedGeneric: "未获得麦克风权限，请在系统设置中允许应用使用麦克风后重试。",
    deniedBrowser:
      "麦克风权限可能被此前拒绝，浏览器不会再次弹窗。请点击地址栏左侧的锁/站点图标，将麦克风设为「允许」后刷新页面；或在系统设置中检查麦克风权限。",
    unsupported: "当前设备不支持麦克风访问",
  },
  agentPicker: {
    empty: "暂无可用 Agent",
    noBio: "暂无简介",
    viewBio: "查看简介",
  },
  conversationList: {
    empty: "暂无会话",
    loginHint: "登录后查看会话",
    title: "聊天",
    ariaLabel: "会话列表",
    newConversation: "新建会话",
    byPeerInput: "输入账号",
    groupChat: "多人聊天",
    pinned: "置顶",
    muted: "消息免打扰",
  },
  memberPicker: {
    emptyMessage: "暂无联系人且无可用 AI Agent，无法发起会话",
    empty: "暂无联系人且无可用 AI Agent",
  },
  messageColumn: {
    multiSelect: "多选",
    conversation: "会话",
    selectedCount: "已选 {count} 项",
    deselectAll: "取消全选",
    selectAll: "全选",
    more: "更多",
  },
  composer: {
    attachment: "附件",
    addAttachment: "添加附件",
    stopReply: "停止回复",
    send: "发送",
  },
  attachment: {
    remove: "移除",
    removeImage: "移除图片",
    image: "图片",
    previewImage: "预览 {name}",
    preview: "预览 {name}",
    previewAttachment: "预览附件 {name}",
    download: "下载",
  },
  mention: {
    viewProfile: "查看 {name} 的资料",
  },
  member: {
    addMember: "添加成员",
    lead: "项目负责人 {name}",
    view: "查看 {name}",
    member: "成员",
    cancelLead: "取消负责",
    setLead: "设为负责人",
    add: "添加",
    leadBadge: "负责",
  },
};

export const en: I18nTranslation = {
  common: {
    cancel: "Cancel",
    confirm: "OK",
    close: "Close",
    back: "Back",
  },
  chatLayout: {
    pageConfigLoadFailed: "Failed to load page config",
    pageConfigLoading: "Loading page config",
  },
  historyFilter: {
    title: "Filter",
    reset: "Reset",
    sender: "Sender",
    mention: "@Mentions",
    time: "Time",
    pickPlaceholder: "Click to select",
    startPlaceholder: "Start: click to select",
    endPlaceholder: "End: click to select",
  },
  historyPanel: {
    tabRecords: "Chats",
    tabFile: "Files",
    tabImage: "Images",
    tabLink: "Links",
    searchPlaceholder: "Search",
    empty: "No matching records",
  },
  forwardPicker: {
    title: "Forward to",
    empty: "No conversations available",
    send: "Send",
  },
  conversation: {
    avatarFallback: "?",
  },
  newConversation: {
    peerPlaceholder: "User ID or phone number",
    emptyId: "Please enter a user ID or phone number",
    self: "Cannot create a conversation with yourself",
  },
  observability: {
    title: "Something went wrong on this page",
    description:
      "The error has been recorded. Try refreshing; if it still fails, contact support and provide the app version.",
    reload: "Refresh page",
  },
  shell: {
    downloadClient: "Download {platform} client",
    desktopLabel: "Desktop",
    mine: "Me",
    me: "Me",
    connDotPreview: "Preview: realtime channel disconnected",
    checkUpdate: "Check for updates",
    productName: "Zhaoxi",
    productNameAi: "Zhaoxi AI",
    updateTitle: "{productName} update",
  },
  microphone: {
    deniedAndroid:
      "No microphone permission. Allow Microphone for {app} in Settings → Apps → {app} → Permissions and try again.",
    deniedIos:
      "No microphone permission. Allow Microphone for {app} in Settings and try again.",
    deniedHarmony:
      "No microphone permission. Allow Microphone for {app} in Settings → Apps & services and try again.",
    deniedGeneric:
      "No microphone permission. Allow the app to use the microphone in system settings and try again.",
    deniedBrowser:
      "Microphone access may have been denied earlier, so the browser will not ask again. Select the lock/site icon left of the address bar, set Microphone to Allow, then reload the page; or check microphone permission in system settings.",
    unsupported: "This device does not support microphone access",
  },
  agentPicker: {
    empty: "No agents available",
    noBio: "No description",
    viewBio: "View description",
  },
  conversationList: {
    empty: "No conversations",
    loginHint: "Sign in to view conversations",
    title: "Chats",
    ariaLabel: "Conversation list",
    newConversation: "New conversation",
    byPeerInput: "Enter account",
    groupChat: "Group chat",
    pinned: "Pinned",
    muted: "Muted",
  },
  memberPicker: {
    emptyMessage:
      "No contacts or AI agents available, cannot start a conversation",
    empty: "No contacts or AI agents available",
  },
  messageColumn: {
    multiSelect: "Multi-select",
    conversation: "Conversation",
    selectedCount: "{count} selected",
    deselectAll: "Deselect all",
    selectAll: "Select all",
    more: "More",
  },
  composer: {
    attachment: "Attachment",
    addAttachment: "Add attachment",
    stopReply: "Stop replying",
    send: "Send",
  },
  attachment: {
    remove: "Remove",
    removeImage: "Remove image",
    image: "Image",
    previewImage: "Preview {name}",
    preview: "Preview {name}",
    previewAttachment: "Preview attachment {name}",
    download: "Download",
  },
  mention: {
    viewProfile: "View {name}'s profile",
  },
  member: {
    addMember: "Add member",
    lead: "Owner {name}",
    view: "View {name}",
    member: "Member",
    cancelLead: "Remove owner",
    setLead: "Set as owner",
    add: "Add",
    leadBadge: "Owner",
  },
};

export const useCommonChatShellText = createCwDomainI18n("commonChatShell", zhCN, en);
