#!/usr/bin/env node
/**
 * Tp 重型组件不得从主入口 barrel 导出或导入，须走子路径（如 @zengchaowu/react-ui/TpCodeEditor）。
 *
 * 对应 AGENTS.md §5.6：带三方运行时依赖（three / mermaid / codemirror / monaco / leaflet 等）
 * 的组件只能从子路径暴露，根入口 `export *` 会让「整体引入根包」的项目被迫补装子包。
 */
import fs from 'node:fs'
import path from 'node:path'

const pkgRoot = path.resolve(import.meta.dirname, '..')
const srcIndex = path.join(pkgRoot, 'src/index.ts')
const distIndex = path.join(pkgRoot, 'dist/index.js')
const workspacePackages = path.resolve(pkgRoot, '..')

const TP_MAIN_EXPORT_RE = /export\s+\*\s+from\s+['"]\.\/components\/Tp/g
const TP_BARREL_IMPORT_RE =
  /import\s+(?:type\s+)?\{[^}]*\bTp[A-Z][A-Za-z0-9]*[^}]*\}\s+from\s+['"]@zengchaowu\/react-ui['"]/g

function walkSourceFiles(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) {
      if (name === 'node_modules' || name === 'dist' || name === '.git') continue
      walkSourceFiles(full, out)
    } else if (/\.(ts|vue|tsx|jsx)$/.test(name)) {
      out.push(full)
    }
  }
  return out
}

let failed = false

function report(file, message) {
  failed = true
  console.error(`[check:tp-subpath] ${file}: ${message}`)
}

for (const file of [srcIndex, distIndex]) {
  if (!fs.existsSync(file)) continue
  const text = fs.readFileSync(file, 'utf8')
  if (TP_MAIN_EXPORT_RE.test(text)) {
    report(path.relative(pkgRoot, file), 'Tp 组件不得从主入口 export *，请改用 package.json 子路径')
  }
}

if (fs.existsSync(workspacePackages)) {
  for (const pkgDir of fs.readdirSync(workspacePackages)) {
    const pkgPath = path.join(workspacePackages, pkgDir)
    if (!fs.statSync(pkgPath).isDirectory()) continue
    if (pkgDir === 'react-ui') continue
    const srcDir = path.join(pkgPath, 'src')
    if (!fs.existsSync(srcDir)) continue

    for (const file of walkSourceFiles(srcDir)) {
      const rel = path.join(pkgDir, path.relative(srcDir, file))
      const text = fs.readFileSync(file, 'utf8')
      for (const match of text.matchAll(TP_BARREL_IMPORT_RE)) {
        report(rel, `请改为子路径导入，例如 @zengchaowu/react-ui/TpCodeEditor（当前: ${match[0].trim()}）`)
      }
    }
  }
}

if (failed) process.exit(1)

console.log('[check:tp-subpath] ok')