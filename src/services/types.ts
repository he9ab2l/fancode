import type { ProblemEntry, SyntaxDiagnostic, TestCase } from '../types/domain'

export interface ExecuteSourceFile {
  path: string
  content: string
}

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
  cases: TestCase[]
  singleCaseId?: string
}

export interface CaseExecutionResult {
  caseId: string
  /** skipped 表示用例未被真实执行（本地静态预检），不得计入通过率 */
  status: 'pass' | 'fail' | 'skipped'
  actual: string
  ms: number
  mem: string
}

export interface ExecuteResponse {
  mode: 'api-server' | 'local-preview'
  /** 结果是否由真实执行产生。false 表示只做了静态预检，不得计入通过率、不得判定题目完成。 */
  verified: boolean
  compileOk: boolean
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
