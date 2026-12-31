import type { BackendConfig } from '../core/config'
import { checkCppSyntax } from './syntax'
import type { BackendHealth, CaseExecutionResult, ExecuteRequest, ExecuteResponse } from './types'

const HEALTH_TIMEOUT_MS = 5000
const EXECUTE_TIMEOUT_MS = 15000

/**
 * 将编译器展示名归一化为可执行命令（避免 GCC 14 -> gcc++ 或 g++ -> g++++）。
 */
export function resolveCompilerCommand(compiler: string, language: string, flags: string, fileName = 'main.cpp'): string {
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

  const stdToken = language.trim().toLowerCase().replace(/^c\+\+/, 'c++')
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

function normalizeBackendExecuteResponse(raw: unknown, fallbackCommand: string, totalFallback: number): ExecuteResponse {
  if (!raw || typeof raw !== 'object') {
    throw new Error('后端返回的数据格式无效')
  }
  const data = raw as Partial<ExecuteResponse>
  const caseResults: CaseExecutionResult[] = Array.isArray(data.caseResults)
    ? data.caseResults.map((item) => ({
        caseId: String(item.caseId ?? ''),
        status: item.status === 'pass' || item.status === 'fail' || item.status === 'skipped' ? item.status : 'fail',
        actual: typeof item.actual === 'string' ? item.actual : '—',
        ms: typeof item.ms === 'number' && Number.isFinite(item.ms) ? item.ms : 0,
        mem: typeof item.mem === 'string' ? item.mem : '—',
      }))
    : []

  return {
    mode: 'api-server',
    verified: true,
    compileOk: Boolean(data.compileOk),
    compileCommand: typeof data.compileCommand === 'string' && data.compileCommand ? data.compileCommand : fallbackCommand,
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

function buildBackendAuthHeaders(backend: BackendConfig): Record<string, string> {
  const token = backend.apiToken?.trim()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function checkBackendHealth(backend: BackendConfig): Promise<BackendHealth> {
  if (backend.mode === 'local-browser') {
    return {
      ok: true,
      statusText: '当前为本地静态预检模式（未启用编译服务）',
    }
  }
  const base = backend.apiBaseUrl.trim().replace(/\/+$/, '')
  if (!base) {
    return { ok: false, statusText: '请先填写编译服务地址' }
  }
  try {
    const res = await fetchWithTimeout(
      `${base}/api/health`,
      { method: 'GET', headers: buildBackendAuthHeaders(backend) },
      HEALTH_TIMEOUT_MS,
    )
    if (!res.ok) {
      return {
        ok: false,
        statusText:
          res.status === 401
            ? '服务端鉴权失败（HTTP 401），请核对本地服务访问令牌'
            : `服务端返回 HTTP ${res.status}`,
      }
    }
    const data = (await res.json()) as Partial<BackendHealth>
    return {
      ok: data.ok !== false,
      statusText: data.statusText ?? '编译服务连接正常',
      compilers: Array.isArray(data.compilers) ? data.compilers : undefined,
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
      statusText: `无法连接到 ${base}（${msg}）`,
    }
  }
}

/**
 * 执行代码入口：
 * - 若配置为 api-server，则透传给后端 /api/execute 执行真实编译与沙箱对拍
 * - 否则只做纯前端静态预检：不执行用例、不返回任何「通过」，结果标为 verified: false
 */
export async function executeCode(req: ExecuteRequest, backend: BackendConfig): Promise<ExecuteResponse> {
  const compileCommand = resolveCompilerCommand(req.compiler, req.language, req.flags)
  const targetCases = req.singleCaseId
    ? req.cases.filter((c) => c.id === req.singleCaseId)
    : req.cases

  if (backend.mode === 'api-server' && backend.apiBaseUrl.trim()) {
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
          ? '编译服务鉴权失败（HTTP 401），请在设置中填写有效的访问令牌'
          : `编译服务返回异常（HTTP ${res.status}）`,
      )
    }
    const json: unknown = await res.json()
    return normalizeBackendExecuteResponse(json, compileCommand, targetCases.length)
  }

  // 本地浏览器预检模式
  const diagnostics = checkCppSyntax(req.code)
  const errors = diagnostics.filter((d) => d.level === 'error')

  if (errors.length > 0) {
    return {
      mode: 'local-preview',
      verified: false,
      compileOk: false,
      compileCommand,
      diagnostics,
      stdout: '',
      stderr: errors.map((e) => `main.cpp:${e.line}: error: ${e.text}`).join('\n'),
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
      notice: '静态预检发现语法错误，用例未执行。可在「设置 → 后端执行与 AI 接口」接入编译服务。',
    }
  }

  const caseResults: CaseExecutionResult[] = targetCases.map((c) => ({
    caseId: c.id,
    status: 'skipped',
    actual: '—',
    ms: 0,
    mem: '—',
  }))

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
    caseResults,
    notice: '静态预检通过，但未执行任何用例：结果不计入通过率与题目进度。前往「设置 → 后端执行与 AI 接口」接入编译服务后即可真实运行。',
  }
}
