export type Difficulty = '简单' | '中等' | '困难'
export type ProblemStatus = '待做' | '进行中' | '已完成' | '错题' | '需复习'

export interface WorkspaceFile {
  id: string
  name: string
  folder: string
  lang: 'cpp' | 'h' | 'md' | 'txt'
  content: string
}

export interface CodeVersion {
  id: string
  fileId: string
  fileName: string
  savedAt: string
  note: string
  content: string
}

export interface TestCase {
  id: string
  label: string
  input: string
  expect: string
  actual: string
  ms: number
  mem: string
  status: 'pass' | 'fail' | 'skipped' | 'idle'
}

export interface RunHistoryItem {
  id: string
  at: string
  isoDate?: string
  status: 'pass' | 'fail' | 'skipped' | 'compile_error'
  passed: number
  total: number
  ms: number
  mem: string
  stdout: string
  stderr: string
}

export interface SolutionEntry {
  id: string
  title: string
  time: string
  space: string
  code: string
  updatedAt: string
  versions: { savedAt: string; note: string; code: string }[]
}

export interface DebugVar {
  name: string
  type: string
  value: string
  scope: 'local' | 'param' | 'global' | 'return'
  changed?: boolean
  children?: { key: string; val: string }[]
}

export interface VizSnapshot {
  kind: 'array' | 'matrix' | 'string' | 'list' | 'stack_queue' | 'tree' | 'graph' | 'stl' | 'struct'
  title: string
  arrayItems?: { index: number; val: string; pointers?: string[]; active?: boolean }[]
  matrixRows?: string[][]
  listNodes?: { id: string; val: string; next: string | null; pointers?: string[]; flipped?: boolean }[]
  stackItems?: string[]
  treeNodes?: { id: string; val: string; left?: string; right?: string; active?: boolean }[]
  graphEdges?: { from: string; to: string }[]
  stlPairs?: { key: string; val: string; active?: boolean }[]
  structFields?: { name: string; type: string; val: string }[]
}

export interface DebugBreakpoint {
  line: number
  enabled: boolean
  condition: string
  hits: number
}

export interface DebugFrame {
  id: number
  line: number
  label: string
  detail: string
  stack: { fn: string; at: string; params: string; ret?: string; active?: boolean }[]
  callGraph: { fn: string; note: string; active?: boolean }[]
  vars: DebugVar[]
  heap: { addr: string; label: string; cells: string[]; hot?: number } | null
  stackMap: { name: string; val: string; bytes: number }[]
  ptr: { name: string; addr: string; target: string; deref: string } | null
  events: { label: string; kind: 'call' | 'assign' | 'branch' | 'return' }[]
  viz: VizSnapshot
  elapsed: string
}

export interface CanvasNode {
  id: string
  x: number
  y: number
  w: number
  h: number
  kind: 'box' | 'circle' | 'text' | 'note' | 'cell' | 'image'
  title: string
  body: string
  tone?: 'plain' | 'accent' | 'ok' | 'warn'
  groupId?: string
  hidden?: boolean
  imageUrl?: string
}

export interface CanvasEdge {
  id: string
  from: string
  to: string
  kind?: 'arrow' | 'line' | 'dashed'
  label?: string
}

export interface CanvasStroke {
  id: string
  points: { x: number; y: number }[]
  color?: string
}

export interface CanvasBoardSnapshot {
  savedAt: string
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  strokes: CanvasStroke[]
  sceneData?: string
}

export interface CanvasBoard {
  id: string
  name: string
  updatedAt: string
  revision?: number
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  strokes: CanvasStroke[]
  sceneData?: string
  historySnapshots: CanvasBoardSnapshot[]
}

export interface ProblemAiSummary {
  approach: string
  complexity: string
  pitfall: string
  refactorTip: string
  knowledgeTags: string[]
}

export interface ProblemEntry {
  id: string
  slug: string
  title: string
  source: string
  difficulty: Difficulty
  tags: string[]
  dataStructures: string[]
  collections: string[]
  starred: boolean
  status: ProblemStatus
  attempts: number
  updatedAt: string
  completedAt?: string
  reviewCount: number
  nextReview?: string
  reviewReason?: string
  standard: string
  compiler: string
  flags: string
  timeLimitMs: number
  memLimitMb: number
  readStdin: boolean
  killOnTimeout: boolean
  statement: string
  ioSpec: string
  constraintNote: string
  ideaNote: string
  timeComplexity: string
  spaceComplexity: string
  samples: { input: string; output: string; note?: string }[]
  ranges: string[]
  files: WorkspaceFile[]
  folders: string[]
  versions: CodeVersion[]
  solutions: SolutionEntry[]
  cases: TestCase[]
  runHistory: RunHistoryItem[]
  stdin: string
  breakpoints: DebugBreakpoint[]
  debugFrames: DebugFrame[]
  boards: CanvasBoard[]
  activeBoardId: string
  aiSummary: ProblemAiSummary
}

export type NoteCategory = '算法笔记' | '数据结构' | '数学笔记' | '代码笔记' | '代码片段' | '算法模板' | '错题'

export interface NoteEntry {
  id: string
  title: string
  category: NoteCategory
  body: string
  tags: string[]
  starred: boolean
  problemId?: string
  boardName?: string
  codeFile?: string
  updatedAt: string
}

export interface StudyTask {
  id: string
  title: string
  kind: '计划' | '待办' | '复习'
  due: string
  done: boolean
  problemId?: string
}

export interface ActionHistoryItem {
  id: string
  at: string
  isoDate?: string
  label: string
  route: string
}

export interface CodeTemplate {
  id: string
  name: string
  description: string
  snippet: string
}

export interface SyntaxDiagnostic {
  line: number
  level: 'error' | 'warn'
  text: string
}

export interface StudySession {
  id: string
  /** YYYY-MM-DD 本地日期 */
  date: string
  problemId: string
  minutes: number
}
