/** chatKit 组合式函数文案：发送管线、会话控制、账号设置、语音、分享图等（与 vue-ui 同名域逐 key 对齐）。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  narrowPage: {
    back: '返回',
  },
  common: {
    cancel: '取消',
    delete: '删除',
  },
  musicMiniPlayer: {
    openLabel: '打开朝夕音乐',
  },
  upload: {
    unsupportedAttachment: '仅支持图片或视频附件',
    missingResourceUrl: '上传成功但未返回资源地址',
    invalidVoiceDuration: '语音时长无效',
  },
  voiceCall: {
    unavailable: '语音通话暂不可用',
  },
  session: {
    emptyDelete: '没有可删除的会话',
    newChat: '新对话',
  },
  sessionList: {
    untitled: '新对话',
    renameTitle: '重命名会话',
    renamed: '已重命名',
    pinned: '已置顶',
    unpinned: '已取消置顶',
    deleteTitle: '删除会话',
    deleteConfirm: '确定删除该会话？删除后无法恢复。',
    batchDeleteConfirm: '确定删除选中的 {count} 个会话？删除后无法恢复。',
  },
  chatProfiles: {
    me: '我',
    conversationFallbackName: '聊天',
  },
  forward: {
    unavailable: '该消息暂无法转发',
    sent: '已转发',
    noneForwardable: '所选消息均无法转发',
    skipped: '已跳过 {count} 条无法转发的消息',
    mergeUnavailable: '无法合并转发',
    merged: '已合并转发',
    mergedCount: '已合并转发 {count} 条消息',
    forwarded: '已逐条转发',
    forwardedCount: '已逐条转发 {count} 条消息',
  },
  voice: {
    unsupportedDevice: '当前设备不支持麦克风录音',
    insecureContext: '语音输入需要在 HTTPS 或 localhost 下使用',
    startFailed: '无法启动语音识别',
    permissionDenied: '未获得麦克风权限',
    transcribing: '正在转写…',
    tooShort: '说话时间太短',
    unsupportedVoiceMessage: '当前浏览器不支持语音消息',
    cannotSendVoiceMessage: '暂无法发送语音消息',
    recordFailed: '语音录制失败',
  },
  send: {
    selectModel: '请选择模型',
    voiceEmpty: '未识别到语音内容',
    voiceRecognizeFailed: '语音识别失败',
    voiceUploadFailed: '语音上传失败',
    waitReplyFinished: '请等待当前回复结束后重试',
    failed: '发送失败',
    imageOnly: '图片',
  },
  ownMessageEdit: {
    noConversation: '未选择会话',
    loginRequired: '请先登录',
    messageMissing: '原消息已不在当前会话',
    cannotDeleteFollowing: '无法删除后续消息，请确认你是会话管理员',
  },
  imChannel: {
    projectFallbackTitle: '项目',
  },
  newConversation: {
    selectAgentTitle: '选择 Agent',
    startConversationTitle: '发起会话',
    startGroupTitle: '发起多人聊天',
    selectAgentRequired: '请选择 Agent',
    peerInputRequired: '请输入对方用户 ID 或手机号',
  },
  projectChatTabs: {
    headerFallbackTitle: '项目聊天室',
    tabFallbackTitle: '对话',
  },
  inlineAttachments: {
    title: '消息附件',
  },
  download: {
    complete: '下载完成',
    open: '打开',
  },
  chatView: {
    selectConversationFirst: '请先选择会话',
    noConversationSelected: '未选择会话',
    localCopyTooLarge: '文件超过 10MB，未保存本地副本，请重新选择文件发送',
    localCopyMissing: '本地文件副本已不存在，请重新选择文件发送',
    uploadStillFailing: '上传仍然失败，请检查网络后重试',
    conversationListOffline: '网络异常，已保留本地会话列表',
    attachmentCaptionRequired: '发送附件时请填写消息正文',
    loginRequired: '请先登录',
    captureNotReady: '截图尚未接入',
    noDownloadLink: '暂无可下载链接',
    deleteOthersForbidden: '只能删除自己的消息；会话管理员可删除他人消息',
    deleteMessageTitle: '删除消息',
    deleteAction: '删除',
    cancelAction: '取消',
    removedLocally: '已从本地移除',
    deletedCount: '已删除 {count} 条',
    markReadFailed: '标记已读失败，未读数以服务器为准',
    loadEarlierFailed: '加载更早消息失败',
    messagesOffline: '网络异常，已显示本地消息',
    aiReplyStopped: '已停止本轮回复',
    socketDisconnected: '长连接未连接，无法重试',
  },
  carrierOneTap: {
    unsupported: '当前环境不支持本机号登录',
    missingToken: '未获取到本机号凭证',
    loginFailed: '本机号登录失败，请改用短信验证码',
  },
  shareCard: {
    messageNotFound: '没有找到这条消息，无法生成截图',
    emptyQuestion: '朝夕 AI 对话',
    scanHint: '扫码查看完整对话',
    generatedBy: '由 {appName} 生成',
  },
  account: {
    loggedIn: '已登录',
    notLoggedIn: '未登录',
    notBound: '未绑定',
    bound: '已绑定',
    missingUser: '无法上传：缺少用户信息',
    avatarUpdated: '头像已更新',
    avatarUpdateFailed: '头像更新失败',
    changePhone: '更换手机号',
    bindPhone: '绑定手机号',
    bindWechat: '绑定微信',
    rebindWechat: '重新绑定微信',
    logoutConfirm: '确定要退出登录吗？',
    logoutTitle: '退出登录',
    logoutAction: '退出',
    logoutSuccess: '已退出登录',
    closeAccountConfirm:
      '注销后无法恢复。手机号和微信会解绑，这个账号不能再登录。钱包仍有余额时无法注销；剩余积分会一并停用。',
    closeAccountTitle: '注销账号',
    closeAccountAction: '注销',
    closeAccountSuccess: '账号已注销',
    closeAccountFailed: '注销失败',
    cancel: '取消',
  },
}

export const en: I18nTranslation = {
  narrowPage: {
    back: 'Back',
  },
  common: {
    cancel: 'Cancel',
    delete: 'Delete',
  },
  musicMiniPlayer: {
    openLabel: 'Open Zhaoxi Music',
  },
  upload: {
    unsupportedAttachment: 'Only image or video attachments are supported',
    missingResourceUrl: 'Upload succeeded but no resource URL was returned',
    invalidVoiceDuration: 'Invalid voice duration',
  },
  voiceCall: {
    unavailable: 'Voice call is temporarily unavailable',
  },
  session: {
    emptyDelete: 'No conversations to delete',
    newChat: 'New chat',
  },
  sessionList: {
    untitled: 'New chat',
    renameTitle: 'Rename conversation',
    renamed: 'Renamed',
    pinned: 'Pinned',
    unpinned: 'Unpinned',
    deleteTitle: 'Delete conversation',
    deleteConfirm: "Delete this conversation? This can't be undone.",
    batchDeleteConfirm:
      "Delete the {count} selected conversations? This can't be undone.",
  },
  chatProfiles: {
    me: 'Me',
    conversationFallbackName: 'Chat',
  },
  forward: {
    unavailable: 'This message cannot be forwarded right now',
    sent: 'Forwarded',
    noneForwardable: 'None of the selected messages can be forwarded',
    skipped: 'Skipped {count} message(s) that cannot be forwarded',
    mergeUnavailable: 'Unable to forward as a merged chat',
    merged: 'Forwarded as a merged chat',
    mergedCount: 'Forwarded {count} messages as a merged chat',
    forwarded: 'Forwarded separately',
    forwardedCount: 'Forwarded {count} messages separately',
  },
  voice: {
    unsupportedDevice: "This device doesn't support microphone recording",
    insecureContext: 'Voice input requires HTTPS or localhost',
    startFailed: "Couldn't start speech recognition",
    permissionDenied: 'Microphone permission denied',
    transcribing: 'Transcribing…',
    tooShort: 'Recording too short',
    unsupportedVoiceMessage: "This browser doesn't support voice messages",
    cannotSendVoiceMessage: 'Voice messages cannot be sent right now',
    recordFailed: 'Voice recording failed',
  },
  send: {
    selectModel: 'Please select a model',
    voiceEmpty: 'No speech detected',
    voiceRecognizeFailed: 'Speech recognition failed',
    voiceUploadFailed: 'Voice upload failed',
    waitReplyFinished:
      'Please wait for the current reply to finish and try again',
    failed: 'Failed to send',
    imageOnly: 'Image',
  },
  ownMessageEdit: {
    noConversation: 'No conversation selected',
    loginRequired: 'Please sign in first',
    messageMissing: 'The original message is no longer in this conversation',
    cannotDeleteFollowing:
      'Unable to delete the following messages. Please confirm you are a conversation admin.',
  },
  imChannel: {
    projectFallbackTitle: 'Project',
  },
  newConversation: {
    selectAgentTitle: 'Select an Agent',
    startConversationTitle: 'Start a conversation',
    startGroupTitle: 'Start a group chat',
    selectAgentRequired: 'Please select an Agent',
    peerInputRequired: 'Enter the other user ID or phone number',
  },
  projectChatTabs: {
    headerFallbackTitle: 'Project chat',
    tabFallbackTitle: 'Chat',
  },
  inlineAttachments: {
    title: 'Message attachments',
  },
  download: {
    complete: 'Download complete',
    open: 'Open',
  },
  chatView: {
    selectConversationFirst: 'Please select a conversation first',
    noConversationSelected: 'No conversation selected',
    localCopyTooLarge:
      'The file exceeds 10MB, so no local copy was kept. Please select it again.',
    localCopyMissing:
      'The local copy of this file no longer exists. Please select it again.',
    uploadStillFailing: 'Upload still failed. Please check your network and retry.',
    conversationListOffline:
      'Network error. The locally cached conversation list is shown.',
    attachmentCaptionRequired: 'Please enter a message when sending attachments',
    loginRequired: 'Please sign in first',
    captureNotReady: 'Screenshot capture is not available yet',
    noDownloadLink: 'No download link available',
    deleteOthersForbidden:
      'You can only delete your own messages; conversation admins can delete messages from others',
    deleteMessageTitle: 'Delete message',
    deleteAction: 'Delete',
    cancelAction: 'Cancel',
    removedLocally: 'Removed locally',
    deletedCount: '{count} message(s) deleted',
    markReadFailed:
      'Failed to mark as read. Unread counts follow the server.',
    loadEarlierFailed: 'Failed to load earlier messages',
    messagesOffline: 'Network error. Cached messages are shown.',
    aiReplyStopped: 'Stopped this reply',
    socketDisconnected: 'Realtime connection is offline, cannot retry',
  },
  carrierOneTap: {
    unsupported: 'Local phone number login is not supported in this environment',
    missingToken: 'Failed to obtain the local phone number credential',
    loginFailed:
      'Local phone number login failed. Please use an SMS verification code instead.',
  },
  shareCard: {
    messageNotFound:
      'Could not find this message, unable to generate a screenshot',
    emptyQuestion: 'Zhaoxi AI Chat',
    scanHint: 'Scan to view the full conversation',
    generatedBy: 'Generated by {appName}',
  },
  account: {
    loggedIn: 'Signed in',
    notLoggedIn: 'Not signed in',
    notBound: 'Not linked',
    bound: 'Linked',
    missingUser: 'Cannot upload: missing user info',
    avatarUpdated: 'Avatar updated',
    avatarUpdateFailed: 'Failed to update avatar',
    changePhone: 'Change phone number',
    bindPhone: 'Link phone number',
    bindWechat: 'Link WeChat',
    rebindWechat: 'Re-link WeChat',
    logoutConfirm: 'Are you sure you want to log out?',
    logoutTitle: 'Log out',
    logoutAction: 'Log out',
    logoutSuccess: 'Logged out',
    closeAccountConfirm:
      'This cannot be undone. Your phone number and WeChat will be unlinked and this account cannot log in again. You cannot close the account while your wallet has a balance; remaining points will be deactivated.',
    closeAccountTitle: 'Close account',
    closeAccountAction: 'Close account',
    closeAccountSuccess: 'Account closed',
    closeAccountFailed: 'Failed to close account',
    cancel: 'Cancel',
  },
}

export const useCommonChatKitText = createCwDomainI18n('commonChatKit', zhCN, en)