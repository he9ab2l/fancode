/// <reference types="vite/client" />

declare module 'monaco-editor/editor/editor.worker.js?worker' {
  const worker: new () => Worker
  export default worker
}

declare module 'monaco-editor/editor/editor.api.js' {
  import type * as monaco from 'monaco-editor'
  export = monaco
}

declare module 'monaco-editor/languages/definitions/*' {}
declare module 'monaco-editor/editor/browser/*' {}
declare module 'monaco-editor/editor/contrib/*' {}
declare module 'monaco-editor/editor/common/*' {}
declare module 'monaco-editor/base/*' {}

declare module '@excalidraw/excalidraw/index.css' {}
