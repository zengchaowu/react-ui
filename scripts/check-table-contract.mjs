#!/usr/bin/env node
/**
 * 校验 vue-ui 与 react-ui 的文档表格组件 props / 事件契约是否一致。
 *
 * 表格是两端同构组件，行为规则都在 `@zengchaowu/shared`，剩下的差异只该是「模板写法」：
 * 一旦哪一端多加 / 少传一个字段，模板里不会报错，只会静默失效。这里把两端的
 * props 名与事件名对一遍：
 * - 非回调 props：两端集合必须相同；
 * - 事件：Vue 的 emit 名映射成 React 的 `onXxx` 回调后，集合必须相同；
 *   `update:modelValue` 特例对应 `onChange`（React 不用 v-model 命名）。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(__dirname, '..')
const repoRoot = resolve(pkgRoot, '..', '..')

const VUE_DIR = resolve(repoRoot, 'packages/vue-ui/src/components/BsDocumentEditor')
const REACT_DIR = resolve(pkgRoot, 'src/components/BsDocumentEditor')

/** 需要对齐的表格组件：Vue 文件名 / React 文件名 */
const COMPONENTS = [
  { name: 'BsDocumentTable', vue: 'BsDocumentTable.vue', react: 'BsDocumentTable.tsx' },
  { name: 'BsDocumentTableAxisControls', vue: 'BsDocumentTableAxisControls.vue', react: 'BsDocumentTableAxisControls.tsx' },
  { name: 'BsDocumentTableToolbar', vue: 'BsDocumentTableToolbar.vue', react: 'BsDocumentTableToolbar.tsx' },
]

/** Vue emit 名 → React 回调名；未登记时按 `on` + 首字母大写推导 */
const EMIT_TO_CALLBACK = {
  'update:modelValue': 'onChange',
}

/** 取 `open` 之后到最近的任一 `close` 之间的内容，找不到返回空串 */
function sliceBlock(source, open, closes) {
  const start = source.indexOf(open)
  if (start < 0) return ''
  const from = start + open.length
  const ends = closes
    .map((close) => source.indexOf(close, from))
    .filter((index) => index >= 0)
  return ends.length ? source.slice(from, Math.min(...ends)) : ''
}

/**
 * 从 TS 类型字面量里取第一层的 `name?:` 字段名。
 *
 * 两端缩进不同（`withDefaults(defineProps<{` 里的字段是 4 空格，React 接口是 2 空格），
 * 这里按「块内最小缩进」判断第一层，嵌套对象字段会被缩进过滤掉。
 */
function readTopLevelFields(block) {
  const entries = []
  for (const line of block.split(/\r?\n/)) {
    const match = /^(\s+)'?([A-Za-z_][\w:]*)'?\??:/.exec(line)
    if (match) entries.push({ indent: match[1].length, name: match[2] })
  }
  if (!entries.length) return []
  const top = Math.min(...entries.map((entry) => entry.indent))
  return entries.filter((entry) => entry.indent === top).map((entry) => entry.name)
}

function readVueContract(file) {
  const source = readFileSync(resolve(VUE_DIR, file), 'utf8')
  // withDefaults(defineProps<{ ... }>(), { ... }) 与直接 defineProps 都要能解析
  const props = readTopLevelFields(sliceBlock(source, 'defineProps<{', ['}>()', '}>(),']))
  const emits = readTopLevelFields(sliceBlock(source, 'defineEmits<{', ['}>()', '}>(),']))
  return { props, emits }
}

function readReactContract(file) {
  const source = readFileSync(resolve(REACT_DIR, file), 'utf8')
  const start = source.indexOf('export interface ')
  if (start < 0) throw new Error(`${file}: 找不到 props 接口`)
  const brace = source.indexOf('{', start)
  const end = source.indexOf('\n}', brace)
  const fields = readTopLevelFields(source.slice(brace + 1, end))
  return {
    props: fields.filter((name) => !/^on[A-Z]/.test(name)),
    callbacks: fields.filter((name) => /^on[A-Z]/.test(name)),
  }
}

function toCallbackName(emit) {
  if (EMIT_TO_CALLBACK[emit]) return EMIT_TO_CALLBACK[emit]
  return `on${emit.charAt(0).toUpperCase()}${emit.slice(1).replace(/[:_](\w)/g, (_, char) => char.toUpperCase())}`
}

function compare(label, vueNames, reactNames) {
  const missingInReact = vueNames.filter((name) => !reactNames.includes(name))
  const missingInVue = reactNames.filter((name) => !vueNames.includes(name))
  if (!missingInReact.length && !missingInVue.length) return []
  return [
    `${label} 不一致：`,
    missingInReact.length ? `  react 缺少 ${missingInReact.join(', ')}` : '',
    missingInVue.length ? `  vue 缺少 ${missingInVue.join(', ')}` : '',
  ].filter(Boolean)
}

const problems = []
const summary = []
for (const component of COMPONENTS) {
  const vue = readVueContract(component.vue)
  const react = readReactContract(component.react)
  summary.push(`${component.name}(props ${vue.props.length} / 事件 ${vue.emits.length})`)
  problems.push(...compare(
    `${component.name} props`,
    [...vue.props].sort(),
    [...react.props].sort(),
  ))
  problems.push(...compare(
    `${component.name} 事件`,
    vue.emits.map(toCallbackName).sort(),
    [...react.callbacks].sort(),
  ))
}

if (problems.length) {
  console.error('[check-table-contract] 失败：')
  for (const line of problems) console.error(line)
  process.exit(1)
}
console.log(`[check-table-contract] ok：${summary.join('、')} 在 vue 与 react 两端一致`)
