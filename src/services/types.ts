import type { LanguageId, ProblemItem, SyntaxDiagnostic, TestCaseItem } from '../types/ide'

export interface ExecuteSourceFile {
  path: string
  content: string
}

export type ExecuteRunMode = 'cases' | 'stdin'

export interface ExecuteRequest {
  problemId: string
  code: string
  entryFile?: string
  files?: ExecuteSourceFile[]
  language: string
  compiler: string
  flags: string
  timeLimitMs: number
  memLimitMb: number
  stdin?: string
  cases: TestCaseItem[]
  singleCaseId?: string
  runMode?: ExecuteRunMode
}

export interface CaseExecutionResult {
  caseId: string
  status: 'pass' | 'fail' | 'skipped'
  actual: string
  ms: number
  mem: string
}

export interface ExecuteResponse {
  mode: 'api-server' | 'local-preview'
  verified: boolean
  compileOk: boolean
  runOk?: boolean
  timedOut?: boolean
  exitCode?: number
  compileCommand: string
  diagnostics: SyntaxDiagnostic[]
  stdout: string
  stderr: string
  passed: number
  total: number
  ms: number
  mem: string
  caseResults: CaseExecutionResult[]
  notice: string
}

export type AiTaskKind = 'walkthrough' | 'diagnose' | 'complexity' | 'parse-problem' | 'ask'

export interface AiAssistRequest {
  task: AiTaskKind
  title?: string
  language?: LanguageId
  statement?: string
  code?: string
  selectedLine?: number
  lastStderr?: string
  failedCase?: TestCaseItem
  rawProblemText?: string
  question?: string
  problem?: ProblemItem
}

export interface AiAssistResponse {
  mode: 'openai-compatible' | 'offline-heuristic'
  title: string
  markdown: string
}

export interface BackendHealth {
  ok: boolean
  statusText: string
  compilers?: string[]
  languages?: string[]
  debugger?: string | null
}
