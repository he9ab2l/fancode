import type * as MonacoNS from 'monaco-editor'

let monacoInitPromise: Promise<typeof MonacoNS> | null = null
let resolvedMonaco: typeof MonacoNS | null = null

export function getLoadedMonaco(): typeof MonacoNS | null {
  return resolvedMonaco
}

/**
 * 按需加载 Monaco 核心编辑器与主流语言语法定义，配置原汁原味 Winc 夜航 / 晴昼 编辑器配色。
 */
export function ensureLocalMonaco(): Promise<typeof MonacoNS> {
  if (!monacoInitPromise) {
    monacoInitPromise = Promise.all([
      import('monaco-editor/editor/editor.api.js'),
      import('monaco-editor/editor/editor.worker.js?worker'),
      import('@monaco-editor/react'),
      import('monaco-editor/languages/definitions/cpp/register.js'),
      import('monaco-editor/languages/definitions/python/register.js'),
      import('monaco-editor/languages/definitions/javascript/register.js'),
      import('monaco-editor/languages/definitions/typescript/register.js'),
      import('monaco-editor/languages/definitions/go/register.js'),
      import('monaco-editor/languages/definitions/rust/register.js'),
      import('monaco-editor/languages/definitions/java/register.js'),
      import('monaco-editor/languages/definitions/markdown/register.js'),
      import('monaco-editor/languages/definitions/html/register.js'),
      import('monaco-editor/languages/definitions/css/register.js'),
      import('monaco-editor/languages/definitions/shell/register.js'),
      import('monaco-editor/languages/definitions/sql/register.js'),
      import('monaco-editor/languages/definitions/yaml/register.js'),
      import('monaco-editor/editor/browser/coreCommands.js'),
      import('monaco-editor/editor/browser/widget/codeEditor/codeEditorWidget.js'),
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
      .then(([monacoMod, workerMod, monacoReactMod]) => {
        if (typeof self !== 'undefined') {
          ;(self as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
            getWorker() {
              const WorkerCtor = workerMod.default
              return new WorkerCtor()
            },
          }
        }
        monacoReactMod.loader.config({ monaco: monacoMod })

        // Winc Night（「Winc 夜航」）OKLCH 均衡语法色 + 蓝灰炭底 #1B1E24 + WCAG AA 行号对比度
        monacoMod.editor.defineTheme('winc-night', {
          base: 'vs-dark',
          inherit: true,
          rules: [
            { token: '', foreground: 'D4D8DF' },
            { token: 'comment', foreground: '8B93A1', fontStyle: 'italic' },
            { token: 'keyword', foreground: 'D7915C' },
            { token: 'type', foreground: '6DDAD6' },
            { token: 'string', foreground: '75B18B' },
            { token: 'number', foreground: 'C28EC4' },
            { token: 'identifier', foreground: 'D4D8DF' },
            { token: 'function', foreground: '6FB7F0' },
            { token: 'delimiter', foreground: '959CA8' },
          ],
          colors: {
            'editor.background': '#1B1E24',
            'editor.foreground': '#D4D8DF',
            'editorLineNumber.foreground': '#8B93A1',
            'editorLineNumber.activeForeground': '#D4D8DF',
            'editor.lineHighlightBackground': '#20242C',
            'editorGutter.background': '#1B1E24',
            'editor.selectionBackground': '#2C4468',
            'editorCursor.foreground': '#78AEF2',
            'editorIndentGuide.background1': '#252932',
            'editorIndentGuide.activeBackground1': '#3B4252',
            'editorWidget.background': '#23272E',
            'editorWidget.border': '#343A46',
          },
        })

        // Winc Day（「Winc 晴昼」）低眩光柔灰白底 #FBFBFC + WCAG AA 行号对比度
        monacoMod.editor.defineTheme('winc-day', {
          base: 'vs',
          inherit: true,
          rules: [
            { token: '', foreground: '24272E' },
            { token: 'comment', foreground: '616875', fontStyle: 'italic' },
            { token: 'keyword', foreground: 'B54728' },
            { token: 'type', foreground: '1A7485' },
            { token: 'string', foreground: '147452' },
            { token: 'number', foreground: '6C43A8' },
            { token: 'function', foreground: '2B66D2' },
            { token: 'delimiter', foreground: '5C6370' },
          ],
          colors: {
            'editor.background': '#FBFBFC',
            'editor.foreground': '#24272E',
            'editorLineNumber.foreground': '#616875',
            'editorLineNumber.activeForeground': '#24272E',
            'editor.lineHighlightBackground': '#F3F5F8',
            'editorGutter.background': '#FBFBFC',
            'editor.selectionBackground': '#C9DCFA',
            'editorCursor.foreground': '#2B66D2',
            'editorIndentGuide.background1': '#ECEEF2',
            'editorIndentGuide.activeBackground1': '#D0D5DF',
            'editorWidget.background': '#FFFFFF',
            'editorWidget.border': '#DCDFE6',
          },
        })
        resolvedMonaco = monacoMod
        return monacoMod
      })
      .catch((err) => {
        monacoInitPromise = null
        throw err
      })
  }
  return monacoInitPromise
}
