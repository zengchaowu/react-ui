import { useCallback, useEffect, useRef, useState } from 'react'
import { EditorState } from '@zengchaowu/ui-shared-editor/codemirror-state'
import { MergeView, type Chunk } from '@zengchaowu/ui-shared-editor/codemirror-merge'
import { EditorView as CmEditorView } from '@zengchaowu/ui-shared-editor/codemirror-view'
import {
  createTpCodeEditorBaseExtensions,
  createTpCodeEditorHighlightTheme,
  loadCodeMirrorLanguage,
  tpCodeEditorGutterTheme,
} from '../TpCodeEditor'
import { getLanguageFromExtension } from '@zengchaowu/shared/functions/code/getLanguageFromExtension'
import { readAppTheme } from '../../utils/appThemeDom'
import { useCodeWorkspaceText } from '../../i18n/domains/codeWorkspace'
import type {
  BsCodeWorkspaceGitDiffEditorProps,
  DiffOverviewKind,
  DiffOverviewMarker,
} from './types'
import './BsCodeWorkspaceGitDiffEditor.css'

/** Diff 未改行折叠阈值：两侧最长文档达到此行数才折叠（便于调参） */
const COLLAPSE_UNCHANGED_MIN_LINES = 500

function countDocLines(text: string): number {
  if (!text) return 0
  let n = 1
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) n += 1
  }
  return n
}

function chunkKind(chunk: Chunk): DiffOverviewKind {
  if (chunk.fromA === chunk.toA) return 'add'
  if (chunk.fromB === chunk.toB) return 'del'
  return 'mod'
}

/** 将 B 侧文档位置映射到 .cm-mergeView 内容坐标系 Y */
function contentYAtPos(mv: MergeView, pos: number): number | null {
  const view = mv.b
  const docLen = view.state.doc.length
  const safe = Math.min(Math.max(0, pos), docLen)
  const coords = view.coordsAtPos(safe)
  if (!coords) return null
  const scrollEl = mv.dom
  const rect = scrollEl.getBoundingClientRect()
  return coords.top - rect.top + scrollEl.scrollTop
}

function chunkContentRange(
  mv: MergeView,
  chunk: Chunk,
): { top: number; bottom: number } | null {
  const top = contentYAtPos(mv, chunk.fromB)
  if (top == null) return null
  const endPos =
    chunk.fromB === chunk.toB ? chunk.fromB : Math.max(chunk.fromB, chunk.endB - 1)
  const bottomY = contentYAtPos(mv, endPos)
  const bottom = bottomY == null ? top + 4 : Math.max(top + 2, bottomY + 2)
  return { top, bottom }
}

function scrollChunkToCenter(mv: MergeView, chunk: Chunk) {
  const scrollEl = mv.dom
  const maxScroll = scrollEl.scrollHeight - scrollEl.clientHeight
  // 纵向装得下整份 diff 时无需滚动
  if (maxScroll <= 0) return
  const range = chunkContentRange(mv, chunk)
  if (!range) return
  const mid = (range.top + range.bottom) / 2
  scrollEl.scrollTop = Math.max(0, Math.min(maxScroll, mid - scrollEl.clientHeight / 2))
}

function buildOverviewMarkers(mv: MergeView): DiffOverviewMarker[] {
  const scrollEl = mv.dom
  const contentH = Math.max(1, scrollEl.scrollHeight)
  const minPct = Math.max(0.4, (3 / Math.max(scrollEl.clientHeight, 1)) * 100)
  const markers: DiffOverviewMarker[] = []
  mv.chunks.forEach((chunk, index) => {
    const range = chunkContentRange(mv, chunk)
    if (!range) return
    const topPct = (range.top / contentH) * 100
    const heightPct = Math.max(minPct, ((range.bottom - range.top) / contentH) * 100)
    markers.push({
      index,
      kind: chunkKind(chunk),
      topPct: Math.max(0, Math.min(100 - minPct, topPct)),
      heightPct: Math.min(heightPct, 100 - topPct),
    })
  })
  return markers
}

/**
 * Git diff 只读对照视图：双侧 MergeView + 右侧变更定位条。
 * 外层 .cm-mergeView 统一滚动，点击右侧 tick 把对应变更块滚到视口中间。
 */
export default function BsCodeWorkspaceGitDiffEditor({
  original,
  modified,
  path,
}: BsCodeWorkspaceGitDiffEditorProps) {
  const t = useCodeWorkspaceText()

  const hostRef = useRef<HTMLDivElement>(null)
  const [overviewMarkers, setOverviewMarkers] = useState<DiffOverviewMarker[]>([])
  const mergeViewRef = useRef<MergeView | null>(null)
  const mountTokenRef = useRef(0)
  const overviewRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const destroy = useCallback(() => {
    if (overviewRefreshTimerRef.current != null) {
      clearTimeout(overviewRefreshTimerRef.current)
      overviewRefreshTimerRef.current = null
    }
    mergeViewRef.current?.destroy()
    mergeViewRef.current = null
    setOverviewMarkers([])
  }, [])

  const scheduleOverviewRefresh = useCallback((mv: MergeView) => {
    if (overviewRefreshTimerRef.current != null) clearTimeout(overviewRefreshTimerRef.current)
    overviewRefreshTimerRef.current = setTimeout(() => {
      overviewRefreshTimerRef.current = null
      if (mergeViewRef.current !== mv) return
      setOverviewMarkers(buildOverviewMarkers(mv))
    }, 32)
  }, [])

  const jumpToChunk = useCallback((index: number) => {
    const mv = mergeViewRef.current
    if (!mv) return
    const chunk = mv.chunks[index]
    if (!chunk) return
    scrollChunkToCenter(mv, chunk)
  }, [])

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    let cancelled = false
    const token = ++mountTokenRef.current
    destroy()

    const scheduleInitialFocus = (mv: MergeView) => {
      // 等 MergeView 量完对齐 spacer / 折叠后再定位
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (mergeViewRef.current !== mv) return
          setOverviewMarkers(buildOverviewMarkers(mv))
          const first = mv.chunks[0]
          if (first) scrollChunkToCenter(mv, first)
          // 居中后再刷一次，避免 scrollHeight 变化导致标记偏移
          scheduleOverviewRefresh(mv)
        })
      })
    }

    const mount = async () => {
      const theme = readAppTheme() === 'dark' ? 'dark' : 'light'
      const languageId = getLanguageFromExtension(path) || 'javascript'
      const languageFactory = await loadCodeMirrorLanguage(languageId)
      if (cancelled || token !== mountTokenRef.current || !hostRef.current) return

      // 与 TpCodeEditor 同一套 base / gutter / 高亮，避免 Diff 与打开文件样式分叉
      const shared = [
        ...createTpCodeEditorBaseExtensions({
          lineNumbers: true,
          foldGutter: true,
          autocompletion: false,
        }),
        languageFactory(),
        ...createTpCodeEditorHighlightTheme(theme),
        tpCodeEditorGutterTheme,
        EditorState.readOnly.of(true),
        CmEditorView.editable.of(false),
        CmEditorView.updateListener.of((update) => {
          const mv = mergeViewRef.current
          if (!mv) return
          if (update.docChanged || update.geometryChanged) {
            scheduleOverviewRefresh(mv)
          }
        }),
        CmEditorView.theme({
          '.cm-content': {
            padding: '8px 12px 8px 4px',
            fontSize: '14px',
            fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
          },
          '.cm-scroller': {
            fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
          },
          '.cm-focused': {
            outline: 'none',
          },
        }),
      ]

      const originalDoc = original ?? ''
      const modifiedDoc = modified ?? ''
      const lineCount = Math.max(countDocLines(originalDoc), countDocLines(modifiedDoc))
      const collapseUnchanged =
        lineCount >= COLLAPSE_UNCHANGED_MIN_LINES
          ? { margin: 3, minSize: 4 }
          : undefined

      // MergeView 在外层 .cm-mergeView 统一滚动（overflow-y:auto），并强制两侧
      // .cm-scroller overflowY:visible，靠插入 spacer 对齐未改行。不要给单侧编辑器
      // 设 height:100% + overflow:auto，否则滚轮失效且左右不同步。
      const mv = new MergeView({
        parent: el,
        orientation: 'a-b',
        revertControls: undefined,
        highlightChanges: true,
        gutter: true,
        collapseUnchanged,
        a: {
          doc: originalDoc,
          extensions: shared,
        },
        b: {
          doc: modifiedDoc,
          extensions: shared,
        },
      })
      mergeViewRef.current = mv

      // Vue nextTick 的等价：等本轮 DOM 落地后再定位
      requestAnimationFrame(() => {
        if (mergeViewRef.current && token === mountTokenRef.current) {
          scheduleInitialFocus(mv)
        }
      })
    }

    void mount()

    return () => {
      cancelled = true
      mountTokenRef.current += 1
      destroy()
    }
  }, [path, original, modified, destroy, scheduleOverviewRefresh])

  return (
    <div className="cw-git-diff-shell relative flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-color-container)]">
      <div
        ref={hostRef}
        className="cw-git-diff-host min-h-0 min-w-0 flex-1 bg-[var(--bg-color-container)]"
      />
      {/* 右侧 overview：固定在视口右缘，点击跳转到对应变更块 */}
      {overviewMarkers.length > 0 ? (
        <div
          className="cw-git-diff-overview"
          role="navigation"
          aria-label={t('codeWorkspace.gitDiff.overviewLabel')}
        >
          {overviewMarkers.map((m) => (
            <button
              key={m.index}
              type="button"
              className={[
                'cw-git-diff-overview__tick',
                `cw-git-diff-overview__tick--${m.kind}`,
              ].join(' ')}
              style={{ top: `${m.topPct}%`, height: `${m.heightPct}%` }}
              title={
                m.kind === 'add'
                  ? t('codeWorkspace.gitDiff.added')
                  : m.kind === 'del'
                    ? t('codeWorkspace.gitDiff.deleted')
                    : t('codeWorkspace.gitDiff.modified')
              }
              aria-label={t('codeWorkspace.gitDiff.jumpToChange', { index: m.index + 1 })}
              onClick={() => jumpToChunk(m.index)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}