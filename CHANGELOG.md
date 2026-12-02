# @zengchaowu/react-ui CHANGELOG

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