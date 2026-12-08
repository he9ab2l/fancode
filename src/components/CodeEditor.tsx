import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Editor, { DiffEditor, loader, type OnMount } from '@monaco-editor/react'
import type * as MonacoNS from 'monaco-editor'
import { useConfigStore } from '../stores/useConfigStore'
import { cn, prefersReducedMotion } from '../lib/utils'

const isTestEnv = import.meta.env.MODE === 'test'

let monacoInitPromise: Promise<typeof MonacoNS> | null = null

function ensureLocalMonaco(): Promise<typeof MonacoNS> {
  if (!monacoInitPromise) {
    monacoInitPromise = Promise.all([
      import('monaco-editor'),
      import('monaco-editor/editor/editor.worker.js?worker'),
    ]).then(([monacoMod, workerMod]) => {
      if (typeof self !== 'undefined') {
        ;(self as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
          getWorker() {
            const WorkerCtor = workerMod.default
            return new WorkerCtor()
          },
        }
      }
      loader.config({ monaco: monacoMod })
      monacoMod.editor.defineTheme('fancode-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: 'comment', foreground: '6b7280', fontStyle: 'italic' },
          { token: 'keyword', foreground: '93c5fd' },
          { token: 'type', foreground: '5eead4' },
          { token: 'string', foreground: 'fcd34d' },
          { token: 'number', foreground: 'fda4af' },
        ],
        colors: {
          'editor.background': '#111114',
          'editor.foreground': '#e4e4e7',
          'editorLineNumber.foreground': '#52525b',
          'editorLineNumber.activeForeground': '#a1a1aa',
          'editor.lineHighlightBackground': '#18181c',
          'editorGutter.background': '#111114',
          'editor.selectionBackground': '#262f3d',
          'editorCursor.foreground': '#e4e4e7',
          'editorIndentGuide.background1': '#222228',
        },
      })
      monacoMod.editor.defineTheme('fancode-light', {
        base: 'vs',
        inherit: true,
        rules: [
          { token: 'comment', foreground: '9ca3af', fontStyle: 'italic' },
          { token: 'keyword', foreground: '2563eb' },
          { token: 'type', foreground: '0f766e' },
          { token: 'string', foreground: 'b45309' },
          { token: 'number', foreground: 'be123c' },
        ],
        colors: {
          'editor.background': '#ffffff',
          'editor.foreground': '#18181b',
          'editorLineNumber.foreground': '#a1a1aa',
          'editorLineNumber.activeForeground': '#3f3f46',
          'editor.lineHighlightBackground': '#f4f4f5',
          'editorGutter.background': '#ffffff',
          'editor.selectionBackground': '#dbeafe',
          'editorCursor.foreground': '#18181b',
          'editorIndentGuide.background1': '#ececee',
        },
      })
      return monacoMod
    })
  }
  return monacoInitPromise
}

function mapMonacoLanguage(lang: 'cpp' | 'h' | 'md' | 'txt'): string {
  if (lang === 'md') return 'markdown'
  if (lang === 'txt') return 'plaintext'
  return 'cpp'
}

export const CodeEditor = memo(function CodeEditor({
  value,
  onChange,
  language = 'cpp',
  breakpoints = [],
  disabledBreakpoints = [],
  activeDebugLine,
  diagnostics = [],
  onToggleBreakpoint,
  onCursorLineChange,
  onSaveShortcut,
  onRunShortcut,
  readOnly = false,
  className,
}: {
  value: string
  onChange?: (val: string) => void
  language?: 'cpp' | 'h' | 'md' | 'txt'
  breakpoints?: number[]
  disabledBreakpoints?: number[]
  activeDebugLine?: number
  diagnostics?: { line: number; level: 'error' | 'warn'; text: string }[]
  onToggleBreakpoint?: (line: number) => void
  onCursorLineChange?: (line: number) => void
  onSaveShortcut?: () => void
  onRunShortcut?: () => void
  readOnly?: boolean
  className?: string
}) {
  const { config, resolvedTheme } = useConfigStore()
  const [monacoReady, setMonacoReady] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const monacoRef = useRef<typeof MonacoNS | null>(null)
  const editorRef = useRef<MonacoNS.editor.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<MonacoNS.editor.IEditorDecorationsCollection | null>(null)
  const cursorLineRef = useRef(onCursorLineChange)
  const toggleBpRef = useRef(onToggleBreakpoint)
  const saveRef = useRef(onSaveShortcut)
  const runRef = useRef(onRunShortcut)
  cursorLineRef.current = onCursorLineChange
  toggleBpRef.current = onToggleBreakpoint
  saveRef.current = onSaveShortcut
  runRef.current = onRunShortcut

  const hasToggleBreakpoint = Boolean(onToggleBreakpoint)
  const editorOptions = useMemo<MonacoNS.editor.IStandaloneEditorConstructionOptions>(
    () => ({
      readOnly,
      fontSize: config.codeFontSize,
      lineHeight: Math.round(config.codeFontSize * config.codeLineHeight),
      fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
      lineNumbers: config.showLineNumbers ? 'on' : 'off',
      folding: config.codeFolding,
      glyphMargin: hasToggleBreakpoint,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      smoothScrolling: !prefersReducedMotion(),
      tabSize: 2,
      insertSpaces: true,
      padding: { top: 12, bottom: 12 },
      renderLineHighlight: 'line',
      overviewRulerBorder: false,
      automaticLayout: false,
    }),
    [readOnly, config.codeFontSize, config.codeLineHeight, config.showLineNumbers, config.codeFolding, hasToggleBreakpoint],
  )

  const handleMount: OnMount = useCallback((editor, monacoInstance) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
    decorationsRef.current = editor.createDecorationsCollection([])
    editor.layout()

    editor.onDidChangeCursorPosition((e) => {
      cursorLineRef.current?.(e.position.lineNumber)
    })

    editor.onMouseDown((e) => {
      if (
        e.target.type === monacoInstance.editor.MouseTargetType.GUTTER_GLYPH_MARGIN &&
        e.target.position?.lineNumber
      ) {
        toggleBpRef.current?.(e.target.position.lineNumber)
      }
    })

    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
      saveRef.current?.()
    })
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, () => {
      runRef.current?.()
    })
  }, [])

  useEffect(() => {
    if (isTestEnv) return
    let active = true
    void ensureLocalMonaco().then((mod) => {
      if (!active) return
      monacoRef.current = mod
      setMonacoReady(true)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco || isTestEnv) return

    const decs: MonacoNS.editor.IModelDeltaDecoration[] = []
    for (const ln of breakpoints) {
      const disabled = disabledBreakpoints.includes(ln)
      decs.push({
        range: new monaco.Range(ln, 1, ln, 1),
        options: {
          isWholeLine: false,
          glyphMarginClassName: disabled ? 'fc-bp-glyph is-disabled' : 'fc-bp-glyph',
          glyphMarginHoverMessage: { value: disabled ? `断点已禁用 (L${ln})` : `断点 (L${ln})` },
        },
      })
    }

    if (activeDebugLine && activeDebugLine > 0) {
      decs.push({
        range: new monaco.Range(activeDebugLine, 1, activeDebugLine, 1),
        options: {
          isWholeLine: true,
          className: 'fc-debug-active-line',
          glyphMarginClassName: 'fc-debug-glyph',
        },
      })
      editor.revealLineInCenterIfOutsideViewport(activeDebugLine)
    }

    if (decorationsRef.current) {
      decorationsRef.current.set(decs)
    } else {
      decorationsRef.current = editor.createDecorationsCollection(decs)
    }
  }, [breakpoints, disabledBreakpoints, activeDebugLine, monacoReady])

  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco || isTestEnv) return
    const model = editor.getModel()
    if (!model) return
    const markers: MonacoNS.editor.IMarkerData[] = diagnostics.map((d) => ({
      startLineNumber: d.line,
      endLineNumber: d.line,
      startColumn: 1,
      endColumn: model.getLineMaxColumn(Math.min(d.line, model.getLineCount())),
      message: d.text,
      severity: d.level === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
    }))
    monaco.editor.setModelMarkers(model, 'fancode-lint', markers)
  }, [diagnostics, value, monacoReady])

  // 自定义 ResizeObserver：拖栏或侧栏过渡期间合并布局，避免 Monaco 每帧同步 editor.layout() 掉帧
  useEffect(() => {
    const el = containerRef.current
    if (!el || isTestEnv || typeof ResizeObserver === 'undefined') return
    let settleTimer: number | null = null
    let rafId: number | null = null
    let lastLayout = 0

    const runLayout = () => {
      const ed = editorRef.current
      if (!ed) return
      lastLayout = performance.now()
      const w = el.clientWidth
      const h = el.clientHeight
      if (w > 0 && h > 0) ed.layout({ width: w, height: h })
    }

    const ro = new ResizeObserver(() => {
      if (settleTimer !== null) window.clearTimeout(settleTimer)
      const now = performance.now()
      // 距离上次 layout 超过 160ms 时在 rAF 中跟进一帧，其余高频帧全部合并到静止后 65ms 一次落位
      if (now - lastLayout >= 160 && rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null
          runLayout()
        })
      }
      settleTimer = window.setTimeout(() => {
        settleTimer = null
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId)
          rafId = null
        }
        runLayout()
      }, 65)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      if (settleTimer !== null) window.clearTimeout(settleTimer)
      if (rafId !== null) window.cancelAnimationFrame(rafId)
    }
  }, [monacoReady])

  if (isTestEnv) {
    return (
      <textarea
        aria-label="代码编辑器"
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          'h-full w-full resize-none bg-transparent p-3 font-mono text-[13px] text-[var(--ink)] focus:outline-none',
          className,
        )}
      />
    )
  }

  if (!monacoReady) {
    return (
      <div className={cn('flex h-full items-center justify-center text-[12px] text-[var(--muted)]', className)}>
        初始化编辑器…
      </div>
    )
  }

  return (
    <div ref={containerRef} className={cn('h-full w-full overflow-hidden [contain:layout_size_style]', className)}>
      <Editor
        height="100%"
        language={mapMonacoLanguage(language)}
        theme={resolvedTheme === 'dark' ? 'fancode-dark' : 'fancode-light'}
        value={value}
        onChange={(next) => onChange?.(next ?? '')}
        onMount={handleMount}
        loading={
          <div className="flex h-full items-center justify-center text-[12px] text-[var(--muted)]">
            加载编辑器…
          </div>
        }
        options={editorOptions}
      />
    </div>
  )
})

export const CodeDiffViewer = memo(function CodeDiffViewer({
  original,
  modified,
  language = 'cpp',
  className,
}: {
  original: string
  modified: string
  language?: 'cpp' | 'h' | 'md' | 'txt'
  className?: string
}) {
  const { config, resolvedTheme } = useConfigStore()
  const [monacoReady, setMonacoReady] = useState(false)

  const diffOptions = useMemo<MonacoNS.editor.IDiffEditorConstructionOptions>(
    () => ({
      readOnly: true,
      renderSideBySide: true,
      fontSize: config.codeFontSize,
      lineHeight: Math.round(config.codeFontSize * config.codeLineHeight),
      fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      automaticLayout: true,
    }),
    [config.codeFontSize, config.codeLineHeight],
  )

  useEffect(() => {
    if (isTestEnv) return
    let active = true
    void ensureLocalMonaco().then(() => {
      if (active) setMonacoReady(true)
    })
    return () => {
      active = false
    }
  }, [])

  if (isTestEnv) {
    return (
      <div className={cn('grid grid-cols-2 gap-2 p-3 font-mono text-xs', className)}>
        <pre className="overflow-auto rounded border border-[var(--line)] p-2">{original}</pre>
        <pre className="overflow-auto rounded border border-[var(--line)] p-2">{modified}</pre>
      </div>
    )
  }

  if (!monacoReady) {
    return (
      <div className={cn('flex h-full items-center justify-center text-[12px] text-[var(--muted)]', className)}>
        加载对比视图…
      </div>
    )
  }

  return (
    <div className={cn('h-full w-full overflow-hidden', className)}>
      <DiffEditor
        height="100%"
        language={mapMonacoLanguage(language)}
        theme={resolvedTheme === 'dark' ? 'fancode-dark' : 'fancode-light'}
        original={original}
        modified={modified}
        options={diffOptions}
      />
    </div>
  )
})
