/** 桌面端（Electron）更新文案：检查、下载、安装与整包引导。 */
import type { I18nTranslation } from '@zengchaowu/shared/reactive/createReactiveI18n'
import { createCwDomainI18n } from '../index'

export const zhCN: I18nTranslation = {
  noManifestUrl: '未配置更新清单地址',
  alreadyLatest: '当前已是最新版本',
  fetchingInBackground: '正在后台获取更新，请稍候…',
  updating: '正在更新…',
  mainUpdated: '主程序已更新，即将重启…',
  installerOpening: '正在打开安装程序…',
  versionUnavailable: '当前版本已不可用，请安装官网提供的最新版本。',
  refreshFailed: '界面刷新失败：{reason}，请重启应用生效',
  unknownReason: '未知原因',
  newVersionIncremental: '发现新版本 {version}，将下载增量更新并重启应用以生效。',
  newVersionInstaller:
    '发现新版本 {version}，需通过安装程序更新。确认后将下载安装包并退出本应用以运行安装向导。',
  newVersionUrgentIncremental:
    '发现新版本 {version}（建议尽快更新），将下载增量更新并重启应用以生效。',
  newVersionUrgentInstaller:
    '发现新版本 {version}（建议尽快更新），需通过安装程序更新。确认后将下载安装包并退出以运行安装向导。',
  downloadPackage: '下载安装包',
  later: '稍后',
  downloadingPackage: '正在下载安装包…',
}

const en: I18nTranslation = {
  noManifestUrl: 'Update manifest URL is not configured',
  alreadyLatest: 'You are already on the latest version',
  fetchingInBackground: 'Fetching updates in the background, please wait…',
  updating: 'Updating…',
  mainUpdated: 'The main program has been updated, restarting…',
  installerOpening: 'Opening the installer…',
  versionUnavailable:
    'This version is no longer available. Please install the latest version from the official website.',
  refreshFailed: 'Failed to refresh the interface: {reason}. Restart the app to apply.',
  unknownReason: 'Unknown reason',
  newVersionIncremental:
    'Version {version} is available. An incremental update will be downloaded and the app will restart to apply it.',
  newVersionInstaller:
    'Version {version} is available and requires the installer. The package will be downloaded and the app will exit to run the setup wizard.',
  newVersionUrgentIncremental:
    'Version {version} is available (updating soon is recommended). An incremental update will be downloaded and the app will restart to apply it.',
  newVersionUrgentInstaller:
    'Version {version} is available (updating soon is recommended) and requires the installer. The package will be downloaded and the app will exit to run the setup wizard.',
  downloadPackage: 'Download installer',
  later: 'Later',
  downloadingPackage: 'Downloading the installer…',
}

export const useElectronAppUpdateText = createCwDomainI18n(
  'electronAppUpdate',
  zhCN,
  en,
)