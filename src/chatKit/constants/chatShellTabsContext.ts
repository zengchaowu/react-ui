/**
 * Vue `CHAT_SHELL_TABS_KEY`（provide / inject key）在 React 的等价物。
 *
 * React 侧用 Context 传递壳层 Tab 配置，这里保留同名导出，
 * 让两端 `/chat` 入口的导出名保持一致。
 */
export { ChatShellTabsContext as CHAT_SHELL_TABS_KEY } from '../../components/PageChatShellEmbedView/PageChatShellEmbedView'