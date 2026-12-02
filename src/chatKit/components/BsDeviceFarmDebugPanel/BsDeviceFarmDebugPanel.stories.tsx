import type { Meta, StoryObj } from '@storybook/react'
import type {
  DeviceFarmApi,
  DeviceFarmDeviceInfo,
} from '@zengchaowu/shared/functions/deviceFarm/createDeviceFarmApi'
import BsDeviceFarmDebugPanel from './BsDeviceFarmDebugPanel'

const devices: DeviceFarmDeviceInfo[] = [
  { serial: 'emulator-5554', model: 'Pixel 7', state: 'device' },
  { serial: 'R58M40XXXXX', model: 'Galaxy S23', state: 'offline' },
]

/** 可用设备农场：点「刷新」列出设备与执行 shell 都返回固定 mock 结果 */
const availableApi: DeviceFarmApi = {
  async isAvailable() {
    return { available: true, backend: 'adb' }
  },
  async listDevices() {
    return devices
  },
  async getDeviceInfo(serial) {
    return {
      serial,
      model: 'Pixel 7',
      manufacturer: 'Google',
      androidVersion: '14',
      width: 1080,
      height: 2400,
      density: 420,
    }
  },
  async applyInput() {},
  async execShell(_serial, command) {
    return { exitCode: 0, stdout: `$ ${command}\nPixel 7`, stderr: '' }
  },
}

/** 不可用设备农场（Web / Electron 等无原生插件平台） */
const unavailableApi: DeviceFarmApi = {
  async isAvailable() {
    return { available: false, backend: 'none' }
  },
  async listDevices() {
    return []
  },
  async getDeviceInfo() {
    throw new Error('device-farm not available on this platform')
  },
  async applyInput() {
    throw new Error('device-farm not available on this platform')
  },
  async execShell() {
    throw new Error('device-farm not available on this platform')
  },
}

const meta: Meta<typeof BsDeviceFarmDebugPanel> = {
  title: '1. Components/Chat/BsDeviceFarmDebugPanel',
  component: BsDeviceFarmDebugPanel,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '设备农场调试面板：宿主注入 `api`（原生插件封装），面板负责插件可用性探测、设备列表、设备信息、点击注入与 adb shell 执行。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    api: { control: false },
  },
  args: {
    api: availableApi,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Available: Story = {}

export const Unavailable: Story = {
  args: { api: unavailableApi },
}