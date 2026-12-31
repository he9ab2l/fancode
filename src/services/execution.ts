import type { BackendConfig } from '../core/config'
import { checkCppSyntax } from './syntax'
import type { BackendHealth, CaseExecutionResult, ExecuteRequest, ExecuteResponse } from './types'

const HEALTH_TIMEOUT_MS = 5000
const EXECUTE_TIMEOUT_MS = 15000

export function resolveCompilerCommand(
  compiler: string,
  language: string,
  flags: string,
  fileName = 'main.cpp',
): string {
  const lowerLang = language.trim().toLowerCase()
  if (lowerLang === 'python') return `python3 ${fileName}`
  if (lowerLang === 'javascript') return `node ${fileName}`
  if (lowerLang === 'typescript') return `tsx ${fileName}`
  if (lowerLang === 'go') return `go run ${fileName}`
  if (lowerLang === 'rust') return `rustc ${fileName}`
  if (lowerLang === 'java') return `javac ${fileName}`
  if (lowerLang === 'shell') return `bash ${fileName}`

  const lower = compiler.trim().toLowerCase()
  let bin = 'clang++'
  if (lower.includes('clang')) {
    bin = 'clang++'
  } else if (lower.includes('gcc') || lower.includes('g++')) {
    bin = 'g++'
  } else if (lower.includes('msvc') || lower.includes('cl')) {
    bin = 'cl'
  } else if (lower) {
    const token = lower.split(/\s+/)[0]
    bin = token.endsWith('++') ? token : `${token}++`
  }

  const stdToken = lowerLang === 'cpp' ? 'c++20' : lowerLang === 'c' ? 'c17' : lowerLang
  const stdFlag = stdToken ? `-std=${stdToken}` : '-std=c++20'
  return [bin, stdFlag, flags.trim(), fileName].filter(Boolean).join(' ')
}

async function fetchWithTimeout(input: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    globalThis.clearTimeout(timer)
  }
}

function buildBackendAuthHeaders(backend: BackendConfig): Record<string, string> {
  const token = backend.apiToken?.trim()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function normalizeBackendExecuteResponse(
  raw: unknown,
  fallbackCommand: string,
  totalFallback: number,
): ExecuteResponse {
  if (!raw || typeof raw !== 'object') {
    throw new Error('后端返回的数据格式无效')
  }
  const data = raw as Partial<ExecuteResponse>
  const caseResults: CaseExecutionResult[] = Array.isArray(data.caseResults)
    ? data.caseResults.map((item) => ({
        caseId: String(item.caseId ?? ''),
        status:
          item.status === 'pass' || item.status === 'fail' || item.status === 'skipped'
            ? item.status
            : 'fail',
        actual: typeof item.actual === 'string' ? item.actual : '—',
        ms: typeof item.ms === 'number' && Number.isFinite(item.ms) ? item.ms : 0,
        mem: typeof item.mem === 'string' ? item.mem : '—',
      }))
    : []

  return {
    mode: 'api-server',
    verified: true,
    compileOk: Boolean(data.compileOk),
    runOk: typeof data.runOk === 'boolean' ? data.runOk : undefined,
    timedOut: typeof data.timedOut === 'boolean' ? data.timedOut : undefined,
    exitCode: typeof data.exitCode === 'number' && Number.isFinite(data.exitCode) ? data.exitCode : undefined,
    compileCommand:
      typeof data.compileCommand === 'string' && data.compileCommand
        ? data.compileCommand
        : fallbackCommand,
    diagnostics: Array.isArray(data.diagnostics) ? data.diagnostics : [],
    stdout: typeof data.stdout === 'string' ? data.stdout : '',
    stderr: typeof data.stderr === 'string' ? data.stderr : '',
    passed: typeof data.passed === 'number' && Number.isFinite(data.passed) ? data.passed : 0,
    total: typeof data.total === 'number' && Number.isFinite(data.total) ? data.total : totalFallback,
    ms: typeof data.ms === 'number' && Number.isFinite(data.ms) ? data.ms : 0,
    mem: typeof data.mem === 'string' ? data.mem : '—',
    caseResults,
    notice: typeof data.notice === 'string' ? data.notice : '',
  }
}

export async function checkBackendHealth(backend: BackendConfig): Promise<BackendHealth> {
  if (backend.mode === 'local-browser') {
    return {
      ok: true,
      statusText: '本地预览模式（未连接编译运行后端）',
    }
  }
  const base = backend.apiBaseUrl.trim().replace(/\/+$/, '')
  const endpoint = `${base}/api/health`
  try {
    const res = await fetchWithTimeout(
      endpoint,
      { method: 'GET', headers: buildBackendAuthHeaders(backend) },
      HEALTH_TIMEOUT_MS,
    )
    if (!res.ok) {
      return {
        ok: false,
        statusText:
          res.status === 401
            ? '服务端鉴权失败（HTTP 401），请核对访问令牌 (Bearer Token)'
            : `服务端返回 HTTP ${res.status}`,
      }
    }
    const data = (await res.json()) as Partial<BackendHealth>
    return {
      ok: data.ok !== false,
      statusText: data.statusText ?? '运行后端连接正常',
      compilers: Array.isArray(data.compilers) ? data.compilers : undefined,
      languages: Array.isArray(data.languages) ? data.languages : undefined,
      debugger: data.debugger ?? null,
    }
  } catch (err) {
    const msg =
      err instanceof DOMException && err.name === 'AbortError'
        ? `连接超时（>${HEALTH_TIMEOUT_MS / 1000}s）`
        : err instanceof Error
          ? err.message
          : '网络异常'
    return {
      ok: false,
      statusText: `无法连接到 ${base || '当前域名 /api'}（${msg}）`,
    }
  }
}

export async function executeCode(req: ExecuteRequest, backend: BackendConfig): Promise<ExecuteResponse> {
  const entry = req.entryFile || 'main.cpp'
  const compileCommand = resolveCompilerCommand(req.compiler, req.language, req.flags, entry)
  const targetCases =
    req.runMode === 'stdin'
      ? []
      : req.singleCaseId
        ? req.cases.filter((c) => c.id === req.singleCaseId)
        : req.cases

  if (backend.mode === 'api-server') {
    const base = backend.apiBaseUrl.trim().replace(/\/+$/, '')
    const res = await fetchWithTimeout(
      `${base}/api/execute`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildBackendAuthHeaders(backend),
        },
        body: JSON.stringify(req),
      },
      EXECUTE_TIMEOUT_MS,
    )
    if (!res.ok) {
      throw new Error(
        res.status === 401
          ? '运行后端鉴权失败（HTTP 401），请在设置中核对访问令牌'
          : `运行后端返回异常（HTTP ${res.status}）`,
      )
    }
    const json: unknown = await res.json()
    return normalizeBackendExecuteResponse(json, compileCommand, targetCases.length)
  }

  // 本地浏览器静态预检模式（诚实不伪造通过率）
  const isCppLike =
    req.language.toLowerCase().startsWith('c++') ||
    req.language.toLowerCase() === 'cpp' ||
    req.language.toLowerCase() === 'c'
  const diagnostics = isCppLike
    ? checkCppSyntax(req.code)
    : !req.code.trim()
      ? [{ line: 1, level: 'error' as const, text: '代码为空，无法运行。' }]
      : []
  const errors = diagnostics.filter((d) => d.level === 'error')

  if (errors.length > 0) {
    return {
      mode: 'local-preview',
      verified: false,
      compileOk: false,
      compileCommand,
      diagnostics,
      stdout: '',
      stderr: errors.map((e) => `${entry}:${e.line}: error: ${e.text}`).join('\n'),
      passed: 0,
      total: targetCases.length,
      ms: 0,
      mem: '—',
      caseResults: targetCases.map((c) => ({
        caseId: c.id,
        status: 'fail',
        actual: '预检未通过',
        ms: 0,
        mem: '—',
      })),
      notice: '静态预检发现错误，未执行代码。在设置中接入运行后端后可真实编译与执行。',
    }
  }

  return {
    mode: 'local-preview',
    verified: false,
    compileOk: true,
    compileCommand,
    diagnostics,
    stdout: '',
    stderr: '',
    passed: 0,
    total: targetCases.length,
    ms: 0,
    mem: '—',
    caseResults: targetCases.map((c) => ({
      caseId: c.id,
      status: 'skipped',
      actual: '—',
      ms: 0,
      mem: '—',
    })),
    notice: '静态预检通过（未连接后端，用例未真实执行）。在右下角「设置」中填入后端地址与令牌即可真实运行。',
  }
}
