import { useEffect, useMemo, useRef, useState } from 'react'
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react'
import type * as MonacoNS from 'monaco-editor'
import { useShallow } from 'zustand/react/shallow'
import { ensureLocalMonaco } from '../lib/monaco-loader'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import { LANGUAGE_META, type LanguageId, type SyntaxDiagnostic } from '../types/ide'

const isTestEnv = import.meta.env.MODE === 'test'

export function CodeEditor({
  value,
  onChange,
  language = 'cpp',
  diagnostics = [],
  onCursorLineChange,
  onSaveShortcut,
  onRunShortcut,
  readOnly = false,
  className,
}: {
  value: string
  onChange?: (val: string) => void
  language?: LanguageId
  diagnostics?: SyntaxDiagnostic[]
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
  const cursorLineRef = useRef(onCursorLineChange)
  const saveRef = useRef(onSaveShortcut)
  const runRef = useRef(onRunShortcut)
  cursorLineRef.current = onCursorLineChange
  saveRef.current = onSaveShortcut
  runRef.current = onRunShortcut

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
    monaco.editor.setModelMarkers(model, 'fancode-diag', markers)
  }, [diagnostics, value, monacoReady])

  const editorOptions = useMemo(
    () => ({
      readOnly,
      fontSize: codeFontSize,
      lineHeight: Math.round(codeFontSize * codeLineHeight),
      fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace",
      lineNumbers: (showLineNumbers ? 'on' : 'off') as 'on' | 'off',
      folding: codeFolding,
      glyphMargin: false,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      tabSize: 2,
      insertSpaces: true,
      padding: { top: 10, bottom: 14 },
      renderLineHighlight: 'line' as const,
      overviewRulerBorder: false,
      automaticLayout: true,
    }),
    [readOnly, codeFontSize, codeLineHeight, showLineNumbers, codeFolding],
  )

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

  if (loadError) {
    return (
      <div className={cn('flex h-full flex-col items-center justify-center gap-2 p-4 text-center', className)}>
        <p className="text-[12.5px] text-[var(--muted)]">{loadError}</p>
        <button
          type="button"
          onClick={() => setRetrySeed((n) => n + 1)}
          className="rounded-[6px] border border-[var(--control-border)] px-2.5 py-1 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)]"
        >
          重新加载编辑器
        </button>
      </div>
    )
  }

  if (!monacoReady) {
    return (
      <div className={cn('flex h-full items-center justify-center text-[12.5px] text-[var(--muted)]', className)}>
        正在准备编辑器…
      </div>
    )
  }

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
    editor.onDidChangeCursorPosition((e) => {
      cursorLineRef.current?.(e.position.lineNumber)
    })
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
      saveRef.current?.()
    })
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, () => {
      runRef.current?.()
    })
  }

  const monacoLang = LANGUAGE_META[language]?.monaco ?? 'plaintext'

  return (
    <div className={cn('h-full w-full overflow-hidden', className)}>
      <Editor
        height="100%"
        language={monacoLang}
        theme={resolvedTheme === 'dark' ? 'winc-night' : 'winc-day'}
        value={value}
        onChange={(next) => onChange?.(next ?? '')}
        onMount={handleMount}
        loading={
          <div className="flex h-full items-center justify-center text-[12.5px] text-[var(--muted)]">
            正在准备编辑器…
          </div>
        }
        options={editorOptions}
      />
    </div>
  )
}

export function CodeDiffViewer({
  original,
  modified,
  language = 'cpp',
  className,
}: {
  original: string
  modified: string
  language?: LanguageId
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
        <pre className="overflow-auto rounded border border-[var(--border)] p-2">{original}</pre>
        <pre className="overflow-auto rounded border border-[var(--border)] p-2">{modified}</pre>
      </div>
    )
  }

  if (!monacoReady) {
    return (
      <div className={cn('flex h-full items-center justify-center text-[12.5px] text-[var(--muted)]', className)}>
        正在准备对比视图…
      </div>
    )
  }

  return (
    <div className={cn('h-full w-full overflow-hidden', className)}>
      <DiffEditor
        height="100%"
        language={LANGUAGE_META[language]?.monaco ?? 'plaintext'}
        theme={resolvedTheme === 'dark' ? 'winc-night' : 'winc-day'}
        original={original}
        modified={modified}
        options={diffOptions}
      />
    </div>
  )
}
