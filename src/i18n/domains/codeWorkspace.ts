/** 代码工作台文案：文件树、编辑器、Git、终端、项目绑定等 BsCodeWorkspace* / BsProject* 组件（与 vue-ui 同名域逐 key 对齐）。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  bindLocalBanner: {
    hint: '请先选择工作目录',
    pickFolder: '选择工作目录',
  },
  chatTabs: {
    tablistLabel: '对话标签',
    aiReplying: 'AI 响应中',
    empty: '无对话',
    history: '历史对话',
    untitled: '对话',
    historyEmpty: '暂无历史',
    create: '新建对话',
  },
  editorTabs: {
    tablistLabel: '编辑器标签',
  },
  fileTree: {
    title: '文件',
    bindHint: '请先选择工作目录',
    empty: '暂无文件',
  },
  gitDiff: {
    overviewLabel: '变更快速定位',
    added: '新增',
    deleted: '删除',
    modified: '修改',
    jumpToChange: '跳转到第 {index} 处变更',
  },
  gitGraph: {
    collapse: '折叠 Graph',
    expand: '展开 Graph',
    switchRepo: '切换仓库（当前 {label}）',
    switchBranch: '切换分支（当前 {branch}）',
    empty: '暂无提交记录。',
    noMessage: '(无提交说明)',
    recentOnly: '仅显示最近提交',
  },
  gitPanel: {
    changes: '更改',
    refresh: '刷新',
  },
  mainRegion: {
    bottomPlaceholder: '底栏（终端等，即将支持）',
  },
  sidebarViewTabs: {
    view: '视图',
    files: '文件',
    search: '搜索',
    sourceControl: '源代码管理',
  },
  projectRoom: {
    ariaLabel: '项目虚拟房间',
    hint: '点击地面移动 · 点击椅子坐下',
  },
  roomLayout: {
    chat: '聊天',
  },
  search: {
    title: '搜索',
    queryPlaceholder: '关键词 / 正则',
    queryLabel: '仓库搜索关键词',
    globPlaceholder: '文件过滤，如 *.{ts,vue}',
    globLabel: '仓库搜索 glob',
    searching: '搜索中…',
    submit: '搜索',
    scopeHint: 'Ctrl+Shift+F · 仅本机已绑定目录',
    empty: '无命中',
    hitCount: '{count} 条',
    truncated: '（已截断）',
    idleHint: '在项目内搜索源码',
  },
  settings: {
    regionLabel: '设置',
    searchPlaceholder: '搜索设置',
    searchLabel: '搜索设置',
    categoriesLabel: '设置分类',
    noMatch: '未找到匹配的设置',
    open: '打开',
  },
  leadAgentPicker: {
    empty: '会话内暂无 AI 智能体成员',
    emptyHint: '请先将 AI 智能体邀请进项目群，再指定为负责人',
    clear: '清除负责人',
  },
  machineBinding: {
    local: '本机',
  },
  layout: {
    room: '房间',
  },
  mention: {
    self: '我',
  },
  terminal: {
    defaultTitle: '终端',
    spawnFailed: '无法启动终端',
    exited: '进程已退出',
    exitedWithCode: '进程已退出，代码 {code}',
  },
  permissionGuide: {
    cameraTitle: '需要相机权限',
    cameraReason: '拍摄照片需要相机权限。请在系统设置中允许「相机」后再试。',
    microphoneTitle: '需要麦克风权限',
    microphoneReason:
      '语音输入和语音通话需要麦克风权限。请在系统设置中允许「麦克风」后再试。',
    notificationsTitle: '需要通知权限',
    notificationsReason:
      '开启通知后才能及时收到消息提醒。请在系统设置中允许「通知」后再试。',
    cancel: '取消',
    goToSettings: '去设置',
    openSettingsFailed: '无法打开系统设置，请手动到「设置 → 应用 → 权限」中开启',
  },
  fileOps: {
    unsavedTitle: '未保存的更改',
    unsavedMessage: '「{name}」有未保存的更改，关闭后将丢失。确定关闭？',
    close: '关闭',
    cancel: '取消',
    menu: {
      reveal: '在资源管理器中显示',
      cut: '剪切',
      copy: '复制',
      paste: '粘贴',
      rename: '重命名',
      delete: '删除',
    },
    deleteDirectoryTitle: '删除文件夹',
    deleteFileTitle: '删除文件',
    deleteDirectoryMessage: '确定删除文件夹「{name}」及其全部内容？此操作不可撤销。',
    deleteFileMessage: '确定删除「{name}」？此操作不可撤销。',
    listFailed: '无法列出本地文件',
    fsOpUnsupported: '当前环境不支持文件操作',
    noWorkspaceRoot: '未绑定工作目录',
    revealUnsupported: '当前环境不支持在资源管理器中显示',
    revealFailed: '无法显示文件',
    pasteInvalidTarget: '无法粘贴到该位置',
    invalidName: '无效名称',
  },
  searchMessage: {
    emptyQuery: '请输入搜索关键词',
    bindProject: '请先绑定本机项目目录',
    noRoot: '未找到本机项目根路径',
    needLatestDesktop: '请使用最新桌面端（需内置检索）',
    failed: '检索失败',
  },
  gitMessages: {
    invalidPath: '无效路径',
    noWorkspace: '未绑定工作目录',
    needDesktopDiscard: '请使用最新桌面端（需内置 Discard 支持）',
    discardFailed: '丢弃失败',
    noFilesToOperate: '没有可操作的文件',
    needDesktopStage: '请使用最新桌面端（需内置 Stage 支持）',
    stageFailed: '操作失败',
    needDesktopBranch: '请使用最新桌面端（需内置分支切换支持）',
    loadingBranches: '加载分支…',
    branchesLoadFailed: '读取分支失败或没有可切换的分支',
    noBranchesToSwitch: '没有可切换的分支',
    checkoutFailed: '切换分支失败',
    commitsLoadFailed: '读取提交历史失败',
    noReposToSwitch: '没有可切换的仓库',
    openFile: '打开文件',
    revealInExplorer: '在资源管理器中显示',
    revealUnsupported: '当前环境不支持在资源管理器中显示',
    revealFailed: '无法显示文件',
    deleteFile: '删除文件',
    discardStaged: '丢弃暂存的更改',
    discardChanges: '丢弃更改',
    confirmDeleteUntracked: '确定要删除未跟踪文件「{name}」吗？此操作不可撤销。',
    confirmDiscardChanges: '确定要丢弃「{name}」的更改吗？此操作不可撤销。',
    delete: '删除',
    discard: '丢弃',
    cancel: '取消',
    workingTree: '工作区',
    needDesktopDiff: '请使用最新桌面端（需内置 Git Diff 支持）',
    diffLoadFailed: '读取 diff 失败',
    needDesktopGit: '请使用最新桌面端（需内置 Git 支持）',
    statusLoadFailed: '读取 Git 状态失败',
  },
}

export const en: I18nTranslation = {
  bindLocalBanner: {
    hint: 'Please select a workspace folder first',
    pickFolder: 'Select Folder',
  },
  chatTabs: {
    tablistLabel: 'Conversation tabs',
    aiReplying: 'AI is responding',
    empty: 'No conversations',
    history: 'Conversation history',
    untitled: 'Conversation',
    historyEmpty: 'No history',
    create: 'New conversation',
  },
  editorTabs: {
    tablistLabel: 'Editor tabs',
  },
  fileTree: {
    title: 'Files',
    bindHint: 'Please select a workspace folder first',
    empty: 'No files',
  },
  gitDiff: {
    overviewLabel: 'Change quick navigation',
    added: 'Added',
    deleted: 'Deleted',
    modified: 'Modified',
    jumpToChange: 'Jump to change {index}',
  },
  gitGraph: {
    collapse: 'Collapse Graph',
    expand: 'Expand Graph',
    switchRepo: 'Switch repository (current: {label})',
    switchBranch: 'Switch branch (current: {branch})',
    empty: 'No commits yet.',
    noMessage: '(no commit message)',
    recentOnly: 'Showing recent commits only',
  },
  gitPanel: {
    changes: 'Changes',
    refresh: 'Refresh',
  },
  mainRegion: {
    bottomPlaceholder: 'Bottom panel (terminal, coming soon)',
  },
  sidebarViewTabs: {
    view: 'View',
    files: 'Files',
    search: 'Search',
    sourceControl: 'Source Control',
  },
  projectRoom: {
    ariaLabel: 'Project virtual room',
    hint: 'Click the floor to move · Click a chair to sit',
  },
  roomLayout: {
    chat: 'Chat',
  },
  search: {
    title: 'Search',
    queryPlaceholder: 'Keyword / regex',
    queryLabel: 'Repository search keyword',
    globPlaceholder: 'File filter, e.g. *.{ts,vue}',
    globLabel: 'Repository search glob',
    searching: 'Searching…',
    submit: 'Search',
    scopeHint: 'Ctrl+Shift+F · Local bound folders only',
    empty: 'No matches',
    hitCount: '{count} results',
    truncated: ' (truncated)',
    idleHint: 'Search source code in the project',
  },
  settings: {
    regionLabel: 'Settings',
    searchPlaceholder: 'Search settings',
    searchLabel: 'Search settings',
    categoriesLabel: 'Setting categories',
    noMatch: 'No matching settings',
    open: 'Open',
  },
  leadAgentPicker: {
    empty: 'No AI agent members in this conversation',
    emptyHint:
      'Invite an AI agent to the project group first, then assign it as the lead',
    clear: 'Clear lead',
  },
  machineBinding: {
    local: 'Local',
  },
  layout: {
    room: 'Room',
  },
  mention: {
    self: 'Me',
  },
  terminal: {
    defaultTitle: 'Terminal',
    spawnFailed: 'Failed to start the terminal',
    exited: 'Process exited',
    exitedWithCode: 'Process exited with code {code}',
  },
  permissionGuide: {
    cameraTitle: 'Camera permission required',
    cameraReason:
      'Taking photos requires camera permission. Please allow Camera in system settings and try again.',
    microphoneTitle: 'Microphone permission required',
    microphoneReason:
      'Voice input and calls require microphone permission. Please allow Microphone in system settings and try again.',
    notificationsTitle: 'Notification permission required',
    notificationsReason:
      'Enable notifications to receive message alerts. Please allow Notifications in system settings and try again.',
    cancel: 'Cancel',
    goToSettings: 'Open Settings',
    openSettingsFailed:
      'Unable to open system settings. Please enable it manually in Settings → Apps → Permissions.',
  },
  fileOps: {
    unsavedTitle: 'Unsaved changes',
    unsavedMessage:
      '“{name}” has unsaved changes that will be lost if you close it. Close anyway?',
    close: 'Close',
    cancel: 'Cancel',
    menu: {
      reveal: 'Reveal in File Explorer',
      cut: 'Cut',
      copy: 'Copy',
      paste: 'Paste',
      rename: 'Rename',
      delete: 'Delete',
    },
    deleteDirectoryTitle: 'Delete folder',
    deleteFileTitle: 'Delete file',
    deleteDirectoryMessage:
      'Delete the folder “{name}” and all of its contents? This cannot be undone.',
    deleteFileMessage: 'Delete “{name}”? This cannot be undone.',
    listFailed: 'Unable to list local files',
    fsOpUnsupported: 'File operations are not supported in this environment',
    noWorkspaceRoot: 'No workspace folder bound',
    revealUnsupported:
      'Revealing in File Explorer is not supported in this environment',
    revealFailed: 'Unable to reveal the file',
    pasteInvalidTarget: 'Cannot paste into this location',
    invalidName: 'Invalid name',
  },
  searchMessage: {
    emptyQuery: 'Please enter a search keyword',
    bindProject: 'Please bind a local project folder first',
    noRoot: 'Local project root path not found',
    needLatestDesktop:
      'Please use the latest desktop app (repository search required)',
    failed: 'Search failed',
  },
  gitMessages: {
    invalidPath: 'Invalid path',
    noWorkspace: 'No workspace folder bound',
    needDesktopDiscard:
      'Please use the latest desktop app (Discard support required)',
    discardFailed: 'Discard failed',
    noFilesToOperate: 'No files to operate on',
    needDesktopStage:
      'Please use the latest desktop app (Stage support required)',
    stageFailed: 'Operation failed',
    needDesktopBranch:
      'Please use the latest desktop app (branch switching support required)',
    loadingBranches: 'Loading branches…',
    branchesLoadFailed: 'Failed to read branches, or no switchable branch',
    noBranchesToSwitch: 'No switchable branches',
    checkoutFailed: 'Failed to switch branch',
    commitsLoadFailed: 'Failed to read commit history',
    noReposToSwitch: 'No switchable repositories',
    openFile: 'Open File',
    revealInExplorer: 'Reveal in File Explorer',
    revealUnsupported:
      'Revealing in File Explorer is not supported in this environment',
    revealFailed: 'Unable to reveal the file',
    deleteFile: 'Delete File',
    discardStaged: 'Discard Staged Changes',
    discardChanges: 'Discard Changes',
    confirmDeleteUntracked:
      'Delete untracked file "{name}"? This action cannot be undone.',
    confirmDiscardChanges:
      'Discard changes in "{name}"? This action cannot be undone.',
    delete: 'Delete',
    discard: 'Discard',
    cancel: 'Cancel',
    workingTree: 'Working Tree',
    needDesktopDiff:
      'Please use the latest desktop app (Git Diff support required)',
    diffLoadFailed: 'Failed to read diff',
    needDesktopGit: 'Please use the latest desktop app (Git support required)',
    statusLoadFailed: 'Failed to read Git status',
  },
}

export const useCodeWorkspaceText = createCwDomainI18n('codeWorkspace', zhCN, en)