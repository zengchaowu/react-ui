#!/usr/bin/env node
/**
 * 校验 react-ui 的 `/chat` 运行时入口是否覆盖 vue-ui 的 `/chat` 入口导出。
 *
 * 规范：Vue ⊆ React（允许超集，禁止缺失）。
 * - vue: packages/vue-ui/src/chatKit/index.ts
 * - react: packages/react-ui/src/chatKit/index.ts
 * - allowlist: scripts/chat-export-parity-allowlist.json（每条写明 Vue 专属原因）
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(__dirname, '..')
const repoRoot = resolve(pkgRoot, '..', '..')

const VUE_INDEX = resolve(repoRoot, 'packages/vue-ui/src/chatKit/index.ts')
const REACT_INDEX = resolve(pkgRoot, 'src/chatKit/index.ts')
const ALLOWLIST_FILE = resolve(__dirname, 'chat-export-parity-allowlist.json')

function loadTypeScript() {
  const candidates = [
    resolve(pkgRoot, 'node_modules/typescript'),
    resolve(repoRoot, 'node_modules/typescript'),
  ]
  for (const base of candidates) {
    try {
      return createRequire(base + '/package.json')('typescript')
    } catch {
      // try next
    }
  }
  throw new Error('typescript not found (install at repo root or in react-ui)')
}

function collectExports(ts, file) {
  const program = ts.createProgram([file], {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    skipLibCheck: true,
    noResolve: false,
  })
  const checker = program.getTypeChecker()
  const sourceFile = program.getSourceFile(file)
  if (!sourceFile) throw new Error(`cannot read ${file}`)
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile)
  if (!moduleSymbol) return new Map()

  const result = new Map()
  for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
    const name = symbol.getName()
    if (name === 'default') continue
    let resolved = symbol
    if (symbol.flags & ts.SymbolFlags.Alias) {
      try {
        resolved = checker.getAliasedSymbol(symbol)
      } catch {
        resolved = symbol
      }
    }
    const flags = resolved.flags
    result.set(name, (flags & ts.SymbolFlags.Value) !== 0 ? 'value' : 'type')
  }
  return result
}

if (!existsSync(VUE_INDEX)) throw new Error(`missing ${VUE_INDEX}`)
if (!existsSync(REACT_INDEX)) throw new Error(`missing ${REACT_INDEX}`)

const allowled = existsSync(ALLOWLIST_FILE)
  ? new Set(Object.keys(JSON.parse(readFileSync(ALLOWLIST_FILE, 'utf8')).allow ?? {}))
  : new Set()

const ts = loadTypeScript()
const vue = collectExports(ts, VUE_INDEX)
const react = collectExports(ts, REACT_INDEX)

const vueOnly = [...vue.keys()].filter((n) => !react.has(n) && !allowled.has(n)).sort()
const vueOnlyAllowed = [...vue.keys()].filter((n) => !react.has(n) && allowled.has(n)).sort()
const staleAllowed = [...allowled].filter((n) => react.has(n)).sort()
const reactOnly = [...react.keys()].filter((n) => !vue.has(n)).sort()

console.log(
  `[check:chat-export-parity] vue=${vue.size} react=${react.size} ` +
    `vueOnly=${vueOnly.length} (allowlisted=${vueOnlyAllowed.length}) reactOnly=${reactOnly.length}`,
)

if (staleAllowed.length > 0) {
  console.error(
    '[check:chat-export-parity] FAIL — 允许清单里已有实现，请删除这些条目：\n  ' +
      staleAllowed.join(', '),
  )
  process.exit(1)
}

if (vueOnly.length > 0) {
  console.error('[check:chat-export-parity] FAIL — vue-ui /chat exports missing in react-ui /chat:')
  console.error(`  ${vueOnly.join(', ')}`)
  process.exit(1)
}

console.log('[check:chat-export-parity] OK — react-ui /chat covers every vue-ui /chat export')