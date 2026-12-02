/**
 * 库构建专用入口：触发办公文档编辑器（PDF / PPT / DOCX / XLSX）的 preserveModules 产物。
 * 它们运行时依赖 optional peer `@zengchaowu/ui-shared-pdf` / `@zengchaowu/ui-shared-office`，
 * 按 AGENTS.md 5.6 只允许子路径导入（`@zengchaowu/react-ui/CwPdfEditor` 等），不进根入口。
 * 该文件不对外导出，仅用于让 Rollup 生成对应组件 chunk（与 `tp-entries.ts` 同款）。
 */
export * from './components/CwDocxEditor'
export * from './components/CwExcelEditor'
export * from './components/CwPdfEditor'
export * from './components/CwPptEditor'