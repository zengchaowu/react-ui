/**
 * 库构建专用入口：触发自研文档编辑器（BsDocumentEditor）的 preserveModules 产物。
 *
 * 该组件只按 AGENTS.md 5.6 走子路径（`@zengchaowu/react-ui/BsDocumentEditor`），不进根入口，
 * 也不进设计器组件注册表；本文件只用于让 Rollup 生成对应组件 chunk（与 `tp-entries.ts` 同款）。
 */
export * from './components/BsDocumentEditor'
