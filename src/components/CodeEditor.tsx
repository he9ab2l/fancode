import { useEffect, useMemo, useRef, useState } from 'react'
import type { OnMount } from '@monaco-editor/react'
import type * as MonacoNS from 'monaco-editor'
import { useShallow } from 'zustand/react/shallow'
import { ensureLocalMonaco } from '../lib/monaco-loader'
import { cn } from '../lib/utils'
import { useConfigStore } from '../stores/useConfigStore'
import { LANGUAGE_META, type LanguageId, type SyntaxDiagnostic } from '../types/ide'

const isTestEnv = import.meta.env.MODE === 'test'
type MonacoReactModule = typeof import('@monaco-editor/react')

interface LoadedMonacoBundle {
  monaco: typeof MonacoNS
  reactMod: MonacoReactModule
}

let monacoBundlePromise: Promise<LoadedMonacoBundle> | null = null
let resolvedMonacoBundle: LoadedMonacoBundle | null = null
const viewStateByModelPath = new Map<string, MonacoNS.editor.ICodeEditorViewState>()

function loadMonacoEditorBundle(): Promise<LoadedMonacoBundle> {
  if (resolvedMonacoBundle) {
    return Promise.resolve(resolvedMonacoBundle)
  }
  if (!monacoBundlePromise) {
    monacoBundlePromise = Promise.all([
      ensureLocalMonaco(),
      import('@monaco-editor/react'),
    ])
      .then(([monaco, reactMod]) => {
        const bundle = { monaco, reactMod }
        resolvedMonacoBundle = bundle
        return bundle
      })
      .catch((err) => {
        monacoBundlePromise = null
        throw err
      })
  }
  return monacoBundlePromise
}

export function CodeEditor({
  value,
  onChange,
  language = 'cpp',
  modelPath,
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
  modelPath?: string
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

  const [editorComp, setEditorComp] = useState<MonacoReactModule['default'] | null>(
    () => resolvedMonacoBundle?.reactMod.default ?? null,
  )
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retrySeed, setRetrySeed] = useState(0)

  const monacoRef = useRef<typeof MonacoNS | null>(resolvedMonacoBundle?.monaco ?? null)
  const editorRef = useRef<MonacoNS.editor.IStandaloneCodeEditor | null>(null)
  const prevModelPathRef = useRef<string | undefined>(modelPath)
  const diagnosticsRef = useRef(diagnostics)
  const cursorLineRef = useRef(onCursorLineChange)
  const saveRef = useRef(onSaveShortcut)
  const runRef = useRef(onRunShortcut)
  diagnosticsRef.current = diagnostics
  cursorLineRef.current = onCursorLineChange
  saveRef.current = onSaveShortcut
  runRef.current = onRunShortcut

  const applyDiagnosticsMarkers = (
    editor: MonacoNS.editor.IStandaloneCodeEditor | null,
    monaco: typeof MonacoNS | null,
    items: SyntaxDiagnostic[],
  ) => {
    if (!editor || !monaco || isTestEnv) return
    const model = editor.getModel()
    if (!model) return
    const markers: MonacoNS.editor.IMarkerData[] = items.map((d) => {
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
  }

  useEffect(() => {
    if (isTestEnv) return
    if (resolvedMonacoBundle) {
      monacoRef.current = resolvedMonacoBundle.monaco
      setEditorComp(() => resolvedMonacoBundle!.reactMod.default)
      return
    }
    let active = true
    setLoadError(null)
    void loadMonacoEditorBundle()
      .then(({ monaco, reactMod }) => {
        if (!active) return
        monacoRef.current = monaco
        setEditorComp(() => reactMod.default)
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : '编辑器加载失败')
      })
    return () => {
      active = false
    }
  }, [retrySeed])

  // Persist and restore per-file scroll/cursor/selection view state across switches and remounts
  useEffect(() => {
    const editor = editorRef.current
    if (!editor || isTestEnv) return
    const prevPath = prevModelPathRef.current
    if (prevPath && prevPath !== modelPath) {
      const saved = editor.saveViewState()
      if (saved) viewStateByModelPath.set(prevPath, saved)
    }
    prevModelPathRef.current = modelPath
    if (modelPath) {
      const restored = viewStateByModelPath.get(modelPath)
      if (restored) {
        queueMicrotask(() => {
          editorRef.current?.restoreViewState(restored)
        })
      }
    }
  }, [modelPath, editorComp])

  useEffect(() => {
    return () => {
      const editor = editorRef.current
      const currentPath = prevModelPathRef.current
      if (editor && currentPath) {
        const saved = editor.saveViewState()
        if (saved) viewStateByModelPath.set(currentPath, saved)
      }
    }
  }, [])

  // Narrowed deps: typing does not trigger redundant setModelMarkers churn
  useEffect(() => {
    applyDiagnosticsMarkers(editorRef.current, monacoRef.current, diagnostics)
  }, [diagnostics, modelPath, editorComp])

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
          'h-full w-full resize-none bg-transparent p-3 font-mono text-[13px] text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
          className,
        )}
      />
    )
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className={cn('flex h-full flex-col items-center justify-center gap-2 p-4 text-center', className)}
      >
        <p className="text-[12.5px] text-[var(--muted)]">{loadError}</p>
        <button
          type="button"
          onClick={() => setRetrySeed((n) => n + 1)}
          className="min-h-[24px] rounded-[6px] border border-[var(--control-border)] px-2.5 py-1 text-[12px] text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
        >
          重新加载编辑器
        </button>
      </div>
    )
  }

  if (!editorComp) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn('flex h-full items-center justify-center text-[12.5px] text-[var(--muted)]', className)}
      >
        正在准备编辑器…
      </div>
    )
  }

  const EditorComp = editorComp

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
    if (modelPath) {
      const saved = viewStateByModelPath.get(modelPath)
      if (saved) editor.restoreViewState(saved)
    }
    applyDiagnosticsMarkers(editor, monacoInstance, diagnosticsRef.current)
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
      <EditorComp
        height="100%"
        path={modelPath}
        keepCurrentModel
        language={monacoLang}
        theme={resolvedTheme === 'dark' ? 'winc-night' : 'winc-day'}
        value={value}
        onChange={(next) => onChange?.(next ?? '')}
        onMount={handleMount}
        loading={
          <div
            role="status"
            aria-live="polite"
            className="flex h-full items-center justify-center text-[12.5px] text-[var(--muted)]"
          >
            正在准备编辑器…
          </div>
        }
        options={editorOptions}
      />
    </div>
  )
}
