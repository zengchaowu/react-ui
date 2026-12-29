# @zengchaowu/react-ui CHANGELOG

## 0.8.5 (未发布)

### 新增 `CwChatMarkdownKlineBlock` K 线代码块（与 Vue 端同形）

- 补齐 Vue 端已有的 `CwChatMarkdownKlineBlock`：解析 ```kline / ```candlestick / ```kline-chart
  围栏内容（复用 `@zengchaowu/shared/functions/markdown/klineBlockParser`，不复制解析逻辑），
  用 SVG 绘制蜡烛图（涨红跌绿），悬停展示单根 OHLC，解析失败时回退源码。
- `@zengchaowu/react-ui/chat` 新增 `ChatMarkdownKlineBlock` 导出，并按 Vue 端规则在
  `chatMarkdownCodeBlockExtensions` 注册 kline 匹配器。
- 文案落在 `commonChatKit.kline.*`，中英文与 Vue 端逐 key 对齐；无新增三方依赖。

### `CwFloatingEntry` 支持受控展开（新增能力，向后兼容）

- 新增 `open` 属性与 `onOpenChange` 回调（对应 Vue 端 `open` / `update:open`）；
  不传 `open` 时行为与之前完全一致。
- 内部切换（入口点击 / 标题栏关闭 / Esc）都会回调 `onOpenChange`，受控方只接回调即可。

### 新增 `CwChatProjectRunPanel` 项目进度面板

- 与 Vue 端同形：状态徽标 / 阶段 / 目标 / 当前里程碑 / 写预算与积分预算进度条 /
  待你确认的问题 / 上次汇报与更新时间；纯展示，关闭与刷新由宿主回调注入。
- 文案落在 `commonChatCell.projectRun.*`，中英文同步补齐。

### 新增 `im.report` 阶段汇报卡片

- 与 Vue 端同构：新增 `CwChatReportBlock`（`displayProps`），`CwChatMessageCell` 气泡
  渲染器注册 `im.report`；纯展示无交互。文案新增 `commonChatCell.report.title`。

### 悬浮 IM 入口支持未读数角标

- `CwFloatingEntry` 新增 `badgeCount` 属性（`>0` 渲染 `CwBadge`，`>99` 显示 `99+`）。
- 新增 `useImUnreadTotalBadge`（`@zengchaowu/react-ui/chat`）：与 Vue 版同形，
  会话未读汇总 + Socket `new_message` 刷新 + 兜底轮询，可用 `getSocket` / `getConversations` 注入。

### 新增 `im.choice` 方向确认卡片（破坏性：`AiChatPageActions`）

- 与 Vue 端同构：新增 `CwChatChoiceBlock`（`displayProps` + `onPick`），
  `CwChatMessageCell` / `CwChatMessageList` / `CwChatMessageListArea` /
  `BsAiChatMainPanel` 新增 `onChoicePick` 回调（载荷 `CwChatChoicePickPayload`）。
- `AiChatPageActions` 新增必填 `choicePick(payload)`（破坏性），宿主升级时补一行
  `choicePick: (payload) => sendMessage(payload.text)` 即可。
- 文案新增 `commonChatCell.choice.{confirm,multiSelectHint,freeTextHint}`。

### 彻底移除 TipTap：`TpTipTapEditor` 删除、输入框编辑区改 contentEditable（破坏性）

- 与 Vue 端同构：删除 `TpTipTapEditor`（组件、stories、`tp-entries.ts` 导出、
  `CwPageDesigner/reactMap.ts` 注册项、子路径入口 `@zengchaowu/react-ui/TpTipTapEditor`），
  富文本编辑统一改走 `@zengchaowu/react-ui/BsDocumentEditor`；`sharedTool` 域的 `tipTap` 文案删除。
- `CwMessageInput` 的 TipTap Node 扩展删除，根入口不再导出 `FileRefNode` / `ImageClipNode` /
  `ImMentionNode`；`getEditor()` 返回自研文档内核的编辑句柄。
- `CwAiChatComposer` 编辑区由 `EditorContent` 改为 contentEditable DOM，样式选择器
  `.ProseMirror` 换成 `.cw-im-composer`，props / emits / expose 契约不变。
- `@tiptap/*`、`@zengchaowu/ui-shared-rich-text{,-vue,-react}` 从 optional peer 与
  devDependencies 移除。
- 使用方升级步骤：
  1. 删掉自己 `package.json` 里的 `@tiptap/*` 与 `@zengchaowu/ui-shared-rich-text*`；
  2. `TpTipTapEditor` 换成 `import { BsDocumentEditor } from '@zengchaowu/react-ui/BsDocumentEditor'`，
     `state` 里传 `createDocEditorController(...)` 创建的控制器；
  3. 从 `CwMessageInput` 引入 Node 扩展的代码直接删除即可。
- `CwMessageInput.getEditor()` 返回的句柄改成自研内核形状（破坏性），不再保留 TipTap 形状的
  兼容入口：`commands.focus/blur/setContent/clearContent` → `focus` / `blur` / `setHtml` /
  `setDocument`；`editor.dom` → `root`；`getHTML` / `getText` → `getHtml` / `getPlainText`；
  `on('update' | 'selectionUpdate')` + `off` → `subscribe(listener)`（返回取消订阅函数）；
  `insertContent` → `insertText` / `insertNodes`。草稿自动保存也从监听 `root` 的 DOM `input`
  事件改为订阅内核 `doc` 变化。

### `CwDataTable` 删除 `config.fixedHeader`（破坏性）

- 该字段自「表头与表体同一个滚动容器」改造后已不参与渲染，本次删除，不再保留 `@deprecated`
  兼容字段（与 Vue 端同一份契约）；`uniapp-ui` 的 `CwDataTable` 是另一套实现，仍保留该配置。
- 使用方升级步骤：删掉 `config.fixedHeader` 即可，行为不变。

### 页签条支持横向滚动，切表自动把当前页签滚进可视区

- 页签条把纵向滚轮转成横向位移，切换工作表后把当前页签滚进可视区（下拉 / 右键切换同样生效）；
  判断逻辑复用 `@zengchaowu/shared` 的 `resolveHorizontalWheelDelta` / `computeHorizontalScrollDelta`。

### 切换工作表不再自动选中 A1，并复位滚动位置

- `CwExcelEditor` 的 `selectSheet` 与外部 `activeSheet` 变化改成：清空选区（不自动选中单元格）、
  递增 `revision` 后调用 `CwEditableTable.refresh()` 复位横纵滚动并重测表头列宽；
  同一张表的重复切换直接返回。

### 表格吸顶表头不再压住浮层

- `CwDataTable` 根节点加 `isolate`（与 Vue 端同一份 class 常量）：表头 / 固定列的 z 值只在表格
  内部比较，表格内的 Popup / Dropdown 不会被列标题行盖住。

### 表格工具栏与 Vue 端 / 文档工具栏同构

- `CwExcelToolbar` 从 WPS 双行分组改成单行 `flex-wrap`：28px 见方按钮、`gap-0.5`、
  组间 16px 竖分隔线、激活态品牌色淡底；菜单 / 插入 / 条件格式 / 评论等改成图标按钮 + tooltip。
- 根容器不再 `overflow-x-auto`，字体色 / 填充色面板不再被裁；插入菜单补 `createAdaptiveHeight`
  与自身滚动，窗口不高时按可用高度收缩。

### 表格视口单一所有者：与 Vue 端同构

- 新增 `CwEditableTable/hooks/useEditableTableViewport`：滚动位置只由它写入，局部变化
  （合并单元格 / 改内容 / 改样式 / 协同回写）走 `restore()`，整表替换（切工作表 / 导入）
  才走 `reset()`；原先 `useEditableTableSync` 里的两帧 `restoreScrollAfterLayout` 删除。
- 表体滚动容器改由 `CwDataTable` 实例提供（`handle.bodyRef`），不再在根节点上
  `querySelector('.cw-div__viewport')`；`CwDataTable` 暴露新增 `remeasure()`（重测视口 + 表头列宽）。
- 删除 `tableLayoutKey` 重挂：`CwEditableTable.refresh()` 改为复位视口后调 `remeasure()`，
  换表不再丢焦点与滚动位置。
- 宿主回写不再靠数组引用判断来源：改用 `@zengchaowu/shared` 的
  `buildEditableGridContentSignature`（单元格取值 / 合并块 / 样式的 32 位内容指纹），
  深拷贝回传只要内容没变就整轮跳过，远端真实改动照常应用。

### 浮动图标开关的点击不再被拖动指针捕获吞掉

- `useCwFloatingLauncher` 把 `setPointerCapture` 从 `pointerdown` 移到位移超过
  `dragThreshold` 的分支：此前在按下阶段就捕获指针，会把后续 `mousedown` / `mouseup`
  重定向到根节点，`click` 的 target 随之变成根节点，`CwFloatingIconToggle` 挂在子按钮上的
  点击永不触发（表现为浮动按钮能拖动、但点击完全无响应，也没有任何提示）。
- 纯点击不再捕获指针，拖动与位置持久化行为不变；与 `@zengchaowu/shared` 的
  `useBrowserFloatingWindowLauncher` 同步修复（Vue 端随 shared 5.2.121 生效）。

### Excel 工具栏接入「合并 / 取消合并单元格」（与 vue-ui 2.8.0 对齐）

- `CwExcelToolbar` 的合并按钮不再是占位：框选多格可合并、选区正好压在合并块上时
  变成「取消合并」，只读或单格时禁用。
- 合并把整个选区合成一个块（左上角为锚点），被盖住的格子清空取值；取消合并只拆掉
  与选区相交的合并块，都走整本工作簿应用，自动进撤销栈与协同同步。
- 纯逻辑复用 `@zengchaowu/shared` 的 `mergeSelection` / `unmergeSelection` /
  `selectionIsMerged` / `canMergeSelection`。

### 列宽拖拽改为「实时预览」（破坏性，与 vue-ui 2.8.0 对齐）

- `CwDataTable` 的 `config.resizeLive?: boolean` 改为 `config.resizeMode?: 'live' | 'preview'`
  （默认 `live`，与旧行为一致）。`preview` 模式拖动时每帧只在表格根节点写一次
  `--cw-dt-w-<列 key>`，浏览器自己重排、表格不重渲染，松手才落宽。
- 列宽内联样式改为 `var(--cw-dt-w-<列 key>, <px>)`（`@zengchaowu/shared` 的
  `calculateColumnStyle` + `dataTableColumnWidthVar`），不写变量的调用方行为不变。
- `CwEditableTable` 内部固定走 `preview` 模式，删除列宽参考线；拖动中合并浮层跟着
  位移（`editableMergeResizeShift`），松手后重新实测并落宽。
- 使用方升级步骤：把 `config.resizeLive: false` 改成 `config.resizeMode: 'preview'`。

### 协作文档编辑器改为自研内核（破坏性，与 vue-ui 2.8.0 对齐）

- 删除 `BsYjsDocumentEditor`（TipTap / ProseMirror 版），新增 `BsDocumentEditor`：
  文档模型、命令、撤销栈、剪贴板与 HTML 往返、表格与 Yjs 增量同步全部来自
  `@zengchaowu/shared/functions/editor/doc`，组件只做「DOM 事件 → 命令」与「状态 → DOM」。
- 契约与 Vue 端共用 `@zengchaowu/ui-shared/components/BsDocumentEditor/types`：宿主持有
  `DocEditorController` 并放进 `state.controller`，组件订阅状态渲染。
- 该组件不在根入口导出，只走子路径 `@zengchaowu/react-ui/BsDocumentEditor`；
  设计器组件注册表（`CwPageDesigner/reactMap.ts`）已同步移除旧组件。
- 使用方升级步骤：把 `BsYjsDocumentEditor` 换成
  `import { BsDocumentEditor } from '@zengchaowu/react-ui/BsDocumentEditor'`，用
  `createDocEditorController(...)` 创建控制器并传入 `state.controller`。

### CwDesignEditor 占位类型跟随 vue-ui 收缩（破坏性）

- 删除 `CwDesignEditorAiOptions` / `CwDesignEditorAiStream*` 占位类型，以及 `common.designEditorAi`、
  `designEditor.assistTitle` 文案：画布内置 AI 入口已在 vue-ui 2.8.0 移除，两端契约保持一致。

### CwDesignAiPanel 删除（破坏性，与 vue-ui 2.8.0 对齐）

- 删除 `CwDesignAiPanel` 组件、`CwDesignAiPanel*` 类型、根入口与 `@zengchaowu/react-ui/CwDesignAiPanel`
  子路径导出，以及 `commonDevtool.designAi` 文案：内嵌设计助手统一由工作台 AI 助手侧栏承担。

### CwSegment 滑块初始位置偏移（修复，与 vue-ui 2.8.0 对齐）

- 滑块改用 `offsetLeft` / `offsetTop` / `offsetWidth` / `offsetHeight` 测量，不再用
  `getBoundingClientRect()`：弹窗入场动画期间 rect 带祖先变换，滑块首帧会偏移，切换一次后才恢复。

### CwDataTable 改为单滚动容器 + sticky 表头（破坏性，与 vue-ui 2.8.0 对齐）

- 表头并入表体 `CwDiv` 的滚动内容并 `position: sticky` 吸顶：横向位置由布局天然同步，
  删除「表头 / 表体互写 scrollLeft」「表头内容 translate3d 跟随」「表头滚轮 / 触屏横向转发」
  三套补丁，横向拖动不再抖动、表头不再滞后。
- 删除 `hooks/useScrollSync.ts`（改为 `hooks/useTableScrollState.ts`，保留 rAF 批处理、
  `flushSync` 提交滚动位置与外部行插槽同步）与 `hooks/useScrollbarAlignment.ts`。
- `CwDataTableBodyPanel` 新增 `header` 插槽与 `collapsible` / `bodyExpanded` / `headerHeight`：
  表头渲染进滚动内容、折叠壳由面板内部渲染；空态 / loading 遮罩从表头下方开始。
- `CwDataTableBodyRows` 根节点新增 `data-cw-dt-rows` 标记，配合 ui-shared 的
  `getBodyTableScrollRoot` / `getAllBodyDataRows` 跳过表头。
- `config.fixedHeader` 标记为 `@deprecated`（`fill` 布局始终吸顶；`content` 布局表头随页面滚走），
  列宽拖拽 / 列选中居中只读表体这一个滚动容器。

### CwDataTable 横向滚动性能

- 表头手柄目标改用缓存度量（`useFixedColumnOverlap` 新增 `maxScroll`）+ 布尔化的 `atRightEnd`：
  以前每个表头单元格每次渲染都读 `scrollWidth/clientWidth`，横向滚动时逐帧强制回流。
- `useExternalRowScrollSync` 不再读 `el.scrollLeft`（改为记住最近一次写入位置），
  与 `useTableScrollState` 的回声拦截标记一起移除，滚动路径零 DOM 读取。
- `useTableEdgeBorders` 缓存 `maxScroll`，滚动事件里只做数值比较。

### CwDiv 滚动条滑块改为直写 DOM

- `useCwDivScrollbar` 的滑块位移（`top` / `left`）不再进 state，改为在 rAF 测量回调里直接写
  `thumb.style`：滚动时每帧 `setState` 会让整个 `CwDiv` 重渲染（children 均在其内部，`CwDataTable`
  的表头就在其中）。state / style 只保留 `visible` / `thumbSize`，尺寸变化时才重渲染。
- 行为不变：滚动跟随、拖拽、点击轨道跳转、`scrollbarMap` 虚拟映射、淡出逻辑均未改动。

## 0.7.3 (未发布)

### `/chat` 与根出口对齐 vue-ui，并接入门禁

- 新增类型别名以对齐 vue-ui 的同名导出：`ChatViewportShell`、`ChatMessageColumnModel`、
  `ChatViewMobileMessageColumnModel`（均为对应 hook 的 `ReturnType`，语义等价、可直接标注）。
- `scripts/chat-export-parity-allowlist.json` 登记 3 个 Vue 专属条目
  （`ChatMessageComposerInstance` / `ChatMessageListInstance` /
  `ChatViewMobileMessagesShellInstance`，即 `InstanceType<typeof 组件>`；React 侧对应
  `CwChatMessageComposerHandle` / `CwChatMessageListHandle`）。
- `check:export-parity` 与 `check:chat-export-parity` 正式接入 `check` 与 `build` 链，
  避免「脚本存在但从不执行」的再次发生。

### CwInput 新增 `borderless` 外观

- 与 `@zengchaowu/ui-shared` 的 `CwInputAppearance` 同步：无边框、透明底、无左右内边距，
  `size` 仍生效，用于弹窗 / 面板顶部的内联搜索行。

### 存量文案清零（`i18n-baseline.json` → `[]`）

- 333 条存量中文文案全部迁入 `src/i18n/domains/*`（`check:i18n` 现在全量强制：
  1416 个引用 key、2078 条中英文案、0 条基线）。
- 新增/扩充的域：`chatIm.payPassword`（支付密码面板 10 条）、`common.login`
  （登录成功 / 微信扫码不可用 / 二维码过期 / 二维码 alt）、`workAi.agentAssist`
  （工作台助手未配置 / 文档 / 请求失败）、`commonDisplay.dataTable.sortAriaLabel` 与
  `markdown.diagramRenderFailed`、`commonChatKit.download.*`；其余复用既有 key。
- 组件默认文案改 hook：`texts.ts` 的静态对象改为 `useDefaultTexts()`（模块路径不变），
  在组件内调用以随语言切换重渲染。
- 数字紧凑显示（点赞数「1.2万」）改用 `Intl.NumberFormat(locale, { notation: 'compact' })`，
  英文输出 `12K`。
- 门禁新增**行内例外标记**：协议值 / 哨兵值这类确实不能翻译、又要与后端字符串精确比对的字面量，
  在同行或上一行写 `// i18n-ignore: <原因>` 显式豁免，review 时逐条可见；不使用 `\uXXXX`
  转义规避扫描。当前共 7 处（流水描述、支付密码未设置提示、连赢标签、ChipTier 档位、
  已停止哨兵、分享取消、默认祝福语常量）。
- 多行 `console.*` / `new Error(...)` 内的中文诊断文案改为「回看前 8 行」识别，与
  uniapp-ui 门禁一致，行为不变。
- 修复：`DEFAULT_RED_ENVELOPE_GREETING` 曾被移除（`/chat` 公共导出），现已恢复为对外兼容常量。

### 新增 `check:i18n` 门禁

- 新增 `scripts/check-i18n.mjs`（对照 vue-ui 的 `check-i18n.ts`）：校验 `t("a.b")` /
  `translateCwText("a.b")` 的 key 在 zh-CN 与 en 中都存在、两边 key 集合一致、`.tsx` 的 JSX
  文本节点不写死中文、脚本层不新增中文字面量。
- 与 vue-ui 的差异：react-ui 没有 `i18n/locales` 聚合表，门禁用 TypeScript 编译器 API 直接解析
  `i18n/domains/*.ts` 的 `zhCN` / `en` 对象字面量（含 `spread: true` 的 `commonDevtool` /
  `commonDeviceFarm`），不额外引入 `tsx` 依赖。
- `scripts/i18n-baseline.json` 登记 333 条存量（JSX 写死中文 + 脚本层字面量），只允许收缩。
- 顺手修掉一处真实缺陷：`chatKit/lib/chatMarkdownImageContextMenu.ts` 引用
  `commonDisplay.downloadFailed`，实际 key 是 `commonDisplay.attachmentPreview.downloadFailed`，
  此前运行时一直回退成裸 key 字符串。
- `package.json` 新增 `check:i18n` / `check:publish-manifest` 与聚合 `check`，
  `build` 前置改为 `check:i18n && check:stories && sync-asset && vite build`。

### 新增 `check:tp-subpath` 门禁

- 新增 `scripts/check-tp-subpath-imports.mjs`（对照 vue-ui 同名脚本）：根入口 `src/index.ts` /
  `dist/index.js` 不允许 `export * from './components/Tp*'`，工作区其它包也不允许从
  `@zengchaowu/react-ui` barrel 里 import `Tp*`（应走子路径），对应 AGENTS.md §5.6。
- `package.json` 新增 `check:tp-subpath`，并入聚合 `check` 与 `build` 前置链。

### 新增 `check:stories` 门禁

- 新增 `scripts/check-stories.mjs`：`src/components` 下「一目录一组件」（存在 `<Name>.tsx`）必须有
  `*.stories.tsx`；无同名实现文件且 ≥2 个 `.tsx` 的目录视为聚合目录，无 story 时直接失败。
- 新增 `scripts/stories-baseline.json`：登记当前 42 个缺口，**只允许收缩**
  （`--update-baseline` 只接受比旧基线更小的集合，扩大直接报错）。
- `package.json` 新增 `check:stories`，并前置到 `build`：`check:stories && sync-asset && vite build`。

## 0.7.2 (2026-12-03)

### 其余品牌名兜底统一改走 i18n

- 新增 `commonChatShell.shell.productNameAi`（`朝夕 AI` / `Zhaoxi AI`）与
  `commonChatShell.shell.updateTitle`（`{productName} 更新` / `{productName} update`），与 `vue-ui@2.7.3` 对齐。
- 以下四处不再硬编码 `朝夕` / `朝夕 AI`，宿主注入的 `productName` 仍优先，未注入时取域文案：
  - `chatKit/hooks/shell/capacitor/microphonePermission`（原生麦克风权限引导文案中的应用名）
  - `readImCallProductName`（屏幕共享 / 远程协助提示中的应用名）
  - `createElectronAppUpdate`（更新确认弹窗标题）
  - `BsChatStandaloneAppLayout`（Electron 标题栏）
- 组件外模块（前两处与更新工厂）按既有约定走 `translateCwText` + 副作用引入域文件；
  组件内仍用 `useCommonChatShellText()`。

## 0.7.1 (2026-12-03)

### `PageChatLayout` 品牌名缺省值改走 i18n

- `PageChatLayout` 的 Electron 标题栏标题原先在 `state.productName` 为空时兜底硬编码 `朝夕`，
  现改为取 `commonChatShell.shell.productName`（新增 `shell.productName` 中英文案：`朝夕` / `Zhaoxi`），
  与 `@zengchaowu/vue-ui@2.7.2` 保持一致。
- 使用方若需要自定义品牌名，仍按原方式传 `state.productName`；未传时不再写死中文。

## 0.7.0 (2026-12-02)

### Sentry / uni 壳桥接改为运行时注入，去掉变量说明符绕过编译的临时方案

此前 `chatKit/lib/observability/sentry.ts` 与 `chatKit/lib/uniShellBridge.ts` 用变量说明符 +
`import(/* @vite-ignore */ ...)` 绕开 TS / Rollup 的静态解析（因为 `package.json` 没声明
`@sentry/react`、`zcw-uniapp-bridge`），行为与 Vue 版不一致且问题被隐藏。现与 `@zengchaowu/vue-ui@2.7.0` 对齐：

- Sentry SDK：宿主通过 `configureChatObservabilityRuntime({ loadSentrySdk })` 注入（React 侧通常是 `() => import('@sentry/react')`），未注入则不做远端上报。
- uni 壳桥接：宿主通过 `configureCapacitorRuntime({ loadUniBridge })` 注入，未注入时 `loadUniShellBridge()` 抛「未启用」。

组件库不再 import 上述任何包，`package.json` 不需要声明对应 peer；升级步骤与 Vue 版一致（见
`packages/vue-ui/CHANGELOG.md` 的 2.7.0 一节）。

### `/chat` 入口补全：组件别名 + shared 再导出 + 导出对齐门禁

`@zengchaowu/react-ui/chat` 此前只透出通话 / 远程协助运行时（88 个导出），本轮按 Vue 入口补齐到 748 个：

- **组件别名**（59 个，与 Vue 同名）：`ChatMobileNavBar` / `ChatOverlayStackShell` / `ChatMessageColumn` /
  `ChatMessageComposerArea` / `ChatMessageListArea` / `ChatConversationManageView` / `ChatConversationHistoryView` /
  `ChatShellEmbedView` / `ConversationManageSheet` / `ConversationManageSettingsBody` / `ChatImCallOverlay` /
  `ImPeerProfileDialog` / `ChatImRemoteAssistOverlay` / `RemoteAssistTypeSheetContent` /
  `RemoteAssistTargetMachineSheetContent` / `ChatRedEnvelope*` / `ChatTransfer*` / `ChatWallet*` /
  `Contacts*` / `MemberGridCell` / `MessageAttachmentGridCell` / `WelfareView` / `ChatMarkdownMermaidBlock` 等。
- **shared / ui-shared 再导出**：`@zengchaowu/shared/functions/chat/{api,lib,utils}`、`functions/im/adminImDexie`、
  `functions/im/{imApiBridge,imGroupPickMember,conversationOutboundSerialSingleton}`、
  `@zengchaowu/ui-shared/constants/chat/*`，与 Vue 入口同一批模块。
- **React 本地能力**：`chatKit/{hooks,lib,constants}` 现有实现全部经入口透出（会话管理、钱包、语音录制、
  通话 / 远程协助、observability、下载、markdown 等），并补 `useChatMessagesPanelScroll`（消息视口锚点）、
  `hooks/shell/capacitor/microphonePermission`、`PageChatConversationHistoryView/openChatConversationHistoryDialog`、
  `CwChatForwardBundleDetailDialog/openChatForwardBundleDetailDialog`、`useConversationListOverflow`。

新增门禁 `pnpm run check:chat-export-parity`（`scripts/check-chat-export-parity.mjs`）：对比两端 `/chat` 入口的
导出名，要求 `vueOnly = 0`；Vue 专属条目登记在 `scripts/chat-export-parity-allowlist.json`
（**0 条**，允许清单已清空）。允许清单里一旦出现「React 已实现」的条目会直接失败，避免清单腐化。

已知差异（尚未移植）：Vue Composition API 专属 composable 与 `createUseXxx` 工厂（`useChatView*` /
`createUseChatView*` / `createUseAiChat*` / `createUseChatLayoutShell` 等约 250 个）及其 Options / Deps 类型：
React 侧已按 hooks 约定重写并从入口导出，但 Vue 的 `Ref` 形状与工厂签名不作为 React 契约保留。

### `/chat` 按域移植 Vue composable（第一批：chatView / im，允许清单 353 → 340）

- `chatKit/hooks/chatView/useChatStickerPacks.ts`：`createUseChatStickerPacks(deps)` + 默认 `useChatStickerPacks`
  （`listActive` 注入，首次打开表情面板才拉取、并发去重），类型 `ChatStickerPacksDeps` /
  `UseChatStickerPacksResult`。
- `chatKit/hooks/useChatAppearanceMode.ts`：复用 `createUseAppearanceMode` + shared
  `applyEffectiveAppTheme`，与 Vue 同一套存储键 / storage 事件同步。
- `chatKit/lib/showConfirmAfterContextMenu.ts`：rAF + `setTimeout(0)` 后再开 `showConfirmDialog`，
  避免与右键菜单遮罩/焦点冲突。
- `chatKit/hooks/chatView/useChatViewDesktopImNotify.ts`：桌面通知 enricher（会话标题 + 发送者昵称），
  enricher 始终读最新会话列表（`optionsRef`），注册一次并在卸载时反注册。
- `chatKit/hooks/chatView/useChatMessageReply.ts`：引用回复状态机，切换会话自动清空；
  返回 `replyingToMessageId` / `replyingPreview` / `startReply` / `clearReply` / `buildReplyExtraData`。
- `chatKit/hooks/chatView/useChatMediaBubbleResize.ts`：图/视频气泡最大边长，`ResizeObserver` +
  窄屏 / 宽屏比例；React 侧入参为 `isBelowMd` / `getMessagesViewport` / `attachKey`（替代 Vue 的 Ref 监听）。
- `chatKit/lib/desktopToolManifestSync.ts`、`chatKit/lib/imDesktopToolBridge.ts`：shared 协议实现的薄包装，
  注入浏览器 storage 与 React 侧 `readImCallElectronApi` / `readImCallProjectMachineId`。

上述文件均已从 `@zengchaowu/react-ui/chat` 导出，并在 `chat-export-parity-allowlist.json` 中删除对应条目
（门禁会拦截「已实现仍留在清单」的情况）。

### `/chat` 按域移植 Vue composable（第二批：背景 / @ 候选 / 多选 / 命令式弹层 / 桌面下载，允许清单 340 → 318）

- `chatKit/hooks/chatView/useChatConversationBackgroundDisplay.ts`：按当前会话 + `chatBackground` 偏好加载
  自定义背景 object URL，生成铺满居中样式；切换会话时释放旧 URL，卸载时全部回收。
- `chatKit/hooks/chatView/useChatViewMentionInputs.ts`：多人会话的 @ 候选（`messageInputMentionItems`）与
  `chatMentionLabelResolver` / `chatMentionProfileResolver`；缓存版本号为普通 number（对应 Vue 的 Ref 依赖）。
  同时导出 `ChatViewMentionProfile`。
- `chatKit/hooks/chatView/useChatViewMessageMultiSelect.ts`：从消息列 ref（`selectedMessageIds` /
  `exitMessageSelection`）解析选中消息并派发批量操作，导出 `ChatViewMessageColumnHandle`。
- `chatKit/lib/openChatOverlayDialog.ts` / `openChatOverlayStackDialog.ts`：复用 `openResponsiveOverlayDialog`，
  `render` 返回 `ReactNode`；`chrome` / `wrapHost` / `config` 语义与 Vue 一致。
- `chatKit/lib/openConversationManageSheet.ts`：`showDynamicSheet` + `BsConversationManageSheet`
  （`layoutHost: 'sheet'`），回调与 Vue 的 emits 一一对应。
- `chatKit/lib/openChatMessageInlineAttachmentsDialog.tsx` / `openChatForwardPickerDialog.ts`：消息内联附件只读
  弹窗与转发目标选择弹层；标题用域内 i18n（新增 `commonChatShell.forwardPicker.title`）而非硬编码文案，
  同时导出 `ChatForwardPickerOptions` / `OpenChatForwardPicker`。

顺带修正 `components/CwWorkbenchAiPanel/useAgentAssistWorkbenchAi.ts` 的 `AgentAssistAiStreamParams`：
补齐 Vue 侧已有的 `sessionId` / `attachments` / `onSession` 字段（否则调用处传 `attachments` 类型报错）。

- `chatKit/lib/browserShell.ts` / `chatKit/lib/chatDesktopClientDownload.ts`：与 Vue 同名模块一一对应
  （`readBrowserDetectDeps` / `isNonNativeBrowserShell` / `readBrowserOsDisplayName` /
  `readBrowserOsPlatform` / `detectDesktopClientDownloadPlatform` / `isDesktopClientDownloadTarget` /
  `openDesktopClientDownload`），均为 shared 能力的浏览器依赖绑定。
- `chatKit/hooks/chatLayout/useDesktopClientDownload.ts`：`busy` / `platformLabel`（兜底文案走
  `commonChatShell.shell.desktopLabel`）/ `showWideScreenDownloadEntry` / `showDownloadEntry` /
  `downloadDesktopClient`，`isBelowMd` 取 `useChatLayoutViewport()`。

### `/chat` 按域移植 Vue composable（第三批：壳层状态 / 窄视口壳 / 路由协同 / 桌面机器在线态，允许清单 318 → 305）

- `chatKit/lib/chatShellState.ts`：对应 Vue `composables/chat/chatShellState` 的两个全局 `ref`。React 侧同时提供
  - `chatShellHideMobileBottomTabbar` / `chatShellImmersiveMode`：与 `.value` 同形的读写对象，供命令式代码使用；
  - `subscribeChatShellState` / `get*` / `set*` 与 `useChatShellHideMobileBottomTabbar()` /
    `useChatShellImmersiveMode()`：组件内用 `useSyncExternalStore` 订阅，状态变化触发重渲染。
- `chatKit/hooks/chatView/useChatViewMobileShell.ts`：`mobileChatStack` / `mobileMessagePane` /
  `mobileMessageStackLayer` / `iconChevronLeft` / `syncChatShellMobileTabbarVisibility`；Vue 的
  `onActivated` 由「isBelowMd / 栈层变化即同步」覆盖，`onDeactivated` 对应
  `releaseMobileTabbarForHiddenShell()`，卸载时另做一次释放。
- `chatKit/lib/desktopMachinePresence.ts`：`bindDesktopMachinePresence` / `isDesktopMachineOnline` /
  `mergeMachinePresenceIntoProject(s)` / `desktopMachinePresenceEpoch`（只读 `.value` 对象）+
  `useDesktopMachinePresenceEpoch()`；Socket 形参用结构化的 `DesktopMachinePresenceSocket`，
  避免为纯类型引入 `socket.io-client` 依赖。
- `chatKit/hooks/useMobileStackRouter.ts`：`pushQuery` / `backWithHistory` / `replaceQuery` /
  `resetEnteredFlag` / `resetOnWideViewport` / `enteredViaRouterPush`；Vue 的 `useRoute` / `useRouter`
  改为 `MobileStackRouterDeps` 注入（`getQuery` / `getPath` / `push` / `replace` / `back`），
  React 侧另导出 `MobileStackRouterLocation`。
- `chatKit/lib/selectConversationAfterImCreate.ts`：`selectConversationAfterImCreate` /
  `selectConversationById`，Vue 的 Ref 写回改为 `setActiveId` / `setMessages` /
  `setMobileChatStack`，`nextTick` 用一帧 `requestAnimationFrame` 等价，类型
  `SelectConversationAfterImCreateDeps`。

### `/chat` 按域移植 Vue composable（第四批：单文件弹层 / Markdown 图片菜单 / 钱包宿主，允许清单 305 → 294）

- `chatKit/lib/openChatPeerProfileDialogFromMessage.ts`：非本人消息的头像/昵称点击 → `openImPeerProfileDialog`。
- `chatKit/lib/openChatKnowledgeSourcePreview.ts`：引用来源摘录弹窗；标题兜底与空态走
  `translateCwText`（新增 `aiChatList.knowledge.snippetEmpty`，中英同步），命令式模块通过
  `import '../../i18n/domains/aiChatList'` 注册域文案。
- `chatKit/lib/chatMarkdownImageContextMenu.ts`：`buildChatMarkdownImageContextMenuItems` /
  `handleChatMarkdownImageContextMenuSelect` / `openChatMarkdownImageContextMenu`，复用 React 侧
  `chatAttachmentPreviewMenuHostDeps`；toast 文案改为 `common.aiChatMessage.*` 与
  `commonDisplay.downloadFailed`（不再硬编码）。
- `chatKit/lib/openChatWalletOverlayDialog.ts`：`openChatWalletOverlayDialog`（宽屏 title → 标准 header
  frame，窄屏 → overlay Stack）、`resolveWalletLayoutHost`、`walletSendDialogTitle`、
  `walletSendUsesInnerStackNav`、`resolveWalletSendDialogPresentation`；标题走
  `chatIm.transfer.title` / `chatIm.redEnvelope.sendTitle`。
- `chatKit/lib/openChatWalletPayPasswordVerifySheet.ts`：从 `useWalletSendFlowPayPassword` 抽出并导出，
  宽屏分支改为复用 `openChatWalletOverlayDialog({ host: 'payPasswordVerify' })`，与 Vue 一致。

### `/chat` 按域移植 Vue composable（第五批：媒体上传展示 / 会话设置入口，允许清单 294 → 289）

- `chatKit/hooks/chatView/useChatViewMediaUploadDisplay.ts`：上传进度、等待服务端 OSS 落库与
  `queued → uploading` 提升的展示合并；映射表改为 state + 函数式更新（Vue 侧为三个 `ref`），
  入参 `messages` 传普通数组，返回 `displayMessages`。
- `chatKit/hooks/chatView/createUseChatViewConversationManage.ts`：`createUseChatViewConversationManage`
  （工厂 + `openConversationManageSheet` 注入）返回会话设置入口 hook：窄屏 `conv_manage` 子栈，
  宽屏打开管理浮层；Vue 的 `route.query` / `mobileMessagePane` 改为
  `getRouteQuery()` / `setMobileMessagePane`，同时导出 `ChatConversationManageSheetOpenShape` /
  `UseChatViewConversationManageOptions` / `CreateUseChatViewConversationManageDeps`。

### `/chat` 补齐页面 / 调试组件（第三十批：允许清单 13 → 0）

- `chatKit/constants/chatShellTabsContext.ts`：`CHAT_SHELL_TABS_KEY`，即既有 `ChatShellTabsContext` 的同名别名
  （React 无 provide / inject key）。
- `chatKit/components/BsChatMusicMiniPlayer/`：`BsChatMusicMiniPlayer` + `BsChatMusicMiniPlayerViewState` /
  `BsChatMusicMiniPlayerViewActions`（与 Vue 同名类型逐字段一致），内部包 `CwMediaMiniPlayer`，
  文案取 `commonChatKit.musicMiniPlayer.openLabel`。
- `chatKit/components/BsChatShellUpdateButton/`：props `{ visible?: boolean; run: () => Promise<void> }`，
  自带 `checking` 防重入与 `aria-label`（`commonChatShell.shell.checkUpdate`）。
- `chatKit/components/BsDeviceFarmDebugPanel/` + `i18n/domains/commonDeviceFarm.ts`：设备农场调试面板
  （插件可用性、设备列表、设备信息、点击注入、adb shell 执行），文案与 vue-ui 同名域逐 key 对齐。
- `chatKit/components/PageChatView/`：`PageChatView` + `ChatPageState` / `ChatPageActions` /
  `ChatPageMessageLongPressPayload`。宽屏 `CwSplit`（`firstSize` + `onFirstSizeChange`）分栏，窄屏两层
  `CwStackShell`（列表 / 会话详情 / 会话管理），ref 直接绑定既有 `forwardRef` 句柄；通话工具栏复用
  `useChatViewCallToolbarActions`，`myUserId` 变化时同步 `setRemoteAssistLocalUserId`。
- `chatKit/components/PageChatLayout/`：`PageChatLayout` + `ChatLayoutPageState` / `ChatLayoutPageActions`。
  `electronUpdateState` 使用 React 普通值 `ElectronAppUpdateBannerState`；挂载即 `setupImCallSignaling()`，
  并在 `subscribeImGatewaySocketConnection` 首次拿到 socket 后再调一次；`itemIconSlot` 区分「我的」头像与
  普通图标，`footerSlot` 组合桌面下载入口与「我的」底栏。React 无 RouterView，额外提供可选 `mainSlot`
  （默认 `<ChatShellCachedRouterView />`）。

`scripts/chat-export-parity-allowlist.json` 已清空，`check:chat-export-parity` 输出
`vue=1054 react=1177 vueOnly=0 (allowlisted=0)`。

同时补齐 Storybook 示例（`1. Components/Chat/*`）：
- 第三十批新增的 5 个组件（`BsChatMusicMiniPlayer`、`BsChatShellUpdateButton`、`BsDeviceFarmDebugPanel`
  注入 mock `DeviceFarmApi`、`PageChatView` 宽屏 / 窄屏列表 / 窄屏详情、`PageChatLayout` 默认 / 移动 / 加载 /
  加载失败），共 15 个 story；
- 另有 9 个既有 chatKit 组件补示例：`CwChatShellDesktopDownloadEntry`、`CwChatShellMineTabbarIcon`、
  `CwChatMobileNavBar`、`CwChatMobileSubPage`、`CwChatOverlayFlowListHeader`、
  `CwChatObservabilityBoundary`、`CwMemberGridCell`、`CwMessageAttachmentGridCell`、
  `CwChatMessageColumnHeader`，共 24 个 story；
- 第三批 6 个列表 / 弹层内容组件：`CwChatDialogReadonlyMessagesBody`、`CwChatForwardConversationPickerRow`、
  `BsContactsViewContactRow`、`BsContactsViewIndexBar`、`CwChatMessageInlineAttachmentsReadonlyDialog`、
  `CwChatNewConversationDialog`，共 13 个 story；
- 第四批 4 个会话列表 / 选择器组件：`CwChatViewConversationListSlot`、`CwChatMessageMultiSelectActionBar`、
  `CwChatViewAgentPickerDialogContent`、`CwChatShellCachedRouterView`，共 10 个 story；
- 第五批 5 个红包 / 会话设置组件：`BsChatRedEnvelopeOpenSealShape`、`BsChatRedEnvelopeClaimList`、
  `BsChatRedEnvelopeDetailPanel`、`BsConversationManageSettingsBody`、
  `CwChatViewMemberPickerDialogContent`，共 13 个 story；
- 第六批 6 个壳 / 弹层组件：`CwChatElectronWindowTitleBar`、`BsChatRedEnvelopeSendNav`、
  `BsRemoteAssistTypeSheetContent`、`BsRemoteAssistTargetMachineSheetContent`、
  `BsChatWalletPayPasswordSetupStackPane`（注入 mock `doFetch`）、
  `BsProjectLeadAgentPickerDialogContent`，共 11 个 story；
- 第七批 3 个消息编排组件：`CwChatMessageComposerArea`、`CwChatMessageListArea`、
  `CwChatViewMobileMessageColumn`（注入库内默认语音输入实现），共 10 个 story；
- 第八批 4 个成员 / 转发 / 筛选组件：`BsContactsMemberAddDialog`、`BsContactsMemberPickerDialog`、
  `CwChatConversationHistoryFilterFields`、`CwChatForwardConversationPickerDialog`，共 8 个 story；
- 第九批 4 个布局 / 只读列表组件：`BsChatStandaloneAppLayout`、`CwChatOverlayStackShell`、
  `CwChatViewMobileMessagesShell`、`CwChatReadonlyMessageBubbleList`，共 8 个 story；
- 第十批 17 个运行时组件（新增 `.storybook/chatKitStoryMocks.ts` 统一注入 mock `doFetch` / 语音输入）：
  `CwChatMessageColumn`、`CwChatConversationHistoryPanel`、`CwChatViewConversationListPanel`、
  `CwChatForwardBundleDetailDialog`、`BsElectronAppUpdateFloater`、`BsChatRedEnvelopeSendPanel` /
  `BsChatRedEnvelopeOpenPanel`、`BsChatTransferSendPanel` / `BsChatTransferMemberPickerPanel`、
  `BsImPeerProfileDialog`、`BsConversationManageSheet`、`CwChatMarkdownMermaidBlock`、
  `PageChatConversationBackgroundView` / `PageChatConversationHistoryView` /
  `PageChatConversationInviteMembersView` / `PageChatConversationNameEditView` /
  `PageChatConversationProjectLeadPickerView` / `PageChatConversationManageView`、
  `PageChatShellEmbedView`、`PageWelfareView`（mock `configureWelfareRuntime`）、
  `BsChatImCallOverlay` / `BsChatImRemoteAssistOverlay`（空闲态），共 37 个 story。

`storybook build` 通过，`index.json` 中已包含上述全部 story；并在浏览器中确认 `PageChatView` /
`PageChatLayout` / `CwChatNewConversationDialog` / `CwChatViewConversationListSlot` /
`BsConversationManageSettingsBody` / `BsChatWalletPayPasswordSetupStackPane` /
`CwChatViewMobileMessageColumn` / `BsContactsMemberAddDialog` / `CwChatConversationHistoryFilterFields` /
`CwChatViewMobileMessagesShell` / `PageChatConversationManageView` / `PageWelfareView` /
`CwChatMarkdownMermaidBlock` / `BsImPeerProfileDialog` / `BsChatRedEnvelopeSendPanel` 正常渲染、无错误遮罩。

Story 覆盖情况：chatKit 导出的 70 个组件目录中 69 个已有 stories。唯一未覆盖的是
`BsChatWalletSendFlowHost`——它是钱包流程宿主，必须挂在动态 sheet / overlay stack 宿主内才会渲染内容，
单独挂载只会得到空壳，故不提供孤立 story（流程内部各面板 `BsChatTransferSendPanel` /
`BsChatRedEnvelopeSendPanel` 已有独立 story）。IM 通话 / 远程协助浮层仅提供空闲态 story，
接听 / 共享中的界面依赖宿主注入信令与 WebRTC 能力，无法在 Storybook 中伪造。

### `/chat` 补齐 Vue 本地壳层模块（第二十九批：运行时桥接 React 等价实现，允许清单 24 → 13）

- `chatKit/lib/navigateToChatConversation.ts`：新增 `bindChatAppRouter(router)` 与 `ChatAppRouterLike`
  （vue-router 风格 `push` 或 react-router 风格 `navigate`），内部委托既有 `bindChatConversationNavigate`，
  跳到 `/?c=<id>` 并支持传 null 解绑。
- `chatKit/aiChat/provideChatShellCapabilities.ts`：React 无 `provide`，改为返回 `ChatShellCapabilities`
  （公共资源 origin、Markdown 内联视频扩展、正文预处理链 + 三个 Context），调用方用 `Context.Provider` 包裹根节点。
- `chatKit/lib/pushCwNarrowFormPage.tsx`：窄屏把表单推进 `CwNarrowStackHost`，页面骨架复用 `ChatMobileSubPage`；
  无宿主时返回 null。
- `chatKit/lib/presentPhoneLoginDialog.ts`：委托 `showLoginDialog`，返回语义与 Vue 一致（`结果 | 'cancel'`）。
- `chatKit/lib/observability/install.ts`：补 `installObservabilityOnVueApp(app)` 与
  `wrapCreateAppForObservability(createApp)`，兼容 `config.errorHandler` 形态并串联原处理器。
- `chatKit/lib/imNativeShellToolBridge.ts`：`bindImNativeShellToolBridge` + `NATIVE_SHELL_EXEC_TOOL_NAME` /
  `BindImNativeShellToolBridgeOptions` / `ImNativeShellToolMachineIdPolicy` / `ShellExecToolArguments`，
  协议复用 shared `createBindImNativeShellToolBridge`。

### `/chat` 补齐 Vue 本地壳层模块（第二十八批：更新检查，允许清单 41 → 24）

- `chatKit/lib/chatReleaseUpdateCheck.ts`：`runRendererReleaseUpdateCheck` + `ChatReleaseUpdateCheckOptions`，
  网页版拉取发布清单；确认框 / 提示复用 `utils/appMessage`。
- `chatKit/lib/runCapacitorManualUpdateCheck.ts`：`createRunCapacitorManualUpdateCheck(deps)` +
  `NativeShellManualUpdateCheckOptions` / `CreateRunCapacitorManualUpdateCheckDeps`，整包优先再走网页热更。
- `chatKit/lib/electronAppUpdate.ts`：`createElectronAppUpdate(deps)` 与全部 `ElectronUpdate*` /
  `ElectronAppUpdate*` 类型；Vue 的 `ref` / `computed` 改为模块级可订阅 store，
  `useElectronAppUpdate()` 用 `useSyncExternalStore` 订阅，`onMounted` / `onUnmounted` 改为 `useEffect`。

### `/chat` 补齐 Vue 本地壳层模块（第二十七批：路由开窗 / 下载版本号 / 通话流 / IM 网关绑定 / 录音会话工厂，允许清单 58 → 41）

- `chatKit/lib/openChatRouteWindow.ts`：`PROJECTS_PICKER_WINDOW_SIZE` / `applyProjectsPickerWindowSize` /
  `openChatRouteInNewWindow` / `OpenChatRouteWindowOptions`；Vue 的 `router.resolve` 改为 `resolveHref` 注入，
  缺省按 `path?query#hash` 拼接，并自动带上 `fullscreen=1`。
- `chatKit/lib/download/downloadRevisions.ts`：`fileDownloadRevision` / `inlineAttachmentDownloadRevision`
  只读 `.value` 对象，复用既有 `get*Revision` 与订阅 hook。
- `chatKit/lib/imCallStreamRefs.ts`：`imCallLocalStream` / `imCallRemoteStream` /
  `imRemoteAssistRemoteStream` 只读 `.value` 对象，包住既有 `getImCall*Stream` / `getImRemoteAssistRemoteStream`。
- `chatKit/lib/imGatewaySocket.ts`：React 侧建连方式各 app 不同，只提供同名读写对象
  （`imGatewaySocketRef` / `imGatewaySocketConnected` / `imGatewaySocketConnecting`）与
  `ensureImGatewaySocketConnection` / `emitImJoinConversation` / `teardownImGatewaySocket`，
  真实建连由宿主经 `bindImGatewaySocketAccessors` 注入；未绑定时为安全空操作。
- `chatKit/hooks/aiChat/holdToRecordSession.ts`：抽出 `createHoldToRecordCore`，新增非组件环境的
  `createHoldToRecordSession(deps)`（`isListening` 与 Vue `ref` 的 `.value` 同形）与
  `HoldToRecordSessionHandle`；`useHoldToRecordSession` 改用 `useSyncExternalStore` 并保持原签名。

### `/chat` 补齐 Vue 本地壳层模块（第二十六批：本机标识 / 原生 shell / 系统栏 / 短视频上传 / 调试 / 面板样式 / Mermaid 扩展，允许清单 75 → 58）

- `chatKit/lib/projectMachine.ts`：`getProjectMachineId` / `getProjectMachineLabel` /
  `buildProjectMachineHeaders`，Electron / Capacitor 本机标识注入，与 Vue 同一份 shared 解析逻辑。
- `chatKit/lib/capacitorShellExec.ts`：`execCapacitorShellCommand` / `isCapacitorShellExecAvailable` /
  `isCapacitorShellExecBuildEnabled` / `getCapacitorShellMachineId` / `getCapacitorShellMachineLabel`，
  插件由宿主经 `configureCapacitorShellExecRuntime` 注入。
- `chatKit/lib/systemBars.ts`：`syncCapacitorSystemBarsWithTheme`，按 effective 主题切系统栏图标明暗。
- `chatKit/functions/api/chat/videoUpload.ts`：`uploadVideoToOss`，签名 URL + 表单 / 原始 PUT 直传。
- `utils/cwAttachmentPreviewDebug.ts`：`cwAttachmentPreviewDebug`，仅注入 `import.meta.env.DEV`。
- `chatKit/constants/chatConversationManageSheetStyles.ts`：`chatConversationManageSheetConfig`
  （安全区 / 宽度 / Electron 禁拖拽），常量取自 `@zengchaowu/ui-shared`。
- `chatKit/lib/markdown/chatMarkdownCodeBlockExtensions.ts`：`chatMarkdownCodeBlockExtensions`，
  `mmd` / `@zengchaowu/ui-shared-visual/mermaid` 围栏渲染为 React `CwChatMarkdownMermaidBlock`。
- `@zengchaowu/shared/functions/chat/lib/imAiAgentsApi` 的 `createImAiAgentsApi` 与 4 个类型按 Vue 入口同名再导出。

### `/chat` 按域移植 Vue composable（第二十五批：项目工作区会话 Tab 域，允许清单 81 → 75）

- `chatKit/hooks/chatView/createUseImProjectChatTabs.ts`：`createUseImProjectChatTabs(deps)`，会话 Tab 列表 /
  Tab 快照缓存 / 消息与成员载入 / 草稿 Tab 物化 / 关闭策略 / 会话管理入口。Vue 的 `Ref` 改为 state + setter
  （`chatMessages` / `memberProfiles` / `imConversation` / `projectConversations` / `openChatTabIds` /
  `activeChatTabId` 均同时导出 setter），异步流程与事件回调通过 `liveRef` 读最新值；`watch(imConversation)`
  改为 `useMemo` 派生 `conversationsList` / `currentConversation`；`chatTabCache` 用 `useRef(Map)` 保持跨渲染共享；
  `materializeDraftPromise` 改为 `useRef` 防连点重复创建；`project.value = ...` 改为注入的 `setProject`
  （站点持有项目 state）。文案走 `useCommonChatKitText()`（`projectChatTabs.*` / `session.newChat` 已有 key）。
  - 导出 `ImProjectChatTabCache` / `ImProjectChatTabsImApi` / `ImProjectChatTabsConversationManageContext` /
    `ImProjectChatTabsDeps` / `UseImProjectChatTabsOptions`。

### `/chat` 按域移植 Vue composable（第二十四批：聊天页总编排，允许清单 83 → 81）

- `chatKit/hooks/chatView/createUseChatViewPage.ts`：`createUseChatViewPage(deps)`，按功能域装配
  core / streaming / realtime / composer / conversationSwitch，并派生 `loading` / `messagesLoading` /
  `myUserId`。站点注入项与 Vue 一致（`useChatViewPageCore` / `useChatViewPageStreaming` /
  `useChatViewPageConversationSwitch` / `useChatMessageForward` / `useChatViewMessageComposerSubmit` /
  `getAuthSub`），内部对 core 统一走 `coreRef` 取最新值。
  - 实时通道改用本包 `useChatViewPageRealtime`，Ref 全部换成 getter / setter。
  - `setupMessageColumnRefsSync({ activeId, msgLoading, messages })` 改为挂载后登记一次（可变 opts 对象保持
    `msgLoading` 最新），`watch(activeId)` 改为 `useEffect`。
  - `onRetryOutbound` 保留独立媒体重试分支（`retryFailedStandaloneMedia` 的 `blob_not_persisted` /
    `no_blob` / `upload_failed` 提示）与普通失败重试。
  - 导出 `ChatViewPageAppDeps`；返回值以值 + setter 形式给出（`activeId` / `setActiveId` / `messages` /
    `setMessages` / `composerFocusNonce` / `requestComposerFocus`），并透出 composer 与会话切换域的全部事件。
  - 顺带给 `createUseChatViewPageCore` 的路由注入补 `push` / `back`，并返回 `pushRoute` / `back`
    （会话切换需要完整导航能力）。

### `/chat` 按域移植 Vue composable（第二十三批：聊天页基础骨架，允许清单 90 → 83）

- `chatKit/hooks/chatView/createUseChatViewPageCore.ts`：`createUseChatViewPageCore(deps)`，会话 / 消息基础 state、
  视口、消息列表与本地缓存、出站发送、会话背景层。站点实现全部经 `deps` 注入
  （`useImApi` / `useChatViewMobileShell` / `useChatViewConversationListModel` / `useChatRoute` /
  `useChatViewportShell` / `useChatViewPageMessageList` / `createChatViewOutboundImApi` / `chatViewOutboundDeps` /
  `getAuthSub` / `getAdminImDb` / `pushElectronTrayUnreadCount`）。
  - Vue `Ref` 全部改为 `useState` + getter（`getMessages` / `getConversations` / `getActiveId`），
    并额外返回 setter（`setConversations` / `setMessages` / `setActiveId` / `clearMessages`）与
    `requestComposerFocus`（替代 `composerFocusNonce++`）。
  - Vue `route` / `router` 改为 `useChatRoute()` 注入的 `getQuery` / `getPath` / `replace`，
    并原样透出 `getRouteQuery` / `getRoutePath` / `replaceRoute` 给页面。
  - Vue `watch(sumImTrayUnreadUiTotal(filteredConversations), { immediate: true })` 改为 `useEffect`；
    `setupConversationListFilterWatch(loadMessages)` 在提交后登记（React 无 setup 期同步调用）。
  - 会话背景沿用本包 `useChatConversationBackgroundDisplay`，自定义背景 object URL 由注入的
    `getAuthSub` / `getAdminImDb` + shared `loadCustomChatBackgroundObjectUrl` 组装。
  - 导出 `ChatViewPageCoreAppDeps` / `ChatViewPageCoreRouteLike` / `ChatViewMobileShellLike` /
    `ChatViewConversationListModelLike` / `ChatViewportShellLike` / `ChatViewPageMessageListLike` /
    `ChatViewOutboundDispatchLike`（后五者取对应 React hook 的 `ReturnType`，避免与实现漂移）。

### `/chat` 按域移植 Vue composable（第二十二批：聊天页输入草稿与快捷操作，允许清单 92 → 90）

- `chatKit/hooks/chatView/useChatViewPageComposer.ts`：`useChatViewPageComposer(options)`，聚合回复 / 转发 / 多选、
  会话内历史记录、输入草稿、表情包、钱包快捷入口与输入框提交。Vue 的 `Ref` / `ComputedRef` 入参改为
  getter（`getActiveId` / `getMessages` / `getCurrentConversation`）或当前值（`displayMessages` /
  `currentConversation` / `isBelowMd` / `chatMediaBubbleMaxSide`）；消息列 ref 收敛为
  `ChatViewPageComposerMobileColumnLike` / `ChatViewPageComposerDesktopColumnLike`（窄屏 `focusComposer`
  在实例上，宽屏取 `messageComposerAreaRef.current.focusComposer`）；`watch(conversationMemberProfileCacheTick)`
  改为 `useEffect` + `setMessages` 函数式更新；附件预览的 scrollTop 保存 / 恢复用 `useRef` + 双 `requestAnimationFrame`
  （替代 Vue `nextTick` + `requestAnimationFrame`）；`openActiveConversationHistory` 复用本包
  `openChatConversationHistoryDialog`（空消息提示已在该函数内经 i18n 处理）。导出 `UseChatViewPageComposerOptions` /
  `ChatViewPageComposerImApi` / `ChatViewPageComposerColumnLike` / `ChatViewPageComposerMobileColumnLike` /
  `ChatViewPageComposerDesktopColumnLike` 与返回值 `activeConversationHistoryContext` /
  `openActiveConversationHistory` / `handleMessageInputToolbarAction`（先走钱包入口再落到基础提交）等。

### `/chat` 按域移植 Vue composable（第二十一批：新建会话流程 / 会话切换与生命周期，允许清单 101 → 92）

- `chatKit/hooks/chatView/createUseChatViewNewConversationFlow.ts`：`createUseChatViewNewConversationFlow(deps)`，
  AI Agent 选择弹窗、按用户 ID 发起会话、多人聊天发起。Vue `h()` 组装组件改为 `createElement`
  （`ChatViewAgentPickerDialogContent` / `ChatNewConversationDialog` / `ChatViewMemberPickerDialogContent`
  由本包直接引入，不再经 deps 传组件）；`showHud` 改为可选注入 `deps.showHud`；标题 / 校验文案走
  `commonChatKit.newConversation.*`；Ref 改为 state + getter/setter（`newConvInlinePanel` / `newPeerUserIdInput` /
  `memberPickerIdsRaw` / `newConvSubmitting` / `aiChatAgentOptions`）。导出 `ChatViewNewConversationFlowImApi` /
  `ChatViewNewConversationFlowConversationListPanelLike` / `UseChatViewNewConversationFlowOptions` /
  `CreateUseChatViewNewConversationFlowDeps`。
- `chatKit/hooks/chatView/createUseChatViewPageConversationSwitch.ts`：
  `createUseChatViewPageConversationSwitch(deps)`，窄屏路由同步 + 会话设置 + 新建会话 + 会话列表交互 + 页面生命周期。
  路由对象拆为 `routeQuery` / `routePath` / `push` / `replace` / `back`（内部组装 `useMobileStackRouter` 的
  `MobileStackRouterDeps`）；会话设置、新建会话分别由 `deps.useChatViewConversationManage` /
  `deps.useChatViewNewConversationFlow` 注入；导出 `UseChatViewPageConversationSwitchOptions` /
  `CreateUseChatViewPageConversationSwitchDeps` / `ChatViewConversationManageHookResult` /
  `ChatViewPageConversationSwitchImApi`。另外返回 `resyncOnActivate`，替代 Vue 的 `onActivated`。
- `commonChatKit` 域新增 `newConversation` 命名空间（中英文各 5 条）：Agent 选择 / 发起会话 / 发起多人聊天标题与校验提示。

### `/chat` 按域移植 Vue composable（第二十批：聊天页流式与档案域，允许清单 104 → 101）

- `chatKit/hooks/chatView/createUseChatViewPageStreaming.ts`：`createUseChatViewPageStreaming(deps)`，
  AI 回复流 / 媒体出站管线 / @ 提及候选 / 用户档案解析的组装层（对应 Vue 同名的 core 扩展）。
  Vue `messages` / `activeId` / `conversations` / `currentConversation` 与 `*ProfileCacheTick` 改为
  `ChatViewPageStreamingCore` 上的 getter 与普通 number；`socketRef` 改为 `deps.getSocket`（缺省读
  `readImCallSocket()`）；`appendFromSideBufferRef` 改为在 `useEffect` 内写入实现、卸载时复位为 `null`；
  媒体出站管线用 ref 只创建一次（保留上传 in-flight 状态），对外仍返回 `sendToolbarPickedAsStandaloneMedia` /
  `sendVoiceMessage` / `retryFailedStandaloneMedia`。导出 `ChatViewPageStreamingCore` /
  `CreateUseChatViewPageStreamingDeps`。

### `/chat` 按域移植 Vue composable（第十九批：壳层总编排 / 单会话 IM 通道，允许清单 113 → 104）

- `chatKit/hooks/chatLayout/createUseChatLayoutShell.ts`：`createUseChatLayoutShell(deps)`，外观 / 根字号 /
  视口信号 / Tab 导航 / 「我的」Tab / chrome 状态同步 / IM Socket 生命周期总编排。Vue 的 `useRoute()` 改为
  `options.routeQuery` / `routeName` / `routePath` / `isChatMessagesRoute` / `routeImmersiveTop`；
  `provide(CHAT_LAYOUT_*)` 改由宿主用 `ChatLayoutViewportProvider` 包裹；`watch(authAccessTokenSnapshot)` →
  `onAuthTokensChanged`；`watchEffect` 同步 chrome 改为 `useEffect`；`imGatewaySocketSetup` 与
  `refreshAdminCurrentUser` 改为 deps 注入（`ensureSocketConnection` / `teardownSocket` / `refreshCurrentUser`）。
  `chatShellImmersiveMode` / `chatShellHideMobileBottomTabbar` 用 `useSyncExternalStore` 订阅，
  供可见性重算。导出 `ChatLayoutShellDeps` / `UseChatLayoutShellOptions`。
- `chatKit/hooks/chatView/createUseChatImChannel.ts`：`createUseChatImChannel(deps)`，项目房间等单会话页的
  IM Socket 绑定（new_message / message_deleted / message_sent / send_failed / AI 回复流）。Vue
  `watch(activeConversationId)` 改为内部 `useEffect`（仅按会话切换重绑），`messages.value` 读写改为
  `getMessages` / `setMessages`，`imGatewaySocketRef` 改为 `options.getSocket`。导出 `ChatImChannelHandlers` /
  `ChatImChannelDeps` / `ChatImChannelActiveWatchHooks` / `UseChatImChannelOptions` / `ChatImSocketLike`。
- `chatKit/lib/chatShellFullscreenQuery.ts`：`CHAT_SHELL_FULLSCREEN_QUERY_KEY` 与
  `chatShellIsStandaloneFullscreenQuery(query)`，替代 Vue `chatKit/lib/openChatRouteWindow` 的同名导出
  （React 侧不依赖 vue-router 的 `LocationQuery`）。

### `/chat` 按域移植 Vue composable（第十八批：根字号 / 壳层 Tab 导航 / 我的 Tab / 托盘未读 / 工作区布局偏好 / 桌面客户端下载，允许清单 128 → 113）

对应 Vue `chatKit/lib/chatPrefs/useChatRootFontSize`、`composables/chatKit/chatLayout/*`：

- `chatKit/hooks/chatLayout/useChatRootFontSize.ts`：根字号滑尺。模块级单例 + `useSyncExternalStore`
  （替代 Vue `shallowRef`），首次调用时把本地值写入 `--chat-root-font-size` 并监听 `storage` 事件跨 Tab 同步。
  导出 `ChatRootFontSize`。
- `chatKit/hooks/chatLayout/useChatShellTabNavigation.ts`：page-config 驱动的壳层 Tab。Vue 的 `useRoute()` /
  `useRouter().push()` 改为 `options.route`（缺省读 `window.location`）与 `options.navigate`；
  Vue `provide(CHAT_SHELL_TABS_KEY)` 改由宿主用 `ChatShellTabsProvider` 包裹。导出 `ChatShellTabRouteState` /
  `UseChatShellTabNavigationOptions`。
- `chatKit/hooks/chatLayout/createUseChatShellMineTab.ts`：`createUseChatShellMineTab(deps)`，「我的」Tab 头像 /
  连接角标 / 移动端图标属性。Vue 的 `adminCurrentUser` / `imGatewaySocket*` 全局 ref 改为宿主注入
  （`getCurrentUser` / `isCurrentUserLoading` / `getImGatewaySocketState`）；`computed` → `useMemo`。
  导出 `ChatShellMineTabOptions` / `ChatShellMineTabDeps` / `ChatShellMineTabbarIconProps` / `ChatShellNavMineFooterProps`。
- `chatKit/hooks/chatLayout/createUseElectronTrayUnreadBadge.ts`：`createUseElectronTrayUnreadBadge(deps)`，
  Dexie 汇总 + Socket 推送后刷新托盘未读数。Vue `onMounted` / `onUnmounted` → `useEffect`，
  `watch(authAccessTokenSnapshot)` → `onAuthTokensChanged`，`watch(imGatewaySocketRef)` → `getSocket` +
  `subscribeSocketChange`。导出 `ElectronTrayUnreadDeps`。
- `chatKit/hooks/chatLayout/createUseCodeWorkspaceLayoutPrefs.ts`：`createUseCodeWorkspaceLayoutPrefs(deps)`，
  布局 id / 面板尺寸与开关的本地持久化、终端面板开关与终端根目录。Vue `Ref` 入参改为当前值
  （`projectId` / `project`）；Vue 对面板开关的 `watch` 自动持久化改为在 setter 内持久化，
  避免 React 首次渲染把默认值回写覆盖已存偏好；`computed` → `useMemo`。导出 `UseCodeWorkspaceLayoutPrefsDeps` /
  `UseCodeWorkspaceLayoutPrefsOptions` / `CodeWorkspaceLayoutPrefs`。
- `chatKit/hooks/chatLayout/createUseChatDesktopClientDownload.ts`：`createUseChatDesktopClientDownload(deps)`，
  宽屏悬浮与设置页下载入口。`getIsBelowMd` 由 Ref 改为 getter，硬编码「桌面版」改用
  `commonChatShell.shell.desktopLabel`。导出 `ChatDesktopClientDownloadDeps`。

### `/chat` 按域移植 Vue composable（第十七批：AI 对话上传 / 分享图 / 本机号探测 / 迷你播放条 / 语音通话 / 账户设置，允许清单 154 → 128）

对应 Vue `chatKit/aiChat/*` 与 `chatKit/lib/createCarrierOneTapRuntime`：

- `chatKit/aiChat/uploadAiChatFiles.ts`：图 / 视频附件与语音上传（`AI_CHAT_UPLOAD_BUCKET`、
  `buildAiChatAttachmentOssObjectPath`、`uploadAiChatAttachmentFile(s)`、`buildAiChatVoiceOssObjectPath`、
  `uploadAiChatVoiceFile`）。Vue 的模块级 `useCwText()` 改为 `translateCwText`（纯模块不能调 hook）。
- `chatKit/aiChat/uploadChatUserAvatar.ts`：裁剪后头像上传（shared `uploadUserAvatarBlob` + React 侧 `uploadOssFileFromBrowser`）。
- `chatKit/aiChat/createCarrierOneTapProbe.ts`：运营商一键登录探测（超时降级 / hard unavailability 短路 / 原生 JSON 错误可读化）。
- `chatKit/lib/createCarrierOneTapRuntime.ts`：预取号结果缓存（仅缓存拿到本机号的成功结果）。
- `chatKit/aiChat/aiChatShareImage.ts`：消息截图与分享卡片渲染（`captureAiChatMessageImage` / `renderAiChatShareCard` /
  `toPlainSummary` / `AiChatShareCardInput`），`domToPng` 与二维码由 `configureAiChatShareImageRuntime` 注入。
- `chatKit/aiChat/createMusicMiniPlayer.ts`：`createMusicMiniPlayer(deps)` 返回 `useMusicMiniPlayer` hook，
  状态镜像与指令转发与 shared `createMediaMiniPlayer` 一致，`visible` 每次渲染求值（替代 Vue `computed`）；
  同时导出 `MusicMiniPlayerState` / `MusicMiniPlayerController` / `CreateMusicMiniPlayerDeps`。
- `chatKit/aiChat/useAiChatViewVoiceCall.ts`：`createUseAiChatViewVoiceCall(options)`，实时通话实现由宿主以稳定 hook 工厂
  （`useRealtimeVoiceCall`）注入；`onMounted` 改首帧 `useEffect`，挂断即关浮层的收尾与 Vue 一致。
- `chatKit/aiChat/useAiChatSystemSettingsAccount.ts`：`createUseAiChatSystemSettingsAccount(options)`，设置页账户区
  （登录 / 退出 / 注销、头像裁剪上传、手机号与微信绑定）。Vue 的 `adminCurrentUser` / `useUserApi` /
  `useAccountBind` 能力全部改为 deps 注入（`getCurrentUser` / `refreshCurrentUser` / `applyCurrentUser` /
  `updateMe` / `closeMe` / `sendBindPhoneSms` / `bindPhone` / `wechatBindDeps` / `canOfferWechatBind`）；
  `computed` 改为渲染期求值，`watch(authAccessTokenSnapshot)` 改为订阅 `onAuthTokensChanged`；
  导出 `PushAiChatNarrowFormPage` / `AiChatSystemSettingsAccount`。

### `/chat` 按域移植 Vue composable（第十六批：AI 对话页栈，允许清单 168 → 154）

对应 Vue `chatKit/aiChat/*`，React 侧落在 `chatKit/aiChat/*`；Vue 的 `Ref` 一律改为 getter / setState，
`createUseXxx` 工厂保留原名并返回 hooks：

- `chatKit/aiChat/useAiChatStreamBridge.ts`：`createUseAiChatStreamBridge()` → `AiChatStreamBridge`。
  流式「后台状态 × 视图绑定」桥，`sending` / `streamingAssistant` 改为只读 getter + 可变内核
  （`useSyncExternalStore` 语义），回调内读到的始终是最新值；新增 `setStreamingAssistant` 替代 Vue 的
  `streamingAssistant.value = ...`。pending 流表、abort 归属、切换会话后回绑逻辑与 Vue 逐行一致。
- `chatKit/aiChat/useAiChatSessionController.ts`：`createUseAiChatSessionController(deps)` →
  `AiChatSessionController`。会话增删、选择（含 pending 流回放）、流式会话落库接管、草稿态切换；
  会话列表复用 React 侧 `useAiChatSessionListActions`，deps 注入其右键菜单 / 重命名能力；
  `modelSyncPaused` 的解除改用「一帧后再复位」，对应 Vue 的 `nextTick`。
- `chatKit/aiChat/useAiChatPageLoaders.ts`：`createUseAiChatPageLoaders()` → `AiChatPageLoaders`。
  推荐词（280ms 防闪圈）/ 模型 / 知识库 / 会话列表与登录后统一刷新，推荐词与列表状态均带卸载保护。
- `chatKit/aiChat/aiChatSendStreamHandlers.ts`：`createAiChatSendStreamHandlers(ctx)`，SSE `onStarted` /
  `onSession` / `onDelta` / `onDone` / `onError` 与 Vue 一致，`Ref` 入参换成 `getMessages` / `setMessages` /
  `getSelectedModelId`。
- `chatKit/aiChat/useAiChatSendPipeline.ts`：`createUseAiChatSendPipeline()` → `AiChatSendPipeline`。
  流式发送、停止 / 重试 / 分叉编辑、语音转写后发送；停止兜底把 Vue `Ref` 结构适配为 `{ value }` 代理，
  直接复用 shared 的 `finalizeAiChatStoppedStream`。
- `chatKit/aiChat/useAiChatPage.ts`：`createUseAiChatPage(deps)` → `AiChatPage`。页面编排：模型选择、
  会话 / 路由同步、流式桥、语音预览、发送链路与页面级状态（标题、欢迎页、加载态、编辑预填）；
  路由与消息分页作为 hook 注入（`useSessionRoute` / `useMessageHistory`，后者额外提供 `setMessages`），
  登录态切换改用 shared `onAuthTokensChanged` 订阅。

配套（同批新增，随 AI 页栈导出）：

- `chatKit/hooks/aiChat/useAiChatModelSelection.ts`：shared `useBrowserAiChatModelSelection` 的 React 版
  （模型 / 温度 / 工具开关），导出 `AiChatModelTool`。
- `chatKit/hooks/aiChat/useAiChatVoicePreview.ts`：shared `useBrowserAiChatVoicePreview` 的 React 版
  （本地语音条预占 / 释放 objectURL / 原位补文字）。
- `hooks/useAiChatSessionListActions.ts` 新增 `sortSessions(list)`：按置顶偏好排序但不写回宿主 state，
  供会话控制器在「消息后置顶排序」时避免读到过期的 `sessionsRef`。

### `/chat` 按域移植 Vue composable（第十五批：会话发送栈，允许清单 172 → 168）

- `chatKit/hooks/chatView/useImConversationSendStack.ts`：`createUseImConversationSendStack(deps)`
  （对应 Vue 同名工厂），把 React 侧已有的 `useChatViewOutboundDispatch`（出站分发）、
  `useChatViewMessageComposerSubmit`（发送编排）与新的 `useChatViewAiReplyStream`（AI 回复流）
  组装成会话页共用的发送栈；返回字段与 Vue 一一对应。
  - deps：`getAuthSub` / `getAdminImDb`（`DexieDatabase | null`）/ `createChatViewOutboundImApi` /
    `chatViewOutboundDeps` / `getSocket` / `emitJoinConversation`。
  - options：Vue 的 `activeId` / `messages` / `conversations` Ref 改为 `getActiveId` / `getMessages` /
    `setMessages` / `aiReplyStream.getConversations`；`localMediaPreviewUrls` 与本栈内 `imApi` 用
    `useRef` 只初始化一次（与 Vue setup 期只建一次等价）。
  - 默认 `patchActiveConversationMessageFromImRow` / `...ByClientId` 保留：本地媒体 objectURL 水合 +
    `applyIncomingImRowToImMessages` 合并；`removePendingOutbound` 同步取回队列项后清消息与 Dexie 草稿。
  - 导出 `ImConversationSendStackDeps` / `ImConversationAiReplyStreamOptions` /
    `UseImConversationSendStackOptions`。

### `/chat` 按域移植 Vue composable（第十四批：AI 回复流出站队列 / 流式渲染 / 中断，允许清单 184 → 172）

对应 Vue `composables/chatKit/chatView/aiReplyStream/*`，React 侧落在
`chatKit/hooks/chatView/aiReplyStream/`；Vue 的 `Ref` / `computed` 一律改为 getter + `useState`：

- `chatViewAiReplyStreamTypes.ts`（补齐）：新增 `UseChatViewAiReplyStreamOptions`
  （`getMessages` / `setMessages` / `getActiveId` / `getConversations` / `getCurrentConversation` /
  `getStreamSenderProfileEpoch` / `getSocket`）与 `AiReplyStreamSocket`（`retry_agent_reply` /
  `stop_agent_reply` 需要 ack，`ImCallSocketLike.emit` 只有 payload，故用结构子集承载）。
- `useChatViewAiReplyStreamQueue.ts`：AI 回合忙时的出站 hold、`awaitingAiReplyByConversation`、
  `pendingOutboundQueue`（`useRef` 镜像保证 `removePendingOutbound` 仍能同步返回被移除项）、
  `enqueueOrDispatchOutbound` / `flushPendingOutboundQueue`；Vue
  `watch([activeAiStreamRunId, awaitingAiReplyForActive])` 改为 `useEffect`。
- `useChatViewAiReplyStreamRendering.ts`：side buffer 落气泡（`discard_persisted_duplicate` 分支在
  `setMessages` 更新器内原子完成）、displaySpec 同步、agent proxy 状态回填、`onRetryAgentProxy`。
- `useChatViewAiReplyStreamAbortControl.ts`：本地停止标记（`useRef`，不需要重渲染）+
  `stop_agent_reply` emit + 放行待发队列。
- `useChatViewAiReplyStreamTransport.ts`：`ai_reply_start` / `_delta` / `_thought_delta` / `_done` 的
  缓冲与落盘；`agentRunStateEpoch.value += 1` 改为 `bumpAgentRunStateEpoch()`。
- `useChatViewAiReplyStreamToolCalls.ts`：`ai_reply_tool_start` / `_tool_done`（含 `fileChange` 合并）/
  `_task_note`。
- `useChatViewAiReplyStream.ts`：总入口，持有 `streamDisplay` / `agentRunState` / side buffer（`useRef`
  只建一次），返回 `activeAiStreamRunId` / `aiReplyingByConversationId` / `isConversationAiReplying` /
  `outboundHoldActive` / `isMessageInputDisabled` / 全部事件处理器；socket 监听用 WeakSet 去重后
  每次渲染补绑（宿主可能在登录后才注入 socket），`emitJoinConversation` 仅在 `activeId` 变化时调用。

### `/chat` 按域移植 Vue composable（第十三批：输入框草稿 / 消息转发 / 内联附件发送，允许清单 199 → 184）

- `components/CwChatMessageComposer/chatComposerDraftUtils.ts`：`readComposerDraftHtml` /
  `writeComposerDraftHtml`，React 侧入参为 `CwChatMessageComposerHandle`；同时给
  `CwMessageInputEditorCommands` 补 `setContent(html, emitUpdate?)`（对应 Vue 的 tiptap
  `editor.commands.setContent`），草稿恢复才有等价能力。
- `chatKit/hooks/chatView/useChatConversationComposerDraft.ts`：按会话存取草稿、编辑防抖 400ms 落 Dexie、
  `pagehide` 兜底 flush。Vue 的 `watch(activeId, { flush: 'sync' })` 改为「编辑器 `input` 事件维护
  HTML 快照」，切会话时用快照落旧会话、清空输入框、再恢复新会话；窄屏 list/detail 进出一一对应。
  导出 `UseChatConversationComposerDraftOptions` / `UseChatConversationComposerDraftResult`。
- `chatKit/hooks/chatView/useChatMessageForward.ts`：`createUseChatMessageForward(deps)` 工厂（选人弹层
  `openForwardPicker` 注入）+ 单条 / 批量合并 / 批量逐条转发，HUD、落库、逐会话发送队列与 Vue 一致；
  导出 `ForwardBatchMode` / `UseChatMessageForwardOptions` / `CreateUseChatMessageForwardDeps`。
- `chatKit/functions/chat/lib/uploadPendingImagesInImRichHtml.ts`：发送前把 HTML 内 `data:` 图片上传
  并替换 src（与 Vue 同名模块一致）。
- `chatKit/hooks/useChatInlineAttachmentsSubmit.ts`：Composer 发送主流程（附件先落占位再逐张上传并回写进度、
  `data:` 内联图上传、mock 分支转 dataURL）；Vue 的 `activeId: Ref` 改为 `getActiveId()`。
- `chatKit/hooks/chatView/useChatViewMessageComposerSubmit.ts`：文本 / 表情 / 工具栏附件的出站编排
  （乐观写入 + Dexie 落库 + 入队分发）；`messages: Ref` 改为 `setMessages(updater)`，其余 getter 与 Vue 一一对应。
  导出 `PendingOutboundQueueItem` / `UseChatViewMessageComposerSubmitOptions` / `UseChatViewMessageComposerSubmitResult`。

### `/chat` 按域移植 Vue composable（第十二批：OSS 直传 / 媒体出站管线，允许清单 221 → 199）

- `chatKit/functions/chat/lib/ossSignedUpload.ts`：OSS 签名直传的浏览器实现（与 Vue 同名模块一致）。
  惰性读取 `configureOssSignedUploadRuntime` 注入的 `buildApiUrl` / `waitForPendingTokenRefresh` /
  `createAuthRequestInit` / `fetchWithAuthRecovery` / `parseErrorAndThrow` / `doFetch`，
  导出 `tryRequestCosStsCredential` / `requestOssSignedUploadUrl` /
  `putSupabaseSignedUploadWithProgress` / `putRawSignedUploadWithProgress` 与四个 payload 类型。
- `chatKit/lib/ossClientUpload.ts`：`uploadOssFileFromBrowser`（首次调用时注入 `cosConstructor`，
  未注入时抛「请在 app 入口调用 configureOssSignedUploadRuntime」）。
- `chatKit/hooks/chatView/chatViewMediaOutboundOssUpload.ts`：OSS 上传（含视频封面）+ 进度回传 +
  失败重试（`IM_MEDIA_UPLOAD_MAX_ATTEMPTS`）与落库；`messages` 的按下标回写改为不可变 `setMessages`。
  导出 `ChatViewMediaUploadReg` / `CreateChatViewMediaOssUploadRunnerOptions` / `createChatViewMediaOssUploadRunner`。
- `chatKit/hooks/chatView/chatViewMediaOutboundQueueRun.ts`：并发队列（inflight 去重）、注册 + 上传串联、
  本地 pending 续传与失败重试（`retryFailedStandaloneMedia`）。导出
  `CreateChatViewMediaQueueRunOptions` / `createChatViewMediaQueueRun`。
- `chatKit/hooks/chatView/createChatViewMediaOutboundPipeline.ts`：管线工厂，组装
  「选择校验 → 本地草稿 → 注册/上传 → 队列调度与重试」，导出
  `ChatViewMediaOutboundPipeline` / `ChatViewMediaOutboundPipelineImApi` /
  `ChatViewMediaOutboundPipelineOptions` / `createChatViewMediaOutboundPipeline`。

### `/chat` 按域移植 Vue composable（第十一批：消息 hydrate / 编辑截断 / 会话侧栏 / 入站实时，允许清单 236 → 221）

- `chatKit/hooks/chatView/useChatViewMessageHydration.ts`：Dexie 媒体本地化 + 发送者资料合并 + @ 提及解析
  （`hydrateAndMapMessages` / `imRowsToChatMessagesWithProfiles` / `ensureConversationMemberProfiles` /
  `refreshConversationMessages` / `patchActiveConversationMessageFromImRow` / `patchActiveConversationMessageByClientId`）。
  两个缓存版本号 Ref 改为 React state；`messages` / `activeId` 改为 getter + setter，
  `messagesHasOlder` 改为 `getMessagesHasOlder` / `setMessagesHasOlder`。
  导出 `AppendFromSideBufferRef` / `ChatViewMessageHydrationImApi` / `UseChatViewMessageHydrationOptions`。
- `chatKit/hooks/chatView/useChatViewPageMessageList.ts`：媒体上传展示态 + hydrate + 会话/消息同步的聚合入口
  （`displayMessages` / `appendFromSideBufferRef` / `onLoadOlderImMessages` 等）。
  `route` / `router` 改为 `getRouteQuery` / `getRoutePath` / `replaceRoute` 注入。
- `chatKit/hooks/chatView/useChatOwnMessageEdit.ts`：编辑自己的消息 → 截断尾部并重发；
  先停 AI 回复、清空待发队列、按查看者权限校验可删范围，再按 200 条分批 `softDeleteMessagesBatch`。
  导出 `ChatOwnMessageEditImApi` / `UseChatOwnMessageEditOptions`。
- `chatKit/hooks/chatView/useChatViewConversationSidebar.ts`：会话右键菜单（置顶 / 免打扰 / 移除 / 删除）与
  点选会话（窄屏写路由、桌面清 `?c=`）。复用 `lib/showConfirmAfterContextMenu` 与 React 侧 `showCwContextMenu`。
  导出 `UseChatViewConversationSidebarOptions`。
- `chatKit/hooks/chatView/useChatViewImInboundHandlers.ts`：`new_message` / `message_deleted` /
  `conversation_messages_cleared` / `conversation_deleted` 落到 Dexie 与 UI（含窄屏/宽屏本地降级分支）。
  导出 `UseChatViewImInboundHandlersOptions`。
- `chatKit/hooks/chatView/useChatViewPageRealtime.ts`：入站处理 + 服务端 ack 后补记已读 + 桌面通知 + socket 绑定。
  Vue 的 `watch(imGatewaySocketRef)` 改为返回 `setupImSocket`（宿主在 token 刷新建连后调用；
  `useChatViewImSocket` 内部 WeakSet 去重），首帧 socket 已存在时自动绑定。
  导出 `UseChatViewPageRealtimeOptions`。

### `/chat` 按域移植 Vue composable（第十批：会话列表同步 / 消息历史 / 消息交互 / 页面生命周期，允许清单 264 → 236）

- `chatKit/hooks/chatView/useChatViewConversationListSync.ts`：Dexie 缓存回读、服务端拉取（并发去重）、
  路由 `?c=` 清理与活跃会话对齐、`buildConversationListAssemblyOpts`。
  导出 `ChatViewConversationListSyncImApi` / `UseChatViewConversationListSyncOptions`。
  - Vue 的 `route` / `router` 改为注入 `getRouteQuery()` / `getRoutePath()` / `replaceRoute()`；
    `conversations` / `activeId` / `messages` / `mobileChatStack` 改为 getter + setter（`clearMessages` 清空消息）。
- `chatKit/hooks/chatView/useChatViewMessageHistoryLoad.ts`：本地 Hydrate → 服务端分页 → 已读回写 →
  上滑加载更早消息 → 首屏不足一屏自动补拉。导出 `ChatViewMessageHistoryImApi` /
  `UseChatViewMessageHistoryLoadOptions`。
  - `messagesHasOlder` 由本 hook 持有并返回（Vue 侧由页面创建 Ref 传入，等价），异步流程用内部 ref 读最新值。
  - Vue 的 `nextTick()` 改为等一帧（`requestAnimationFrame`），用于 prepend 后恢复滚动锚点与补拉测量。
- `chatKit/hooks/chatView/useChatViewConversationSync.ts`：组合上两个 module，
  导出 `ChatViewConversationSyncImApi` / `UseChatViewConversationSyncOptions`。
- `chatKit/lib/chatConversationListUi.ts`：`imToChatConversation` / `mapImConversationsToChatUi`
  的 shared binder 绑定（默认头像 + EmojiOne 摘要环境），与 Vue 同一套 shared 实现。
- `chatKit/lib/imConversationOnlinePresence.ts`：`requestConversationOnlineUsers`，Socket 走
  `configureImCallRuntime({ ensureSocketConnection })` 注入（React 侧无 socket 单例）。
- `chatKit/lib/refreshConversationOnlinePresence.ts`：`replaceConversationsPreservingDualOnline` /
  `refreshDualConversationOnlinePresence`。Vue 直接改 `target.isOnline`，React 改为
  `setConversations(prev => ...)` 生成新数组；导出 `ConversationListSetter`。
- `chatKit/hooks/chatView/useChatViewMessageDeleteActions.ts`：单条 / 批量软删除（服务端
  `softDeleteMessage(sBatch)` + Dexie + 列表过滤）。导出 `ChatViewMessageSurfaceImApi` /
  `UseChatViewMessageDeleteActionsOptions`。
- `chatKit/hooks/chatView/useChatViewMessageContextMenu.ts`：右键菜单、移动端长按工具条、
  多选批量菜单（`showCwContextMenu` 命令式根，锚点 / 工具条布局 / 多选桌面批量与 Vue 一致）。
  导出 `UseChatViewMessageContextMenuOptions`。
- `chatKit/hooks/chatView/useChatViewMessageSurface.ts`：组合附件预览与右键菜单，
  markdown 图片菜单先关消息菜单再开图菜单；按 Vue 入口只导出 hook 与
  `ChatViewMessageMultiSelectState` / `UseChatViewMessageSurfaceOptions`（`*` 导出会让
  `ChatViewMessageSurfaceImApi` 二义）。
- `chatKit/hooks/chatView/useChatViewPageLifecycle.ts`：命令式跳转绑定、初始化顺序
  （清理 sending → 草稿 → 会话同步 → Socket）、窄屏切换重算气泡尺寸、`pagehide` 与卸载清理。
  Vue 的 `onActivated` / `onDeactivated` 无 React 等价物，改由宿主调用返回的
  `resyncOnActivate()`；导出 `UseChatViewPageLifecycleOptions`。
- `chatKit/hooks/chatView/useChatViewportShell.ts`：列 ref 解析（穿透 Column → ListArea）、
  贴底滚动、媒体气泡尺寸观察、头像 / @ 资料弹层。Vue 模板 ref 的 `watch` 改为
  `setupMessageColumnRefsSync` + 窄屏切换 effect；导出 `ChatViewColumnExposed` /
  `ChatViewportShellColumnSyncOptions` / `ChatViewMessageColumnRef`。

### `/chat` 按域移植 Vue composable（第九批：红包 / 转账 / 钱包消息聚合，允许清单 270 → 264）

- `chatKit/hooks/chatView/useChatWalletRedEnvelopeFlow.ts`：领取红包（并发去重 + lucky 二次 sync）、
  服务端红包消息落库并合并进列表、红包详情浮层与开红包浮层。
  导出 `UseChatWalletRedEnvelopeFlowOptions`。
  - Vue 的 `defineComponent` + `computed(messages)` + `watch` 改为 React 宿主组件
    `ChatRedEnvelopeDetailHost`：用 `useSyncExternalStore(subscribeMessages, getMessageById)` 订阅消息
    变化，`useEffect([envelope])` 等价于 `onMounted` + `watch`。
  - `messages.value = ...` 改为注入 `setMessages(updater)`，并为详情浮层新增
    `subscribeMessages`（宿主未提供时退化为只读快照）。
  - 新增 i18n key：`chatIm.redEnvelope.loading`（原 Vue 侧硬编码「加载中…」）、
    `chatIm.walletFlow.claiming`。
- `chatKit/hooks/chatView/useChatWalletSendFlow.ts`：工具栏 `transfer` / `red_envelope` 入口 →
  打开钱包发送浮层 → 支付密码校验后发 IM 消息并合并回列表。导出 `UseChatWalletSendFlowOptions`。
  - `activeId` / `currentConversation` Ref 改为 getter；`sendingWallet` 在 Vue 侧从未置 true，
    这里返回同形布尔值 `false`。
  - 可用余额在 Vue 里读的是打开瞬间的 `ref`（命令式弹窗不会因之后赋值重渲染）；React 侧改为
    `WalletSendHostBridge` 组件自身 effect 拉取，余额到达后正常显示。
  - 原硬编码文案「请先选择会话 / 会话无其他成员，无法转账 / 转账成功 / 红包已发送」改为
    `chatIm.walletFlow.*`。
- `chatKit/hooks/chatView/useChatWalletMessageFlow.ts`：聚合红包 / 转账两条流程，
  工具栏动作与气泡点击（转账金额提示走 `chatIm.walletFlow.transferSentAmount` /
  `transferReceivedAmount`）。导出 `UseChatWalletMessageFlowOptions`。

### `/chat` 按域移植 Vue composable（第八批：用户资料解析 / 会话列表展示模型，允许清单 274 → 270）

- `chatKit/hooks/chatView/useChatViewChatProfiles.ts`：@ 提及昵称、转发/回复昵称、转账收款人候选
  （单聊从 Dexie 会话成员或最近消息推断对端，多聊读成员资料缓存并按姓名排序）。
  导出 `ChatViewChatUserProfile` / `ChatTransferMemberOption` / `UseChatViewChatProfilesOptions`。
  - 所有响应式入参改为 getter（`getActiveId` / `getCurrentConversation` / `getMessages` /
    `getChatMentionLabelResolver` / `getChatMentionProfileResolver`），Vue 的
    `conversationMemberProfileCacheTick` 不再需要（React 每次调用直接读 Map）。
  - 原先硬编码的「我」「聊天」改为 i18n key（新增 `commonChatKit.chatProfiles.me` /
    `conversationFallbackName`）。
- `chatKit/hooks/chatView/useChatViewConversationListModel.ts`：本地偏好合并 + 置顶排序 + 过滤后
  活跃会话对齐与按需重载消息。导出 `ChatConversationLocalPrefs` /
  `UseChatViewConversationListModelOptions`。
  - `activeId` Ref 改为 `activeId` + `setActiveId`，`messages.value = []` 改为注入 `clearMessages()`，
    `messages.value.length` 改为 `getMessageCount()`。
  - Vue 的 `watch(fingerprint, { flush: 'post' })` 改为 hook 内部 effect：
    `setupConversationListFilterWatch(loadMessages)` 只登记回调，指纹变化后执行，首帧不触发。
  - `syncActiveConversationWithListFilter` 返回对齐后的 activeId，供
    `applyConversationListFilterAndMaybeLoad` 直接使用（React 的 setState 不会立刻回流）。

### `/chat` 按域移植 Vue composable（第七批：出站分发 / 窄屏路由同步 / 附件预览，允许清单 286 → 274）

- `chatKit/hooks/chatView/useChatViewOutboundDispatch.ts`：出站发送全链路（乐观更新打戳 → 会话内串行发送 →
  socket `send_message` 或 HTTP 兜底 → ACK 合并 / 失败标记 / 重试 / 退出前 abandon）。
  导出 `ChatViewOutboundImApi` / `ChatViewOutboundSocket` / `ChatViewOutboundDexieDeps` /
  `ChatViewOutboundDeps` / `UseChatViewOutboundDispatchOptions`。
  - Vue 的 `socketRef: Ref` 改为 `deps.getSocket()`、`activeId: Ref` 改为 `getActiveId()`；
    `outboundInflight` 由 `useRef` 持有，跨渲染保持同一实例。
- `chatKit/hooks/chatView/createChatViewOutboundDeps.ts`：站点依赖装配（登录用户 + socket 读取 + Dexie 动作），
  导出 `CreateChatViewOutboundDepsOptions`。
- `chatKit/hooks/chatView/useChatViewMobileRouteSync.ts`：query.c 驱动 list ↔ detail、conv_manage 驱动
  manage 面板、`mobileBackFromManage` / `mobileBackToList` 走 history 回退。React 侧路由能力由宿主注入
  （`routeQuery` / `routePath` / `replace`），state 用 setter 回写；首个 c 变更的 watch 保持 Vue 的非 immediate 语义。
- `chatKit/hooks/chatView/useChatViewMessageAttachmentPreview.ts`：全屏图片预览（打开前先关掉上一个）、
  markdown 代码块复制、内联附件弹窗、合并转发详情下钻。Vue 的 `download` 回调在 React 侧由
  `CwAttachmentPreview` 内部 `triggerAttachmentGalleryDownload` 统一处理，右键菜单复用既有
  `openChatAttachmentPreviewContextMenu`（含下载项，是 Vue 实现的行为超集）。
- `chatKit/lib/chatReadonlyMessageActions.ts`：只读消息列表（聊天记录 / 合并转发详情）动作实现，
  与 Vue 同名文件一一对应（`downloadByUrl` / `resolveFileDownloadProgress` / `revealLocalFile` /
  `copyMessageContent` / `showCopyFeedback`）。

### `/chat` 按域移植 Vue composable（第六批：IM Socket 数据面，允许清单 289 → 286）

- `chatKit/hooks/chatView/chatViewAiReplyStreamTypes.ts`：`AiReplyStreamPayload`（与 im socket 事件字段一致）。
- `chatKit/hooks/chatView/useChatViewImSocket.ts`：`new_message` / `message_deleted` /
  `conversation_messages_cleared` / `conversation_deleted` / `message_sent` ack 落库 / `send_failed` /
  `ai_reply_*` 全量绑定，WeakSet 保证同一 socket 只绑一次。
  - socket 取 `ensureImCallSocketConnection()`（宿主导入 `configureImCallRuntime`），**不**把
    `imGatewaySocketSetup` 搬进组件库 —— Vue 侧该模块本就按 app 分叉，且 react-ui 未安装
    `socket.io-client`，此处沿用既有「运行时注入」约定。
  - Vue 的 `activeId` Ref 改为普通值（每次绑定回调从 `optionsRef` 读最新值），
    `conversations` 在 Vue 实现里并未使用，故未纳入 React 选项。
  - 另导出 React 侧 `AiReplyDeltaPayload`。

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
- `chatIm` 文案域补齐到与 Vue 全量一致（142 个 key：通话、远程协助、红包、转账、会话管理、应用更新、用户资料）；
  通话 / 远程协助的状态行与提示另补 `call.status.*` / `call.toast.*` / `remoteAssist.status.*` /
  `remoteAssist.toast.*`（Vue 侧为 composable 内硬编码中文，React 侧改走 i18n，中英各一套）。

### 新增 `@zengchaowu/react-ui/chat` 运行时入口（对齐 `@zengchaowu/vue-ui/chat`）

`packages/react-ui/src/chatKit/index.ts` → `dist/chatKit/index.js`（`.d.ts` 同步生成），对外导出通话 / 远程协助的
注入、状态与命令式能力：

- 运行时：`configureImCallRuntime` / `readImCallRuntimeConfig` / `readImCallSocket` / `readImCallProductName` /
  `readImCallText` / `ensureImCallSocketConnection` / `isImCallDev` / `readImCallProjectMachineId` /
  `readImCallElectronApi`，类型 `ImCallRuntimeConfig` / `ImCallSocketLike` / `ImCallSocketHandler`。
- 通话：`useImCallSession` / `imCallSession` / `startCall|startVoiceCall|startVideoCall` /
  `acceptIncomingCall|rejectIncomingCall|cancelOutgoingCall|hangUpCall` / `toggleCallMainView` /
  `toggleCallCamera|switchCallCamera|toggleCallMute` / `bindImCallSignaling` / `setupImCallSignaling` /
  `updateImCallSession` / `setImCallLocalStream|setImCallRemoteStream` / `registerImCall*Element`。
- 远程协助：`useImRemoteAssistSession` / `startRemoteAssist` / `fetchAssistPeerMachines` /
  `acceptIncomingRemoteAssist|rejectIncomingRemoteAssist|cancelOutgoingRemoteAssist|endRemoteAssist` /
  `beginHostScreenShare` / `requestRemoteControl|grantRemoteControl|denyRemoteControl|revokeRemoteControl` /
  `sendRemoteControlMessage` / `configureImRemoteAssistHandlers` / `bindImRemoteAssistSignaling` /
  `setupImRemoteAssistSignaling` / `setImRemoteAssistRemoteStream`。
- 互斥 / 工具栏 / 命令式：`isImCallSessionActive|isImRemoteAssistSessionActive`、
  `useChatViewCallToolbarActions`、`openRemoteAssistTypeSheet`、`openRemoteAssistTargetMachineSheet`、
  `openImPeerProfileDialog`、`navigateToChatConversation`（+ `bindChatSelectConversation` /
  `bindChatConversationNavigate` / `bindChatConversationFallbackHref`）、`openChatConversationWithPeer`。

通话 / 远程协助本轮补全到与 Vue 等价：`call_*` / `assist_*` 信令、offer/answer/ICE 与 candidate 队列、
`getUserMedia` 本地采集与摄像头开关 / 翻转（`replaceLocalVideoTrack`）、远端轨道合流、
`getDisplayMedia` 屏幕共享与轨道结束监听、`RTCDataChannel` 远程控制通道、45s / 60s 连接超时、多设备
`targetMachineId` 定向接听与 `assist_handled_elsewhere`。内部新增 `chatKit/hooks/imRealtimeBusy`、
`imCallWebRtc`、`imRemoteAssistWebRtc`、`imRemoteAssistControlChannel`。

宿主接入方式（等价 Vue 侧）：入口先 `configureImCallRuntime({ getSocket, ensureSocketConnection, productName, ... })`
注入带 `on` / `off` 的真实 socket，再各调用一次 `setupImCallSignaling()` 与 `setupImRemoteAssistSignaling()`。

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
- 通话 / 远程协助的 socket 为结构类型 `ImCallSocketLike`（未安装 `socket.io-client`），宿主传入真实 `Socket`；
  Electron 键鼠注入走 `readImCallElectronApi()` 注入，未注入时远程控制按 `desktop-required` 拒绝（与 Vue 浏览器端一致）。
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