import type { BackendConfig } from '../core/config'
import type { BackendHealth, ExecuteRequest, ExecuteResponse } from './types'

/**
 * 静态语法快速预检（在未连接后端真编译器时，给出诚实的词法/括号检查，而非一律放行）
 */
function checkLocalSyntax(code: string): { line: number; level: 'error' | 'warn'; text: string }[] {
  const out: { line: number; level: 'error' | 'warn'; text: string }[] = []
  const lines = code.split('\n')

  if (!code.trim()) {
    out.push({ line: 1, level: 'error', text: '源文件为空，缺少可执行代码。' })
    return out
  }

  let braceBalance = 0
  let parenBalance = 0
  lines.forEach((raw, idx) => {
    const ln = idx + 1
    if (raw.includes('SYNTAX_ERROR')) {
      out.push({ line: ln, level: 'error', text: '检测到语法错误占位标记 SYNTAX_ERROR' })
    }
    if (raw.includes('.size()') && !raw.includes('(int)')) {
      out.push({ line: ln, level: 'warn', text: '无符号 size_t 与 int 比较建议显式强转 (int)' })
    }
    for (const ch of raw) {
      if (ch === '{') braceBalance += 1
      if (ch === '}') braceBalance -= 1
      if (ch === '(') parenBalance += 1
      if (ch === ')') parenBalance -= 1
    }
  })

  if (braceBalance !== 0) {
    out.push({ line: lines.length, level: 'error', text: '大括号 {} 未配对闭合。' })
  }
  if (parenBalance !== 0) {
    out.push({ line: lines.length, level: 'error', text: '小括号 () 未配对闭合。' })
  }
  return out
}

/** 后端请求超时：地址填错时不会让按钮永久 loading */
const REQUEST_TIMEOUT_MS = 15_000

export async function checkBackendHealth(backend: BackendConfig): Promise<BackendHealth> {
  if (backend.mode === 'local-browser') {
    return {
      ok: true,
      statusText: '当前为纯前端本地运行模式（未启用后端编译服务）',
    }
  }
  const base = backend.apiBaseUrl.replace(/\/+$/, '')
  try {
    const res = await fetch(`${base}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!res.ok) {
      return { ok: false, statusText: `服务端返回 HTTP ${res.status}` }
    }
    const data = (await res.json()) as Partial<BackendHealth>
    return {
      ok: true,
      statusText: data.statusText ?? '后端服务连接正常',
      compilers: data.compilers,
      debugger: data.debugger ?? null,
    }
  } catch (err) {
    return {
      ok: false,
      statusText: `无法连接到 ${base}（${err instanceof Error ? err.message : '网络异常'}）`,
    }
  }
}

/**
 * 执行代码入口：
 * - 若配置为 api-server，则透传给后端 /api/execute 执行真实编译与沙箱对拍
 * - 否则只做纯前端静态预检：不执行用例、不返回任何「通过」，结果标为 verified: false
 */
export async function executeCode(req: ExecuteRequest, backend: BackendConfig): Promise<ExecuteResponse> {
  const compilerBin = req.compiler.toLowerCase().split(' ')[0] || 'clang'
  const stdFlag = `-std=${req.language.toLowerCase()}`
  const compileCommand = `${compilerBin}++ ${stdFlag} ${req.flags} main.cpp`.trim()

  if (backend.mode === 'api-server' && backend.apiBaseUrl.trim()) {
    const base = backend.apiBaseUrl.replace(/\/+$/, '')
    const res = await fetch(`${base}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!res.ok) {
      throw new Error(`后端执行失败 (HTTP ${res.status})`)
    }
    const data = (await res.json()) as Omit<ExecuteResponse, 'verified'>
    return { ...data, verified: true }
  }

  // 本地浏览器预检模式
  const targetCases = req.singleCaseId
    ? req.cases.filter((c) => c.id === req.singleCaseId)
    : req.cases

  const diagnostics = checkLocalSyntax(req.code)
  const errors = diagnostics.filter((d) => d.level === 'error')

  if (errors.length > 0) {
    return {
      mode: 'local-preview',
      // 编译不通过是静态检查给出的确定结论，但用例从未真正执行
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
        actual: '编译未通过',
        ms: 0,
        mem: '—',
      })),
      notice: '本地静态预检发现编译级错误，用例未执行。可在「设置 → 后端与接口」接入编译服务。',
    }
  }

  const caseResults = targetCases.map((c) => ({
    caseId: c.id,
    status: 'skipped' as const,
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
    notice: '本地静态预检通过，未执行任何用例：结果不计入通过率与运行统计。在「设置 → 后端与接口」接入编译服务后才能真实判题。',
  }
}
