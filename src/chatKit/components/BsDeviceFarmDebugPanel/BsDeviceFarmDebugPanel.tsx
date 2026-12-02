import { useEffect, useState } from 'react'
import type {
  DeviceFarmApi,
  DeviceFarmDeviceDetail,
  DeviceFarmDeviceInfo,
} from '@zengchaowu/shared/functions/deviceFarm/createDeviceFarmApi'
import { useCommonDeviceFarmText } from '../../../i18n/domains/commonDeviceFarm'

export interface BsDeviceFarmDebugPanelProps {
  /** 设备农场调用入口（宿主注入平台插件封装） */
  api: DeviceFarmApi
}

/** 设备农场调试面板：探测插件、列设备、读设备信息、发送点击与执行 adb shell */
export default function BsDeviceFarmDebugPanel({ api }: BsDeviceFarmDebugPanelProps) {
  const t = useCommonDeviceFarmText()

  const [loading, setLoading] = useState(false)
  const [available, setAvailable] = useState(false)
  const [backend, setBackend] = useState('none')
  const [devices, setDevices] = useState<DeviceFarmDeviceInfo[]>([])
  const [selectedSerial, setSelectedSerial] = useState('')
  const [deviceInfo, setDeviceInfo] = useState<DeviceFarmDeviceDetail | null>(null)
  const [shellInput, setShellInput] = useState('')
  const [shellOutput, setShellOutput] = useState('')
  const [shellRunning, setShellRunning] = useState(false)
  const [tapX, setTapX] = useState(100)
  const [tapY, setTapY] = useState(100)

  async function refreshAvailability(): Promise<void> {
    setLoading(true)
    try {
      const r = await api.isAvailable()
      setAvailable(r.available)
      setBackend(r.backend)
    } finally {
      setLoading(false)
    }
  }

  async function refreshDevices(): Promise<void> {
    setLoading(true)
    try {
      setDevices(await api.listDevices())
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  async function selectDevice(serial: string): Promise<void> {
    setSelectedSerial(serial)
    setDeviceInfo(null)
    try {
      setDeviceInfo(await api.getDeviceInfo(serial))
    } catch (e) {
      console.error(e)
    }
  }

  async function runShell(): Promise<void> {
    if (!selectedSerial || !shellInput.trim()) return
    setShellRunning(true)
    setShellOutput('')
    try {
      const r = await api.execShell(selectedSerial, shellInput, 30000)
      setShellOutput(`exit=${r.exitCode}\nstdout:\n${r.stdout}\nstderr:\n${r.stderr}`)
    } catch (e) {
      setShellOutput(String(e))
    } finally {
      setShellRunning(false)
    }
  }

  async function sendTap(): Promise<void> {
    if (!selectedSerial) return
    try {
      await api.applyInput(selectedSerial, {
        kind: 'touch',
        touch: { type: 'down', x: tapX, y: tapY, pressure: 1 },
      })
      await api.applyInput(selectedSerial, {
        kind: 'touch',
        touch: { type: 'up', x: tapX, y: tapY, pressure: 0 },
      })
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    void refreshAvailability()
    // 只在挂载时探测一次，与 Vue onMounted 一致
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="device-farm-panel box-border h-full w-full overflow-y-auto bg-[var(--bg-color-container)] p-4">
      <h2 className="m-0 mb-3 text-lg font-semibold text-[var(--text-color-primary)]">
        {t('deviceFarm.title')}
      </h2>

      <section className="mb-4 rounded-lg border border-[var(--border-color)] p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-[var(--text-color-secondary)]">
            {t('deviceFarm.pluginStatus')}
          </span>
          <button
            className="rounded bg-[var(--bg-color-tertiary)] px-3 py-1 text-sm"
            disabled={loading}
            onClick={() => void refreshAvailability()}
          >
            {t('deviceFarm.refresh')}
          </button>
        </div>
        <p className="mt-2 text-sm">
          {t('deviceFarm.available')}:
          <span className={available ? 'text-green-600' : 'text-red-500'}>
            {String(available)}
          </span>
          ｜ {t('deviceFarm.backend')}: <code className="text-xs">{backend}</code>
        </p>
        {available ? null : (
          <p className="mt-1 text-xs text-[var(--text-color-secondary)]">
            {t('deviceFarm.unavailableHint')}
          </p>
        )}
      </section>

      {available ? (
        <section className="mb-4 rounded-lg border border-[var(--border-color)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[var(--text-color-primary)]">
              {t('deviceFarm.deviceList')}
            </span>
            <button
              className="rounded bg-[var(--bg-color-tertiary)] px-3 py-1 text-sm"
              disabled={loading}
              onClick={() => void refreshDevices()}
            >
              {t('deviceFarm.refresh')}
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {devices.map((d) => (
              <li
                key={d.serial}
                className={[
                  'flex cursor-pointer items-center justify-between rounded px-2 py-1 text-sm hover:bg-[var(--bg-color-tertiary)]',
                  selectedSerial === d.serial ? 'bg-[var(--bg-color-tertiary)]' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => void selectDevice(d.serial)}
              >
                <span>
                  {d.model} ({d.serial})
                </span>
                <span className="text-xs text-[var(--text-color-secondary)]">{d.state}</span>
              </li>
            ))}
            {devices.length ? null : (
              <li className="text-sm text-[var(--text-color-secondary)]">
                {t('deviceFarm.noDevices')}
              </li>
            )}
          </ul>
        </section>
      ) : null}

      {deviceInfo ? (
        <section className="mb-4 rounded-lg border border-[var(--border-color)] p-3">
          <h3 className="m-0 mb-2 text-sm font-medium text-[var(--text-color-primary)]">
            {t('deviceFarm.deviceInfo')}
          </h3>
          <dl className="grid grid-cols-2 gap-1 text-xs">
            <dt className="text-[var(--text-color-secondary)]">{t('deviceFarm.model')}</dt>
            <dd>{deviceInfo.model}</dd>
            <dt className="text-[var(--text-color-secondary)]">
              {t('deviceFarm.manufacturer')}
            </dt>
            <dd>{deviceInfo.manufacturer}</dd>
            <dt className="text-[var(--text-color-secondary)]">
              {t('deviceFarm.androidVersion')}
            </dt>
            <dd>{deviceInfo.androidVersion}</dd>
            <dt className="text-[var(--text-color-secondary)]">
              {t('deviceFarm.resolution')}
            </dt>
            <dd>
              {deviceInfo.width}×{deviceInfo.height}
            </dd>
            <dt className="text-[var(--text-color-secondary)]">{t('deviceFarm.dpi')}</dt>
            <dd>{deviceInfo.density}</dd>
          </dl>
        </section>
      ) : null}

      {selectedSerial ? (
        <section className="mb-4 rounded-lg border border-[var(--border-color)] p-3">
          <h3 className="m-0 mb-2 text-sm font-medium text-[var(--text-color-primary)]">
            {t('deviceFarm.inputControl')}
          </h3>
          <div className="flex items-center gap-2 text-sm">
            <label>X</label>
            <input
              type="number"
              className="w-20 rounded border px-2 py-1"
              value={tapX}
              onChange={(e) => setTapX(Number(e.target.value))}
            />
            <label>Y</label>
            <input
              type="number"
              className="w-20 rounded border px-2 py-1"
              value={tapY}
              onChange={(e) => setTapY(Number(e.target.value))}
            />
            <button
              className="rounded bg-[var(--bg-color-tertiary)] px-3 py-1"
              onClick={() => void sendTap()}
            >
              {t('deviceFarm.tap')}
            </button>
          </div>
        </section>
      ) : null}

      {selectedSerial ? (
        <section className="rounded-lg border border-[var(--border-color)] p-3">
          <h3 className="m-0 mb-2 text-sm font-medium text-[var(--text-color-primary)]">
            {t('deviceFarm.shellExec')}
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={t('deviceFarm.shellPlaceholder')}
              className="flex-1 rounded border px-2 py-1 text-sm"
              value={shellInput}
              onChange={(e) => setShellInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runShell()
              }}
            />
            <button
              className="rounded bg-[var(--bg-color-tertiary)] px-3 py-1 text-sm"
              disabled={shellRunning}
              onClick={() => void runShell()}
            >
              {t('deviceFarm.exec')}
            </button>
          </div>
          {shellOutput ? (
            <pre className="mt-2 max-h-40 overflow-auto rounded bg-[var(--bg-color-tertiary)] p-2 text-xs">
              {shellOutput}
            </pre>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}