#!/usr/bin/env node
/**
 * 组件 story 门禁（react-ui）：`src/components` 下「一目录一组件」的目录必须有 story。
 *
 * - 独立组件：目录内存在与目录同名的实现文件（`<Name>.tsx`）
 * - 聚合目录（目录名与该目录内任何实现文件都不同名，且有 ≥2 个实现文件）不允许存在，直接报错
 * - 缺口用 `scripts/stories-baseline.json` 登记，只允许收缩：基线里已补上或超出基线的缺口都会失败
 *
 * 用法：
 *   node scripts/check-stories.mjs [--warn]
 *   node scripts/check-stories.mjs --update-baseline
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const componentsRoot = join(__dirname, '..', 'src', 'components')
const baselinePath = join(__dirname, 'stories-baseline.json')

const STORY_SUFFIXES = ['.stories.tsx', '.stories.ts']
const IMPL_SUFFIXES = ['.tsx', '.ts']
const warnOnly = process.argv.includes('--warn')
const updateBaseline = process.argv.includes('--update-baseline')

/** 目录内的实现文件（排除 story / index / 纯逻辑 .ts；只把 .tsx 视为组件实现） */
function listImplFiles(dir) {
  return readdirSync(dir).filter((file) => {
    if (STORY_SUFFIXES.some((suffix) => file.endsWith(suffix))) return false
    if (file === 'index.ts' || file === 'index.tsx') return false
    return file.endsWith('.tsx')
  })
}

function hasStory(dir) {
  return readdirSync(dir).some((file) => STORY_SUFFIXES.some((suffix) => file.endsWith(suffix)))
}

function readBaseline() {
  if (!existsSync(baselinePath)) return []
  const parsed = JSON.parse(readFileSync(baselinePath, 'utf8'))
  return Array.isArray(parsed) ? parsed : []
}

const missing = []
const aggregated = []

for (const entry of readdirSync(componentsRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  if (!/^(Cw|Tp|Page)/.test(entry.name)) continue

  const dir = join(componentsRoot, entry.name)
  const sameNameImpl = IMPL_SUFFIXES.map((suffix) => join(dir, `${entry.name}${suffix}`)).find(
    (file) => existsSync(file),
  )
  const implFiles = listImplFiles(dir)
  const story = hasStory(dir)

  if (!sameNameImpl) {
    // 已有 story 的历史多文件目录（如 CwConfirmDialog）不再追责，只拦「新出现且无 story」的聚合目录
    if (implFiles.length >= 2 && !story) aggregated.push(`${entry.name}（${implFiles.length} 个实现文件）`)
    continue
  }
  if (!story) missing.push(entry.name)
}

missing.sort()
const baseline = readBaseline().sort()

if (updateBaseline) {
  // 首次创建基线时允许写入全部缺口；一旦存在基线，只允许收缩
  const creating = !existsSync(baselinePath)
  const removed = baseline.filter((name) => !missing.includes(name))
  const added = missing.filter((name) => !baseline.includes(name))
  if (!creating && added.length > 0) {
    console.error(
      `[check-stories] 不允许扩大基线，以下缺口必须先补 story：\n  ${added.join('\n  ')}`,
    )
    process.exit(1)
  }
  writeFileSync(baselinePath, JSON.stringify(missing, null, 2) + '\n', 'utf8')
  console.log(
    `[check-stories] baseline 已收缩 ${baseline.length} → ${missing.length}` +
      (removed.length ? `（移除：${removed.join(', ')}）` : ''),
  )
  process.exit(0)
}

const newlyMissing = missing.filter((name) => !baseline.includes(name))
const staleBaseline = baseline.filter((name) => !missing.includes(name))

if (aggregated.length > 0) {
  console.error(
    `[check-stories] ${aggregated.length} 个聚合目录不允许存在（必须一目录一组件）：\n  ${aggregated.join('\n  ')}`,
  )
}
if (newlyMissing.length > 0) {
  console.error(
    `[check-stories] ${newlyMissing.length} 个组件缺少 story（且不在基线内）：\n  ${newlyMissing.join('\n  ')}`,
  )
}
if (staleBaseline.length > 0) {
  console.error(
    `[check-stories] 基线已过期，以下组件已有 story 或已不存在，请执行 --update-baseline 收缩：\n  ${staleBaseline.join('\n  ')}`,
  )
}

if (aggregated.length > 0 || newlyMissing.length > 0 || staleBaseline.length > 0) {
  if (warnOnly) {
    console.warn('[check-stories] --warn 模式：不阻断')
  } else {
    process.exit(1)
  }
} else {
  console.log(
    `[check-stories] OK — 缺口 ${baseline.length} 个已登记，未被基线的组件均有 story`,
  )
}