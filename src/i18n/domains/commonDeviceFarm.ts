/** 设备农场调试面板文案（与 vue-ui 同名域逐 key 对齐）。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  deviceFarm: {
    title: '设备农场 DeviceFarm',
    pluginStatus: '插件状态',
    refresh: '刷新',
    available: '可用',
    backend: '后端',
    unavailableHint: 'Android 原生壳且环境有可用 adb 时才可用',
    deviceList: '设备列表',
    noDevices: '无设备',
    deviceInfo: '设备信息',
    model: '型号',
    manufacturer: '厂商',
    androidVersion: 'Android',
    resolution: '分辨率',
    dpi: 'DPI',
    inputControl: '输入控制',
    tap: '点击',
    shellExec: 'Shell 执行',
    shellPlaceholder: '如: getprop ro.product.model',
    exec: '执行',
  },
}

export const en: I18nTranslation = {
  deviceFarm: {
    title: 'Device Farm',
    pluginStatus: 'Plugin status',
    refresh: 'Refresh',
    available: 'Available',
    backend: 'Backend',
    unavailableHint: 'Only available on Android native shell with adb installed',
    deviceList: 'Devices',
    noDevices: 'No devices',
    deviceInfo: 'Device info',
    model: 'Model',
    manufacturer: 'Manufacturer',
    androidVersion: 'Android',
    resolution: 'Resolution',
    dpi: 'DPI',
    inputControl: 'Input control',
    tap: 'Tap',
    shellExec: 'Shell execution',
    shellPlaceholder: 'e.g. getprop ro.product.model',
    exec: 'Run',
  },
}

export const useCommonDeviceFarmText = createCwDomainI18n('commonDeviceFarm', zhCN, en, {
  spread: true,
})