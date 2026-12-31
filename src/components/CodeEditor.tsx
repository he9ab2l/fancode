import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react'
import type * as MonacoNS from 'monaco-editor'
import { useShallow } from 'zustand/react/shallow'
import { ensureLocalMonaco } from '../lib/monaco-loader'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import type { SyntaxDiagnostic } from '../types/domain'
import { Button } from './ui'

const isTestEnv = import.meta.env.MODE === 'test'
const EMPTY_NUMBERS: number[] = []
const EMPTY_DIAGNOSTICS: SyntaxDiagnostic[] = []
const EDITOR_LOADING_FALLBACK = (
  <div className="flex h-full items-center justify-center text-[length:var(--text-sm)] text-[var(--muted)]">
    正在准备编辑器…
  </div>
)

function mapMonacoLanguage(lang: 'cpp' | 'h' | 'md' | 'txt'): string {
  if (lang === 'md') return 'markdown'
  if (lang === 'txt') return 'plaintext'
  return 'cpp'
}

export const CodeEditor = memo(function CodeEditor({
  value,
  onChange,
  language = 'cpp',
  breakpoints = EMPTY_NUMBERS,
  disabledBreakpoints = EMPTY_NUMBERS,
  activeDebugLine,
  diagnostics = EMPTY_DIAGNOSTICS,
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
  diagnostics?: SyntaxDiagnostic[]
  onToggleBreakpoint?: (line: number) => void
  onCursorLineChange?: (line: number) => void
  onSaveShortcut?: () => void
  onRunShortcut?: () => void
  readOnly?: boolean
  className?: string
}) {
  const { codeFontSize, codeLineHeight, showLineNumbers, codeFolding, resolvedTheme } = useConfigStore(
    useShallow((s) => ({
      codeFontSize: s.config.codeFontSize,
      codeLineHeight: s.config.codeLineHeight,
      showLineNumbers: s.config.showLineNumbers,
      codeFolding: s.config.codeFolding,
      resolvedTheme: s.resolvedTheme,
    })),
  )

  const [monacoReady, setMonacoReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retrySeed, setRetrySeed] = useState(0)

  const monacoRef = useRef<typeof MonacoNS | null>(null)
  const editorRef = useRef<MonacoNS.editor.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<MonacoNS.editor.IEditorDecorationsCollection | null>(null)
  const onChangeRef = useRef(onChange)
  const toggleBpRef = useRef(onToggleBreakpoint)
  const cursorLineRef = useRef(onCursorLineChange)
  const saveRef = useRef(onSaveShortcut)
  const runRef = useRef(onRunShortcut)
  onChangeRef.current = onChange
  toggleBpRef.current = onToggleBreakpoint
  cursorLineRef.current = onCursorLineChange
  saveRef.current = onSaveShortcut
  runRef.current = onRunShortcut

  const handleEditorChange = useCallback((next: string | undefined) => {
    onChangeRef.current?.(next ?? '')
  }, [])

  const handleMount: OnMount = useCallback((editor, monacoInstance) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
    decorationsRef.current = editor.createDecorationsCollection([])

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
    setLoadError(null)
    void ensureLocalMonaco()
      .then((mod) => {
        if (!active) return
        monacoRef.current = mod
        setMonacoReady(true)
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : '编辑器加载失败')
      })
    return () => {
      active = false
    }
  }, [retrySeed])

  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco || isTestEnv) return

    const disabledSet = new Set(disabledBreakpoints)
    const decs: MonacoNS.editor.IModelDeltaDecoration[] = []
    for (const ln of breakpoints) {
      const disabled = disabledSet.has(ln)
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
    const markers: MonacoNS.editor.IMarkerData[] = diagnostics.map((d) => {
      const clampedLine = Math.max(1, Math.min(d.line, model.getLineCount()))
      return {
        startLineNumber: clampedLine,
        endLineNumber: clampedLine,
        startColumn: 1,
        endColumn: model.getLineMaxColumn(clampedLine),
        message: d.text,
        severity: d.level === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      }
    })
    monaco.editor.setModelMarkers(model, 'fancode-lint', markers)
  }, [diagnostics, value, monacoReady])

  const hasBreakpointHandler = Boolean(onToggleBreakpoint)
  const editorOptions = useMemo(
    () => ({
      readOnly,
      fontSize: codeFontSize,
      lineHeight: Math.round(codeFontSize * codeLineHeight),
      fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
      lineNumbers: (showLineNumbers ? 'on' : 'off') as 'on' | 'off',
      folding: codeFolding,
      glyphMargin: hasBreakpointHandler,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      tabSize: 2,
      insertSpaces: true,
      padding: { top: 12, bottom: 12 },
      renderLineHighlight: 'line' as const,
      overviewRulerBorder: false,
      automaticLayout: true,
    }),
    [readOnly, codeFontSize, codeLineHeight, showLineNumbers, codeFolding, hasBreakpointHandler],
  )

  if (isTestEnv) {
    return (
      <textarea
        aria-label="代码编辑器"
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(
          'h-full w-full resize-none bg-transparent p-3 font-mono text-[length:var(--text-sm)] text-[var(--ink)] focus:outline-none',
          className,
        )}
      />
    )
  }

  if (loadError) {
    return (
      <div className={cn('flex h-full flex-col items-center justify-center gap-2.5 p-4 text-center', className)}>
        <p className="text-[length:var(--text-sm)] text-[var(--muted)]">{loadError}</p>
        <Button size="xs" variant="outline" onClick={() => setRetrySeed((n) => n + 1)}>
          重新加载编辑器
        </Button>
      </div>
    )
  }

  if (!monacoReady) {
    return (
      <div className={cn('flex h-full items-center justify-center text-[length:var(--text-sm)] text-[var(--muted)]', className)}>
        正在准备编辑器…
      </div>
    )
  }

  return (
    <div className={cn('h-full w-full overflow-hidden', className)}>
      <Editor
        height="100%"
        language={mapMonacoLanguage(language)}
        theme={resolvedTheme === 'dark' ? 'fancode-dark' : 'fancode-light'}
        value={value}
        onChange={handleEditorChange}
        onMount={handleMount}
        loading={EDITOR_LOADING_FALLBACK}
        options={editorOptions}
      />
    </div>
  )
})

export function CodeDiffViewer({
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
  const { codeFontSize, codeLineHeight, resolvedTheme } = useConfigStore(
    useShallow((s) => ({
      codeFontSize: s.config.codeFontSize,
      codeLineHeight: s.config.codeLineHeight,
      resolvedTheme: s.resolvedTheme,
    })),
  )
  const [monacoReady, setMonacoReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retrySeed, setRetrySeed] = useState(0)

  useEffect(() => {
    if (isTestEnv) return
    let active = true
    setLoadError(null)
    void ensureLocalMonaco()
      .then(() => {
        if (active) setMonacoReady(true)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : '对比视图加载失败')
      })
    return () => {
      active = false
    }
  }, [retrySeed])

  const diffOptions = useMemo(
    () => ({
      readOnly: true,
      renderSideBySide: true,
      fontSize: codeFontSize,
      lineHeight: Math.round(codeFontSize * codeLineHeight),
      fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      automaticLayout: true,
    }),
    [codeFontSize, codeLineHeight],
  )

  if (isTestEnv) {
    return (
      <div className={cn('grid grid-cols-2 gap-2 p-3 font-mono text-xs', className)}>
        <pre className="overflow-auto rounded border border-[var(--line)] p-2">{original}</pre>
        <pre className="overflow-auto rounded border border-[var(--line)] p-2">{modified}</pre>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className={cn('flex h-full flex-col items-center justify-center gap-2.5 p-4 text-center', className)}>
        <p className="text-[length:var(--text-sm)] text-[var(--muted)]">{loadError}</p>
        <Button size="xs" variant="outline" onClick={() => setRetrySeed((n) => n + 1)}>
          重新加载对比视图
        </Button>
      </div>
    )
  }

  if (!monacoReady) {
    return (
      <div className={cn('flex h-full items-center justify-center text-[length:var(--text-sm)] text-[var(--muted)]', className)}>
        正在准备对比视图…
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
}
