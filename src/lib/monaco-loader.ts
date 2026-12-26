import { loader } from '@monaco-editor/react'
import type * as MonacoNS from 'monaco-editor'

let monacoInitPromise: Promise<typeof MonacoNS> | null = null

/**
 * 按需加载 Monaco 核心编辑器 + C/C++ / Markdown 语言定义。
 * 避免全量导入 monaco-editor 带来的 70+ 无关语言与 TS/HTML/CSS/JSON 语言服务。
 */
export function ensureLocalMonaco(): Promise<typeof MonacoNS> {
  if (!monacoInitPromise) {
    monacoInitPromise = Promise.all([
      import('monaco-editor/editor/editor.api.js'),
      import('monaco-editor/editor/editor.worker.js?worker'),
      import('monaco-editor/languages/definitions/cpp/register.js'),
      import('monaco-editor/languages/definitions/markdown/register.js'),
      import('monaco-editor/editor/browser/coreCommands.js'),
      import('monaco-editor/editor/browser/widget/codeEditor/codeEditorWidget.js'),
      import('monaco-editor/editor/browser/widget/diffEditor/diffEditor.contribution.js'),
      import('monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js'),
      import('monaco-editor/editor/contrib/clipboard/browser/clipboard.js'),
      import('monaco-editor/editor/contrib/comment/browser/comment.js'),
      import('monaco-editor/editor/contrib/contextmenu/browser/contextmenu.js'),
      import('monaco-editor/editor/contrib/find/browser/findController.js'),
      import('monaco-editor/editor/contrib/folding/browser/folding.js'),
      import('monaco-editor/editor/contrib/gotoError/browser/gotoError.js'),
      import('monaco-editor/editor/contrib/hover/browser/hoverContribution.js'),
      import('monaco-editor/editor/contrib/indentation/browser/indentation.js'),
      import('monaco-editor/editor/contrib/lineSelection/browser/lineSelection.js'),
      import('monaco-editor/editor/contrib/linesOperations/browser/linesOperations.js'),
      import('monaco-editor/editor/contrib/multicursor/browser/multicursor.js'),
      import('monaco-editor/editor/contrib/smartSelect/browser/smartSelect.js'),
      import('monaco-editor/editor/contrib/suggest/browser/suggestController.js'),
      import('monaco-editor/editor/contrib/wordHighlighter/browser/wordHighlighter.js'),
      import('monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js'),
    ])
      .then(([monacoMod, workerMod]) => {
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
            { token: 'comment', foreground: '71717a', fontStyle: 'italic' },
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
            'editor.lineHighlightBackground': '#17171c',
            'editorGutter.background': '#111114',
            'editor.selectionBackground': '#263040',
            'editorCursor.foreground': '#e4e4e7',
            'editorIndentGuide.background1': '#222229',
            'editorIndentGuide.activeBackground1': '#363640',
          },
        })
        monacoMod.editor.defineTheme('fancode-light', {
          base: 'vs',
          inherit: true,
          rules: [
            { token: 'comment', foreground: '8e8e98', fontStyle: 'italic' },
            { token: 'keyword', foreground: '1d4ed8' },
            { token: 'type', foreground: '0f766e' },
            { token: 'string', foreground: 'b45309' },
            { token: 'number', foreground: 'be123c' },
          ],
          colors: {
            'editor.background': '#ffffff',
            'editor.foreground': '#18181b',
            'editorLineNumber.foreground': '#a1a1aa',
            'editorLineNumber.activeForeground': '#3f3f46',
            'editor.lineHighlightBackground': '#f6f6f8',
            'editorGutter.background': '#ffffff',
            'editor.selectionBackground': '#dbeafe',
            'editorCursor.foreground': '#18181b',
            'editorIndentGuide.background1': '#ededf0',
            'editorIndentGuide.activeBackground1': '#d4d4d8',
          },
        })
        return monacoMod
      })
      .catch((err) => {
        monacoInitPromise = null
        throw err
      })
  }
  return monacoInitPromise
}
