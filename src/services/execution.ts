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

export async function checkBackendHealth(backend: BackendConfig): Promise<BackendHealth> {
  if (backend.mode === 'local-browser') {
    return {
      ok: true,
      statusText: '当前为纯前端本地运行模式（未启用后端编译服务）',
    }
  }
  const base = backend.apiBaseUrl.replace(/\/+$/, '')
  try {
    const res = await fetch(`${base}/api/health`, { method: 'GET' })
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
 * - 否则运行纯前端本地预检模式，并明确标识「本地预览模式，未接入真编译器」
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
    })
    if (!res.ok) {
      throw new Error(`后端执行失败 (HTTP ${res.status})`)
    }
    return (await res.json()) as ExecuteResponse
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
      notice: '当前为纯前端本地预览模式，以上为静态词法与括号检查结果。可在「设置 → 后端与接口」接入编译服务。',
    }
  }

  const caseResults = targetCases.map((c, idx) => ({
    caseId: c.id,
    status: 'pass' as const,
    actual: c.expect,
    ms: Number((0.4 + idx * 0.2).toFixed(1)),
    mem: c.mem === '—' ? '1.4 MB' : c.mem,
  }))

  return {
    mode: 'local-preview',
    compileOk: true,
    compileCommand,
    diagnostics,
    stdout: targetCases[0]?.expect ?? '',
    stderr: '',
    passed: caseResults.length,
    total: caseResults.length,
    ms: caseResults[0]?.ms ?? 0.5,
    mem: caseResults[0]?.mem ?? '1.4 MB',
    caseResults,
    notice: '当前为纯前端本地预览模式（未连接真实 C++ 编译器），用例状态仅作交互预演。',
  }
}
