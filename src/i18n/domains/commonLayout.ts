import { createCwDomainI18n } from '../index'

/** 布局 / 容器类通用文案（命名空间：commonLayout） */
const zhCN = {
  shared: {
    close: '关闭',
  },
  glsl: {
    play: '播放',
    pause: '暂停',
    webglUnsupported: 'WebGL不支持',
    shaderCompileFailed: '着色器编译失败',
    programLinkFailed: '程序链接失败',
    unknownError: '未知错误',
  },
  inAppWebLayer: {
    back: '返回上一页',
  },
  performancePanel: {
    title: '性能监控',
    fpsValue: 'FPS: {fps} ({avg} 平均)',
    whiteScreenValue: '白屏: {value} ({duration})',
    networkValue: '网络: {ms}',
    memoryValue: '内存: {mb} ({usage})',
    pageLoadValue: '加载: {ms}',
    defaultValue: '{name}: {value}',
    yes: '是',
    no: '否',
  },
  presenceDot: {
    online: '在线',
    offline: '离线',
  },
  secondaryTabs: {
    tablistLabel: '二级 Tab 切换',
  },
  stickyTabs: {
    tablistLabel: '吸顶 Tab 分类',
  },
  tabbar: {
    tabbarLabel: '底部导航',
    badgeLabel: '角标',
  },
  split: {
    dividerLabel: '拖拽分隔条调整面板大小',
  },
  workbenchAiPanel: {
    welcomeSubtitle: '描述你想完成的任务，剩下的交给我',
    welcomeFeature1: '梳理当前项目与文档的进展',
    welcomeFeature2: '基于已有资料起草与改写',
    welcomeFeature3: '检索知识库并给出引用来源',
  },
  pushAside: {
    close: '关闭侧栏',
  },
  sidebarNav: {
    ariaLabel: '侧边栏导航',
  },
}

const en = {
  shared: {
    close: 'Close',
  },
  glsl: {
    play: 'Play',
    pause: 'Pause',
    webglUnsupported: 'WebGL is not supported',
    shaderCompileFailed: 'Shader compilation failed',
    programLinkFailed: 'Program linking failed',
    unknownError: 'Unknown error',
  },
  inAppWebLayer: {
    back: 'Go back',
  },
  performancePanel: {
    title: 'Performance',
    fpsValue: 'FPS: {fps} ({avg} avg)',
    whiteScreenValue: 'White screen: {value} ({duration})',
    networkValue: 'Network: {ms}',
    memoryValue: 'Memory: {mb} ({usage})',
    pageLoadValue: 'Load: {ms}',
    defaultValue: '{name}: {value}',
    yes: 'Yes',
    no: 'No',
  },
  presenceDot: {
    online: 'Online',
    offline: 'Offline',
  },
  secondaryTabs: {
    tablistLabel: 'Secondary tab switcher',
  },
  stickyTabs: {
    tablistLabel: 'Sticky tab categories',
  },
  tabbar: {
    tabbarLabel: 'Bottom navigation',
    badgeLabel: 'Badge',
  },
  split: {
    dividerLabel: 'Drag the divider to resize panels',
  },
  workbenchAiPanel: {
    welcomeSubtitle: 'Describe what you want to finish, and leave the rest to me',
    welcomeFeature1: 'Summarize progress across the current project and documents',
    welcomeFeature2: 'Draft and rewrite from existing materials',
    welcomeFeature3: 'Search the knowledge base with cited sources',
  },
  pushAside: {
    close: 'Close sidebar',
  },
  sidebarNav: {
    ariaLabel: 'Sidebar navigation',
  },
}

export const useCommonLayoutText = createCwDomainI18n('commonLayout', zhCN, en)