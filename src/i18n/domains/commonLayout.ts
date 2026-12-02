import { createCwDomainI18n } from '../index'

/** 布局 / 容器类通用文案（命名空间：commonLayout） */
const zhCN = {
  shared: {
    close: '关闭',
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
}

const en = {
  shared: {
    close: 'Close',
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
}

export const useCommonLayoutText = createCwDomainI18n('commonLayout', zhCN, en)