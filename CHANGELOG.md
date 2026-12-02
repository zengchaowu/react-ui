# @zengchaowu/react-ui CHANGELOG

## 0.7.0 (待发布)

### Sentry / uni 壳桥接改为运行时注入，去掉变量说明符绕过编译的临时方案

此前 `chatKit/lib/observability/sentry.ts` 与 `chatKit/lib/uniShellBridge.ts` 用变量说明符 +
`import(/* @vite-ignore */ ...)` 绕开 TS / Rollup 的静态解析（因为 `package.json` 没声明
`@sentry/react`、`zcw-uniapp-bridge`），行为与 Vue 版不一致且问题被隐藏。现与 `@zengchaowu/vue-ui@2.7.0` 对齐：

- Sentry SDK：宿主通过 `configureChatObservabilityRuntime({ loadSentrySdk })` 注入（React 侧通常是 `() => import('@sentry/react')`），未注入则不做远端上报。
- uni 壳桥接：宿主通过 `configureCapacitorRuntime({ loadUniBridge })` 注入，未注入时 `loadUniShellBridge()` 抛「未启用」。

组件库不再 import 上述任何包，`package.json` 不需要声明对应 peer；升级步骤与 Vue 版一致（见
`packages/vue-ui/CHANGELOG.md` 的 2.7.0 一节）。

## 0.6.0 (2026-12-02)

### 组件目录与 `@zengchaowu/vue-ui` 全量对齐（`check:component-parity` → 355 = 355）

补齐 Chat 壳 / 消息 / 会话视图 / 登录 / 联系人 / 福利中心 / 红包 / 转账 / 钱包 / 通话 / 远程协助 / 会话管理域，
`vue=355 / react=355` 双向一致（`Cw|Tp|Page|Bs` 全前缀）。本轮以新增为主，仅替换了两处早期重复实现。

新增组件（41 个，均可从子路径 `@zengchaowu/react-ui/<Name>` 引用）：

- **Chat 壳**：`CwChatShellCachedRouterView` / `CwChatShellDesktopDownloadEntry` / `CwChatMobileNavBar` /
  `CwChatMobileSubPage` / `CwChatElectronWindowTitleBar`、`CwChatOverlayStackShell` / `CwChatOverlayFlowListHeader`
  （`CwChatShell*` 其余 7 个经由既有 `CwChatShell` barrel 导出）。
- **消息 / 输入**：`CwChatMessageColumn` / `CwChatMessageColumnHeader` / `CwChatMessageComposerArea` /
  `CwChatMessageMultiSelectActionBar` / `CwChatMessageInlineAttachmentsReadonlyDialog`、
  `CwChatReadonlyMessageBubbleList` / `CwChatDialogReadonlyMessagesBody` / `CwChatForwardBundleDetailDialog`、
  `CwChatForwardConversationPickerDialog` / `CwChatForwardConversationPickerRow`、`CwChatNewConversationDialog`、
  `CwChatConversationHistoryPanel` / `CwChatConversationHistoryFilterFields`、`CwMessageAttachmentGridCell`、
  `CwChatObservabilityBoundary`、`CwChatMarkdownMermaidBlock`（静态依赖 `mermaid`，按 AGENTS 5.6 只走子路径）。
- **会话视图**：`CwChatViewConversationListPanel` / `CwChatViewConversationListSlot` /
  `CwChatViewAgentPickerDialogContent` / `CwChatViewMemberPickerDialogContent` /
  `CwChatViewMobileMessagesShell` / `CwChatViewMobileMessageColumn`。
- **登录 / 联系人 / 成员**：`CwLoginDialogContent` / `CwLoginDialogMobileStack`、`BsContactsMemberPickerDialog` /
  `BsContactsMemberAddDialog` / `BsContactsViewContactRow` / `BsContactsViewIndexBar`、`CwMemberGridCell`。
- **页面**：`PageChatConversationBackgroundView` / `HistoryView` / `InviteMembersView` / `ManageView` /
  `NameEditView` / `ProjectLeadPickerView`、`PageChatShellEmbedView`、`PageWelfareView`。

第二批（20 个，Chat IM 业务域）：

- **红包**：`BsChatRedEnvelopeClaimList` / `DetailPanel` / `OpenPanel` / `OpenSealShape` / `SendNav` / `SendPanel`。
- **转账 / 钱包**：`BsChatTransferMemberPickerPanel` / `BsChatTransferSendPanel`、`BsChatWalletPayPasswordSetupStackPane`、
  `BsChatWalletSendFlowHost`。
- **通话 / 远程协助**：`BsChatImCallOverlay`、`BsChatImRemoteAssistOverlay`、`BsRemoteAssistTargetMachineSheetContent`、
  `BsRemoteAssistTypeSheetContent`。
- **会话管理**：`BsConversationManageSheet`、`BsConversationManageSettingsBody`；`PageChatConversationManageView`
  改为按 Vue 结构装配管理面板（`mobilePageNav` + 成员列表 / 名称编辑 / 聊天背景 / 项目负责人子页）。
- **其它**：`BsChatStandaloneAppLayout`、`BsElectronAppUpdateFloater`、`BsImPeerProfileDialog`、
  `BsProjectLeadAgentPickerDialogContent`。

配套内部能力（`src/chatKit/**`，不对外导出，与 `vue-ui` 同路径结构）：

- `constants/`：默认头像、输入框工具栏文案、合并转发文案、红包图标。
- `lib/`：`chatDownloadByUrl`（含文件气泡下载进度订阅 `useFileMessageDownloadProgress`）、
  `chatInlineAttachmentDownload`、`chatRevealLocalFile`、`chatAttachmentPreviewMenu`、
  `chatInlineAttachmentDisplay`、`observability`、`markdown/useMermaidDiagram`、`copyTextWithChatFeedback`、
  `conversationManageSheetDeps`、`navigateToChatConversation`（in-app / 宿主路由 / window.location 三级回退）、
  `openChatConversationWithPeer`、`openImPeerProfileDialog`。
- `hooks/`：`useChatLayoutViewport`（+ `ChatLayoutViewportProvider`）、`useChatLayoutBelowMdMedia`、
  `useChatMessageColumnModel`、`useChatMessageMultiSelect`、`useChatComposerVoiceInput`、
  `useAiChatVoiceInput`、`useConversationInviteMembersPicker`、`welfareRuntime` 等；第二批新增
  `wallet/{useRedEnvelopeDetailViewModel,useRedEnvelopeOpenPanelModel,useRedEnvelopeSendPanelForm,useWalletSendFlowPayPassword}`、
  `imCall/{imCallRuntimeConfig,useImCallSession,useImRemoteAssistSession,imRemoteAssistControl}`、
  `conversation/{useConversationManageSheet,useConversationManageSheetPanes}`。
- `chatIm` 文案域补齐到与 Vue 全量一致（142 个 key：通话、远程协助、红包、转账、会话管理、应用更新、用户资料）。

文案域新增 `commonChat` / `commonChatCell` / `commonChatShell` / `commonForm` / `sharedChat` / `sharedTool` /
`sharedUi`，与 Vue 逐 key 对齐；`commonChatKit` 补语音录制 5 个 key，`commonOverlay` 补 `login` 命名空间。

修复与清理：

- `CwExcelEditor` 补齐 `collab` / `remoteSelections` 消费：协同模式下撤销 / 重做交给宿主 `UndoManager`，
  远端选区按当前工作表过滤后交给内核，`BsYjsSheetEditor` 协同撤销与远端选区生效（0.5.0 已知差异已消除）。
- 删除早期重复实现（`CwChatShell/*.tsx` 7 个扁平文件、`CwLoginDialog/CwLoginDialogContent.tsx` 与
  `CwLoginDialog/CwLoginDialogMobileStack.tsx`），旧路径改为 re-export 新实现，行为统一到带 i18n 的版本。

已知差异：

- `CwChatShellCachedRouterView` 只渲染 `children`，页面缓存需宿主自行实现（React 无 `KeepAlive` 等价物）。
- `CwChatMarkdownMermaidBlock` 静态依赖 `mermaid`，按 AGENTS 5.6 只从子路径暴露，不进根入口。
- 通话 / 远程协助只移植到状态层：`useImCallSession` / `useImRemoteAssistSession` 负责状态机、动作与时长，
  Socket 信令绑定、WebRTC 建连、屏幕采集与 `RTCDataChannel` 控制通道需宿主通过
  `updateImCallSession` / `setImCallLocalStream` / `setImCallRemoteStream` / `configureImRemoteAssistHandlers`
  等接口注入（Vue 侧内置在 composable 内）。
- `BsConversationManageSheet` 的项目负责人选择统一走 push 子页（`PageChatConversationProjectLeadPickerView`）；
  Vue 在非移动端用 `BsProjectLeadAgentPickerDialogContent` 弹 Dialog，React 侧不区分宿主形态。
  成员资料弹层已按 Vue 移植命令式 `openImPeerProfileDialog`（含管理员移除成员），默认行为一致。

## 0.5.0 (2026-12-02)

### 公共导出与 `@zengchaowu/vue-ui` 对齐（`vueOnly = 0`）

按「Vue ⊆ React」约定补齐根入口：`node scripts/check-export-parity.mjs` 的 `vueOnly` 已从 352 收敛到 **0**
（`vue=2021 / react=2479`）。本轮为纯新增，既有导出名、props 契约、行为均未改动。

新增模块分组：

- **AiChat 域**：`BsAiChatBindPhoneDialog` / `BindWechatDialog` / `SessionRenameDialog` / `ShareImageDialog` /
  `PointsRechargeDialog` / `WalletRechargeDialog` / `RecordsDialog` / `WelfareDialog` / `WelfareCheckinDialog` /
  `SystemSettingsDialog` / `VoiceCallOverlay`、`BsAiChatMainPanel` / `ComposerArea` / `SessionListPanel` /
  `ModelSelectPage` / `ModelSettingsPage` / `ModelSettingsSheetBody`、`CwChatMessageListArea`、
  `PageAiChatView` / `PageAiChatShareView` / `PageFridaStoreView`；
  hooks：`useAiChatComposerAttachments` / `useAiChatMessageActions` / `useAiChatMessageSpeech` /
  `useAiChatPointsRechargeDialog` / `useAiChatWalletRechargeDialog` / `useAiChatAttachSheet` /
  `useAiChatComposerVoice` / `useAiChatSessionListActions` / `useAiChatSystemSettingsAbout` / `useAiChatViewSidebar` /
  `useBindPhoneForm` / `useWechatBindFlow`；命令式：`openAiChatRecordsDialog` / `openAiChatSystemSettingsOverlay` /
  `openAiChatModelSettingsSheet` / `showAiChatBindPhoneDialog` 等。
- **CodeWorkspace 域**：19 个 `useCodeWorkspace*` hook（文件树 / 编辑器标签 / 搜索 / FsWatch / Git 全家桶 / 终端 /
  侧栏 / 窗口标题）、`BsCodeWorkspace*` 15 个组件、`BsYjsDocumentEditor` / `BsYjsSheetEditor`、
  `BsFileTreeNodeLabel`、`BsDistributeAppFormDialog`、`BsProjectMachineBindingRow`、`layoutRegistry`
  （`registerLayout` / `getLayout` / `listLayouts` / `resolveLayoutComponent`）、
  `createUseNativePermissionGuide`、`useCwChatAttachmentPreview`、electron 窗口标题工具。
- **游戏 / 牌桌**：`BsPlayingCard`、`BsCardHandRow`、`BsBetChip*`、`BsGame*`（13 个）、`BsMachine*`（8 个）。
- **其余 Cw\***：`CwSoundToggle`、`CwPresenceDot`、`CwMediaCard`、`CwMediaMiniPlayer`、`CwTemplateCard`、
  `CwWorkAiResultCard`、`CwDocVersionList`、`CwFloatingEntry`、`CwPageDesigner` 家族。

配套改动：

- 文案域新增 `commonChatKit` / `codeWorkspace` / `game` / `commonDisplay` / `commonDevtool` / `workAi` /
  `commonFloatingEntry` / `commonDocEditor` / `commonOverlay` / `chatIm`，`common` 域与 Vue 全量对齐。
- `assets/tokens/tokens.css` 与 Vue 同步（补齐游戏 / 牌桌 / 结算等 287 个 token）。
- 新增可选 peer `@zengchaowu/page-dsl`（`CwPageDesigner` 画布 DSL 运行时），未安装不影响其它组件。
- `scripts/check-export-parity.mjs` 支持 `scripts/export-parity-allowlist.json`：仅收录 React 侧没有同名对应物的
  条目（Vue `Ref` 对象、Vue 命令式宿主组件、运行时重依赖只走子路径的 3D 组件），每条必须写明原因。

已知差异：

- `BsCodeWorkspaceProjectRoomThree` 静态依赖 `@zengchaowu/ui-shared-3d`，按 AGENTS 5.6 只从子路径
  `@zengchaowu/react-ui/BsCodeWorkspaceProjectRoomThree` 暴露，不进根入口。
- `CwExcelEditor` 尚未消费协同相关 props（`BsYjsSheetEditor` 的协同撤销 / 远端选区需该实现补齐后生效）。

## 0.4.0 (2026-12-02)

### 编辑器 / 可视化内核二次拆包（使用方需按需安装）

`@zengchaowu/ui-shared-editor` 原先把 CodeMirror、monaco-editor、cherry-markdown 三套内核写在同一个
`dependencies`，`@zengchaowu/ui-shared-visual` 同样把 mermaid 与 leaflet 绑在一起。现在按能力拆成四个子包，
原包只保留 CodeMirror 内核：

| 原路径 | 新路径 | 该子包带进来的重依赖 |
| --- | --- | --- |
| `@zengchaowu/ui-shared-editor/monaco` | `@zengchaowu/ui-shared-editor-monaco/monaco` | `monaco-editor` |
| `@zengchaowu/ui-shared-editor/cherry-markdown` | `@zengchaowu/ui-shared-editor-cherry/cherry-markdown` | `cherry-markdown` |
| `@zengchaowu/ui-shared-visual/leaflet` | `@zengchaowu/ui-shared-map/leaflet` | `leaflet` |

`@zengchaowu/ui-shared-visual` 已废弃，工作区中已删除，不再发版。

升级步骤：

1. `pnpm add @zengchaowu/ui-shared-editor@^0.1.3`：`TpCodeEditor` 等 CodeMirror 组件必需。
2. 用到 `TpMonacoEditor` 再装 `@zengchaowu/ui-shared-editor-monaco`。
3. 用到 `TpCherryMarkdown` 再装 `@zengchaowu/ui-shared-editor-cherry`。
4. 用到 `TpLeaflet` 再装 `@zengchaowu/ui-shared-map`。
5. 从 `package.json` 删掉 `@zengchaowu/ui-shared-visual`，执行 `pnpm install` + `pnpm prune`。

四个子包都声明为可选 peer，未安装不会让 `pnpm install` 报错，但对应用例会加载失败，请按上面第 2–4 条补齐。

## 0.3.1 (2026-12-02)

### `CwPdfEditor` 编辑内核拆包（使用方需按需安装）

`@zengchaowu/ui-shared-pdf` 从 0.1.4 起只保留预览（`pdfjs-dist`），`pdf-lib` 写回内核迁移到新包
`@zengchaowu/ui-shared-pdf-edit`。组件自身行为不变（编辑能力一直由宿主注入 `exportPdf`），
但直接引用过旧路径的使用方需要改：

```diff
- import { pdfDocumentToArrayBuffer } from "@zengchaowu/ui-shared-pdf/CwPdfEditor/pdfEdit"
+ import { pdfDocumentToArrayBuffer } from "@zengchaowu/ui-shared-pdf-edit/CwPdfEditor/pdfEdit"
```

升级步骤：

1. `pnpm add @zengchaowu/ui-shared-pdf@^0.1.4`（预览必需）。
2. 需要编辑 / 导出时再 `pnpm add @zengchaowu/ui-shared-pdf-edit`。
3. 升级后执行 `pnpm prune`，清掉旧 lockfile 残留的 `pdf-lib` 虚拟目录。

只用预览时不要装 `ui-shared-pdf-edit`，`pnpm why pdf-lib` 为空、`node_modules` 中无 `pdf-lib` / `@pdf-lib/*`。

## 0.3.0 (2026-12-02)

- **破坏性**：`CwPdfEditor` 不再内置 pdf-lib 写回管线，导出改为宿主注入 `exportPdf`：

  ```tsx
  import { pdfDocumentToArrayBuffer } from '@zengchaowu/ui-shared-pdf/CwPdfEditor/pdfEdit'

  <CwPdfEditor ref={editorRef} exportPdf={pdfDocumentToArrayBuffer} />
  ```

  `@zengchaowu/react-ui/CwPdfEditor` 也不再导出 `pdfDocumentToArrayBuffer`，需要导出时从
  `@zengchaowu/ui-shared-pdf/CwPdfEditor/pdfEdit` 引入。只做预览的项目无需改动，产物里不会再出现 pdf-lib。

## 0.2.1 (2026-12-02)

- 修复 `CwInfiniteLoopScroll`（`snap-to-page` 模式，如全屏图片预览）从末页往下一页拖时拖不动、松手不吸附：
  - 手势期间不再做循环跳转。跳转是整体平移一份副本，渲染窗口随之换代，按下的节点被卸载；浏览器在触摸目标被移除后会停止派发
    `touchmove` / `touchend`（`document` / `window` 也收不到），手势就地冻结。跳转改由松手后的吸附帧 / 惯性帧完成，仍会归一到中间副本。
  - 手势期间钉住手指按着的那一项：只多渲染 1 项，虚拟化对其余项照常生效；多指交替连续拖拽越过缓冲区也不会丢事件。
  - `touchend` 只在没有剩余触点时才结束手势；多指交替（抬起一指、另一指继续滑）时把拖拽基线换到剩余手指，不再中途吸附。

## 0.2.0 (2026-12-02)

- **破坏性**：`CwPdfEditor`、`CwPptEditor`、`CwDocxEditor`、`CwExcelEditor` 不再从根入口导出，改用子路径：

  ```ts
  import { CwPdfEditor } from '@zengchaowu/react-ui/CwPdfEditor'
  import { CwPptEditor } from '@zengchaowu/react-ui/CwPptEditor'
  import { CwDocxEditor } from '@zengchaowu/react-ui/CwDocxEditor'
  import { CwExcelEditor } from '@zengchaowu/react-ui/CwExcelEditor'
  ```

  原因：运行时依赖是 optional peer `@zengchaowu/ui-shared-pdf` / `@zengchaowu/ui-shared-office`，
  按 `AGENTS.md` 5.6：带三方运行时依赖的组件只走子路径。子路径导出仍在，只是不再出现在根 barrel 里。
- 库构建新增 build-only 入口 `src/office-entries.ts`（同 `tp-entries.ts`），保证四个编辑器的 chunk 仍产出。

## 0.1.13 (2026-12-01)

- `@zengchaowu/shared` 依赖从 `workspace:*`（发布成精确 5.2.103）改成 `workspace:^5.2.103`。

## 0.1.12 (2026-12-01)

- `@zengchaowu/ui-shared` 依赖提到 `workspace:^0.1.8`：0.1.7 的 optional peer 里还留着 `@tiptap/core` / `@tiptap/pm`，
  使用方会被装进 27 个 tiptap 包（约 3.4MB）。0.1.8 已删除这两个 peer。

## 0.1.11 (2026-12-01)

- TipTap 的 React 适配器改引新包 `@zengchaowu/ui-shared-rich-text-react`（`@tiptap/react` 从
  `ui-shared-rich-text` 拆出）。原因：`@tiptap/react` 把 `react` 声明为必装 peer，留在 rich-text 的
  `dependencies` 里会让**纯 Vue 项目**也装上 react（实测 90 余个包）。
- `TpTipTapEditor`、`CwMessageInput` 及其 `extensions/*` 共 10 个文件改说明符，组件行为不变。
- 子包 peer 从 `workspace:*`（发布成精确版本）改成 `workspace:^0.1.x`，使用方升级子包后不会再被
  判为不满足 peer 而重复安装。

## 0.1.10 (2026-12-01)

- 修复 `TpSkiaCanvas` 产物里的 `import('skia-canvas')` 被解析成本机绝对路径
  （`C:/Users/.../node_modules/.pnpm/skia-canvas@.../lib/browser.js`）导致消费方构建失败：
  `vite.config.ts` 把 `skia-canvas` 加入 `manualExternals`，产物保持裸说明符，与 `@zengchaowu/vue-ui` 一致。
- 0.1.9 的依赖清理内容不变，升级请直接用 0.1.10。

## 0.1.9 (2026-12-01)

### 破坏性变更：dependencies 只留 core，重依赖改由子包承载

0.1.8 把重库全写在 `dependencies` 里（35 个：`@codemirror/*`、`@tiptap/*`、`three`、`monaco-editor`、
`cherry-markdown`、`leaflet`、`jszip`、`mtx-decompressor`、`pdfjs-dist`、`pdf-lib`、`highlight.js`、`xlsx` 等），
装 react-ui 就等于装全套。0.1.9 起这些库一律**不再出现在 react-ui 的 `dependencies` / `peerDependencies`**，
源码改为从对应子包入口引入：

| 原直接依赖 | 现在归属 | react-ui 内引入方式 |
| --- | --- | --- |
| `three`、`three/examples/jsm/*` | `@zengchaowu/ui-shared-3d` | `/three`、`/three-gltf-loader`、`/three-orbit-controls`、`/three-css2d-renderer` |
| `@codemirror/*`、`@lezer/highlight` | `@zengchaowu/ui-shared-editor` | `/codemirror-*`、`/lezer-highlight` |
| `monaco-editor` | `@zengchaowu/ui-shared-editor` | `/monaco` |
| `cherry-markdown`（含 css） | `@zengchaowu/ui-shared-editor` | `/cherry-markdown`（css 由子包入口引入，组件内不再 import） |
| `highlight.js` | `@zengchaowu/ui-shared-editor` | `/highlight-js` |
| `@tiptap/core`、`@tiptap/pm`、`@tiptap/react`、`starter-kit`、`extension-*` | `@zengchaowu/ui-shared-rich-text` | `/core`、`/pm-model`、`/pm-view`、`/react`、`/starter-kit`、`/extension-image`、`/extension-placeholder` |
| `jszip`、`mtx-decompressor` | `@zengchaowu/ui-shared-office` | `/jszip`、`/mtx-decompressor` |
| `pdfjs-dist`、`pdf-lib` | `@zengchaowu/ui-shared-pdf` | `/CwPdfEditor/pdfDocument` |
| `leaflet` | `@zengchaowu/ui-shared-visual` | `/leaflet` |
| `xlsx` | 使用方自行安装（react-ui 固定 external、不声明） | `import('xlsx')` 保持 external |
| `gsap` | 仅 `devDependencies`（`TpGsap` 的类型引用） | 使用方按需自行安装 |

### 现在的依赖声明

```
dependencies   : @zengchaowu/shared、@zengchaowu/ui-shared
peerDependencies: react、react-dom
                  @zengchaowu/ui-shared-{3d,editor,office,pdf,rich-text,visual}（optional: true）
```

`docx-preview`、`pptx-preview`、`marked`、`sortablejs`、`emoji-datasource*` 已无任何引用，直接移除。

### 使用方升级步骤

1. 用到 3D（`TpThreeJs`、`TpHeroScene`）安装 `@zengchaowu/ui-shared-3d`。
2. 用到代码编辑器（`TpCodeEditor`、`TpCodeMergeView`、`TpCodePreview`）或 `TpMonacoEditor`、`TpCherryMarkdown` 安装 `@zengchaowu/ui-shared-editor`。
3. 用到富文本（`TpTipTapEditor`、`CwMessageInput`）安装 `@zengchaowu/ui-shared-rich-text`（React 侧入口 `/react` 需要 `react` / `react-dom`，react-ui 本身已声明）。
4. 用到 Office（`CwDocxEditor`、`CwPptEditor`、`CwExcelEditor`）安装 `@zengchaowu/ui-shared-office`，并自行安装 `xlsx`（`CwExcelEditor` 读写沿用使用方版本）。
5. 用到 PDF（`CwPdfEditor`）安装 `@zengchaowu/ui-shared-pdf`；用到地图（`TpLeaflet`）安装 `@zengchaowu/ui-shared-visual`。
   子包均为 optional peer，不装不影响其它组件。