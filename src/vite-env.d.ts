/// <reference types="vite/client" />

declare module 'monaco-editor/editor/editor.worker.js?worker' {
  const worker: new () => Worker
  export default worker
}

declare module '@excalidraw/excalidraw/index.css' {}
