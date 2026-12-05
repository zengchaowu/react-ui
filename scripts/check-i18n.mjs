#!/usr/bin/env node
/**
 * react-ui i18n 门禁（对照 vue-ui 的 scripts/check-i18n.ts）。
 *
 * 规则：
 *   1. `t("a.b")` / `translateCwText("a.b")` 的 key 必须能在 zh-CN 与 en 中解析到非空字符串；
 *   2. zh-CN 与 en 的 key 集合必须一致（缺一边即失败）；
 *   3. `.tsx` 里 JSX 文本节点不允许写死中文；
 *   4. `.ts` / `.tsx` 脚本层不允许出现新的中文字符串字面量
 *      （console 日志、`new Error(...)`、import 路径除外）。
 *
 * 与 vue-ui 的差异：react-ui 没有 `i18n/locales` 聚合表，文案按域注册，因此这里用
 * TypeScript 编译器 API 直接解析 `i18n/domains/*.ts` 的 `zhCN` / `en` 对象字面量，
 * 不额外引入运行时依赖（避免为门禁再加 tsx）。
 *
 * 规则 4 的存量记录在 scripts/i18n-baseline.json，只放行命中基线的老文案。
 *
 * 用法：node scripts/check-i18n.mjs [--update-baseline]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const srcRoot = join(root, 'src')
const domainsRoot = join(srcRoot, 'i18n', 'domains')
const baselinePath = join(__dirname, 'i18n-baseline.json')
const updateBaseline = process.argv.includes('--update-baseline')
const HAN = /[\u4e00-\u9fff]/
// `__fixtures__` / `story-helpers` 只服务 story 的 mock 数据与渲染辅助，与 vue-ui 门禁保持同一口径
const SKIP_DIRS = new Set(['i18n', 'node_modules', 'storybook', 'story-helpers', '__fixtures__'])

/** 递归收集需要检查的文件 */
function walk(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(full, acc)
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !entry.name.includes('.stories.') &&
      !entry.name.includes('.spec.') &&
      !entry.name.endsWith('.d.ts')
    ) {
      acc.push(full)
    }
  }
  return acc
}

/** 把对象字面量拍平成 `a.b.c -> 文案` */
function flattenObjectLiteral(node, sf, prefix, out) {
  for (const prop of node.properties) {
    if (!ts.isPropertyAssignment(prop)) continue
    const name = prop.name.getText(sf).replace(/^['"]|['"]$/g, '')
    const path = prefix ? `${prefix}.${name}` : name
    if (ts.isObjectLiteralExpression(prop.initializer)) {
      flattenObjectLiteral(prop.initializer, sf, path, out)
    } else if (ts.isStringLiteralLike(prop.initializer)) {
      out.set(path, prop.initializer.text)
    }
  }
}

/** 解析单个文案域，返回 { zh, en } */
function parseDomain(file) {
  const code = readFileSync(file, 'utf8')
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const namespace = basename(file, '.ts')
  const spread = /spread:\s*true/.test(code)
  const zh = new Map()
  const en = new Map()
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
      const name = decl.name.text
      if (name !== 'zhCN' && name !== 'en') continue
      if (!ts.isObjectLiteralExpression(decl.initializer)) continue
      flattenObjectLiteral(decl.initializer, sf, spread ? '' : namespace, name === 'zhCN' ? zh : en)
    }
  }
  return { zh, en }
}

/** 逐字符扫描字符串 / 模板字符串里的中文，跳过注释与正则字面量 */
function collectChineseLiterals(code) {
  const hits = []
  let i = 0
  let line = 1
  let prev = ''
  const push = (raw, atLine) => {
    const text = raw.replace(/\s+/g, ' ').trim()
    if (text && HAN.test(text)) hits.push({ text, line: atLine })
  }
  while (i < code.length) {
    const c = code[i]
    const n = code[i + 1]
    if (c === '\n') {
      line++
      i++
      continue
    }
    if (c === '/' && n === '/') {
      while (i < code.length && code[i] !== '\n') i++
      continue
    }
    if (c === '/' && n === '*') {
      i += 2
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') line++
        i++
      }
      i += 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const quote = c
      const startLine = line
      let text = ''
      i++
      while (i < code.length) {
        const ch = code[i]
        if (ch === '\\') {
          text += code[i + 1] ?? ''
          i += 2
          continue
        }
        if (ch === quote) {
          i++
          break
        }
        if (ch === '\n') line++
        text += ch
        i++
      }
      push(text, startLine)
      prev = quote
      continue
    }
    if (c === '/' && /[=(,:;[!&|?{}+\-*%<>~^]/.test(prev || '=')) {
      i++
      let inClass = false
      while (i < code.length) {
        const ch = code[i]
        if (ch === '\\') {
          i += 2
          continue
        }
        if (ch === '\n') {
          line++
          break
        }
        if (ch === '[') inClass = true
        else if (ch === ']') inClass = false
        else if (ch === '/' && !inClass) {
          i++
          break
        }
        i++
      }
      while (i < code.length && /[a-z]/i.test(code[i])) i++
      prev = '/'
      continue
    }
    if (!/\s/.test(c)) prev = c
    i++
  }
  return hits
}

const NOT_VISIBLE = [
  /^\s*import\b/,
  /^\s*export\s+(type\s+)?(\{|\*)/,
  /\bfrom\s+['"]/,
  /\bconsole\.(log|warn|error|info|debug|trace)\s*\(/,
  /\bnew Error\s*\(/,
]

// ---------- 1. 汇总 zh / en 文案 ----------
const zhFlat = new Map()
const enFlat = new Map()
for (const file of readdirSync(domainsRoot).filter((f) => f.endsWith('.ts'))) {
  const { zh, en } = parseDomain(join(domainsRoot, file))
  for (const [k, v] of zh) zhFlat.set(k, v)
  for (const [k, v] of en) enFlat.set(k, v)
}

// ---------- 2. 校验引用 key ----------
const problems = []
const files = walk(srcRoot)
const usedKeys = new Set()
const jsxLiterals = new Set()
const KEY_RE = /(?:\bt|\btranslateCwText)\(\s*["']([^"']+)["']/g
const JSX_TEXT_RE = />([^<>{}]*[\u4e00-\u9fff][^<>{}]*)</

for (const file of files) {
  const rel = relative(srcRoot, file).replace(/\\/g, '/')
  const code = readFileSync(file, 'utf8')
  let match
  while ((match = KEY_RE.exec(code))) {
    const key = match[1]
    if (!key.includes('.')) continue
    usedKeys.add(key)
    if (!zhFlat.get(key)?.trim()) problems.push(`${rel}: 缺少中文文案 key "${key}"`)
    if (!enFlat.get(key)?.trim()) problems.push(`${rel}: 缺少英文文案 key "${key}"`)
  }
  if (file.endsWith('.tsx')) {
    const body = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    for (const line of body.split('\n')) {
      const hit = line.match(JSX_TEXT_RE)
      // JSX 写死中文同样登记基线：react-ui 存量较多，先冻结存量、只拦新增。
      if (hit) jsxLiterals.add(`${rel}::${hit[1].replace(/\s+/g, ' ').trim()}`)
    }
  }
}

// ---------- 3. 脚本层中文字面量（基线只放行存量） ----------
const foundLiterals = new Set()
for (const file of files) {
  const rel = relative(srcRoot, file).replace(/\\/g, '/')
  const lines = readFileSync(file, 'utf8').split('\n')
  for (const hit of collectChineseLiterals(lines.join('\n'))) {
    const lineText = lines[hit.line - 1] ?? ''
    if (NOT_VISIBLE.some((re) => re.test(lineText))) continue
    // 协议值 / 哨兵值等确实不能翻译的字面量：在同一行或上一行写
    // `i18n-ignore: <原因>` 显式豁免，review 时逐条可见。
    const prevLine = lines[hit.line - 2] ?? ''
    if (/i18n-ignore/.test(lineText) || /i18n-ignore/.test(prevLine)) continue
    // 多行调用的日志 / 内部错误：字面量与 `console.xxx(` / `new Error(` 不在同一行时，
    // 回看前 8 行判断是否仍在同一个调用里（跟 uniapp-ui 的门禁实现保持一致）。
    const context = lines.slice(Math.max(0, hit.line - 9), hit.line).join('\n')
    if (/\bconsole\.(log|warn|error|info|debug|trace)\s*\(/.test(context)) continue
    if (/\bnew Error\s*\(/.test(context)) continue
    foundLiterals.add(`${rel}::${hit.text}`)
  }
}

/** 脚本层字面量 + JSX 文本节点，统一登记到同一份基线 */
const allLiterals = new Set([...foundLiterals, ...jsxLiterals])

const baselineFile = existsSync(baselinePath)
  ? JSON.parse(readFileSync(baselinePath, 'utf8'))
  : { entries: [] }
const baseline = new Set(baselineFile.entries ?? [])

if (updateBaseline) {
  writeFileSync(
    baselinePath,
    `${JSON.stringify({ entries: [...allLiterals].sort() }, null, 2)}\n`,
  )
  console.log(`[check-i18n] 已写入基线 ${allLiterals.size} 条：${relative(root, baselinePath)}`)
} else {
  for (const entry of allLiterals) {
    if (baseline.has(entry)) continue
    const [file, text] = entry.split('::')
    const where = jsxLiterals.has(entry) ? 'JSX 写死中文' : '写死中文'
    problems.push(`${file}: ${where} "${text}"（请改用 t()；确属协议比对/正则匹配请更新基线）`)
  }
  const stale = [...baseline].filter((entry) => !allLiterals.has(entry))
  if (stale.length > 0) {
    console.warn(`[check-i18n] 基线有 ${stale.length} 条已失效，可执行 --update-baseline 收缩`)
  }
}

// ---------- 4. zh / en key 集合一致性 ----------
for (const key of zhFlat.keys()) if (!enFlat.has(key)) problems.push(`en 缺少 key "${key}"`)
for (const key of enFlat.keys()) if (!zhFlat.has(key)) problems.push(`zh-CN 缺少 key "${key}"`)

if (problems.length > 0) {
  console.error(`[check-i18n] ${problems.length} 个问题：\n  ${problems.join('\n  ')}`)
  process.exit(1)
}

console.log(
  `[check-i18n] ok：${usedKeys.size} 个引用 key、${zhFlat.size} 个中英文案、` +
    `JSX / 脚本层 ${allLiterals.size} 条存量已登记基线`,
)