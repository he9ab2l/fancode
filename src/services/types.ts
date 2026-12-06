import type { ProblemEntry, TestCase } from '../lib/data'

export interface ExecuteRequest {
  problemId: string
  code: string
  language: string
  compiler: string
  flags: string
  timeLimitMs: number
  memLimitMb: number
  stdin?: string
  cases: TestCase[]
  singleCaseId?: string
}

export interface CaseExecutionResult {
  caseId: string
  status: 'pass' | 'fail'
  actual: string
  ms: number
  mem: string
}

export interface ExecuteResponse {
  mode: 'api-server' | 'local-preview'
  compileOk: boolean
  compileCommand: string
  diagnostics: { line: number; level: 'error' | 'warn'; text: string }[]
  stdout: string
  stderr: string
  passed: number
  total: number
  ms: number
  mem: string
  caseResults: CaseExecutionResult[]
  notice: string
}

export type AiTaskKind = 'walkthrough' | 'diagnose' | 'complexity' | 'parse-problem'

export interface AiAssistRequest {
  task: AiTaskKind
  problem: ProblemEntry
  code: string
  selectedLine?: number
  lastStderr?: string
  failedCase?: TestCase
  rawProblemText?: string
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
  debugger?: string | null
}
