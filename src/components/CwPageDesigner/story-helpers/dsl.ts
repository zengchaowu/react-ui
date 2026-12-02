/**
 * story-helpers/dsl.ts
 *
 * PageDocument DSL 的操作工具函数，纯函数，可独立测试。
 * 低代码场景构造器（leaf / container）和操作函数（find / locate / clone / count）
 * 都集中在这里，Story 文件只管组合。
 */
import type { ComponentNode, PageDocument } from '@zengchaowu/page-dsl'

/** 用随机后缀生成唯一 id，确保每次运行节点 id 不重复 */
function newId(type: string): string {
  return `${type}-${Math.random().toString(36).slice(2, 8)}`
}

/** 叶子节点（无子节点的组件） */
export function leaf(type: string, props: Record<string, unknown> = {}): ComponentNode {
  return { id: newId(type), type, props }
}

/** 容器节点（带 default slot） */
export function container(
  type: string,
  children: ComponentNode[],
  props: Record<string, unknown> = {},
): ComponentNode {
  return { id: newId(type), type, props, slots: { default: children } }
}

/** 确保 slot 存在并返回它的子节点数组（懒初始化） */
export function getSlot(parent: ComponentNode, slotName: string): ComponentNode[] {
  if (!parent.slots) parent.slots = {}
  if (!parent.slots[slotName]) parent.slots[slotName] = []
  return parent.slots[slotName]
}

/** 按 id 深优先查找节点 */
export function findNodeById(node: ComponentNode, id: string): ComponentNode | null {
  if (node.id === id) return node
  for (const children of Object.values(node.slots ?? {})) {
    for (const child of children) {
      const found = findNodeById(child, id)
      if (found) return found
    }
  }
  return null
}

/** 按 component type 查找第一个节点 */
export function findByType(root: ComponentNode, type: string): ComponentNode | null {
  if (root.type === type) return root
  for (const list of Object.values(root.slots ?? {})) {
    for (const child of list) {
      const found = findByType(child, type)
      if (found) return found
    }
  }
  return null
}

/**
 * 返回某个节点在父级 list 中的定位信息——这是修改/删除/移动节点的基础。
 * 找不到返回 null。
 */
export function locateNode(
  root: ComponentNode,
  id: string,
): { parent: ComponentNode; list: ComponentNode[]; index: number } | null {
  for (const [, list] of Object.entries(root.slots ?? {})) {
    const index = list.findIndex((c) => c.id === id)
    if (index >= 0) return { parent: root, list, index }
  }
  for (const child of Object.values(root.slots ?? {}).flat()) {
    const found = locateNode(child, id)
    if (found) return found
  }
  return null
}

/** 找到某个节点的父节点（用于方向键导航） */
export function findParentOf(root: ComponentNode, nodeId: string): ComponentNode | null {
  const found = locateNode(root, nodeId)
  return found ? findNodeById(root, found.parent.id) : null
}

/** 返回某个节点所在的兄弟 list 和它的 index */
export function getSiblingList(root: ComponentNode, nodeId: string): { list: ComponentNode[]; index: number } | null {
  const found = locateNode(root, nodeId)
  return found ? { list: found.list, index: found.index } : null
}

/** 深克隆一个节点（含全部子树），分配新 id */
export function cloneNode(node: ComponentNode): ComponentNode {
  const next: ComponentNode = {
    ...node,
    id: newId(node.type),
    props: node.props ? { ...node.props } : {},
  }
  if (node.slots) {
    next.slots = {}
    for (const [k, v] of Object.entries(node.slots)) {
      next.slots[k] = v.map(cloneNode)
    }
  }
  return next
}

/** 递归统计节点总数 */
export function countNodes(node: ComponentNode): number {
  let c = 1
  for (const list of Object.values(node.slots ?? {})) {
    c += list.reduce((acc, n) => acc + countNodes(n), 0)
  }
  return c
}

// ---------------------------------------------------------------------------
// AI Markdown 回复素材（给 Chat 场景的 AI 回复预设）
// ---------------------------------------------------------------------------

export const AI_REPLY_PRESETS: Record<string, string> = {
  concise: `好的，核心流程是这样：

1. **解析输入** — 理解你想要什么
2. **制定计划** — 拆成几个可执行的小步骤
3. **逐步执行** — 每个步骤跑通再进入下一步
4. **结果校验** — 让你确认结果对不对

简单直接，不浪费时间。`,

  detailed: `## 详细方案

### 1. 解析阶段
模型会先把你的请求拆成几个关键维度：目标、约束、输入、输出。

### 2. 规划阶段
基于解析结果，生成一个执行计划：
- 列出所有可能的路径
- 评估每条路径的代价和收益
- 选出最优解

### 3. 执行阶段
按计划逐步推进，每一步都有明确的产物：

\`\`\`typescript
const plan = await planner.analyze(input)
for (const step of plan.steps) {
  const result = await executor.run(step)
  if (!result.ok) break
}
\`\`\`

### 4. 校验阶段
把产物返回给你确认，没问题就继续，有问题就局部返工。

---
**总耗时估算**: 解析 0.2s + 规划 0.5s + 执行 2~10s + 校验 0.3s`,

  codeHeavy: `给你一段完整的实现代码：

\`\`\`vue
<script setup lang="ts">
import { ref, computed } from 'vue'

const input = ref('')
const loading = ref(false)
const output = ref('')

async function run() {
  loading.value = true
  try {
    output.value = await ai.generate(input.value)
  } finally {
    loading.value = false
  }
}

const canRun = computed(() => input.value.trim().length > 0 && !loading.value)
</script>

<template>
  <div class="chat">
    <textarea v-model="input" :disabled="loading" />
    <button :disabled="!canRun" @click="run">
      {{ loading ? '思考中...' : '发送' }}
    </button>
    <pre v-if="output">{{ output }}</pre>
  </div>
</template>
\`\`\`

关键设计点：
- \`canRun\` 统一管理按钮可用态
- \`try/finally\` 保证 loading 一定会重置
- 组件职责单一：输入 + 执行 + 展示`,

  errorLike: `## ⚠️ 我遇到了一个问题

执行过程中出现了以下异常：

> **错误码**: \`E_TIMEOUT\`
> **信息**: 上游服务 10s 未响应
> **发生步骤**: step #3 / 调用 \`fetchData\`

### 建议的处理方式
1. 先重试一次（偶发网络问题概率高）
2. 如果仍然失败，检查你的 API Key 是否有效
3. 考虑设置 **更长的 timeout** 或 **fallback 数据**

要我帮你自动重试一次吗？`,
}

// ---------------------------------------------------------------------------
// PageDocument 空模板
// ---------------------------------------------------------------------------

export function makeEmptyPage(): PageDocument {
  return {
    version: 'page-dsl-v1',
    id: 'empty-page',
    title: '空页面',
    root: {
      id: 'root',
      type: 'CwFlex',
      props: { direction: 'column', gap: 12, padding: 24 },
      slots: { default: [] },
    },
  }
}
