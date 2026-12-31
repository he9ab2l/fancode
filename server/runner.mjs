import { execFile, spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, normalize, relative, resolve, sep } from 'node:path'
import { performance } from 'node:perf_hooks'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const MAX_OUTPUT_BYTES = 64 * 1024
const MAX_CASES = 50
const MAX_CONCURRENT_RUNS = 4
const MAX_QUEUED_RUNS = 16
const PROBE_CACHE_TTL_MS = 30000
const COMPILE_TIMEOUT_MS = 12000
const MIN_TIME_LIMIT_MS = 100
const MAX_TIME_LIMIT_MS = 10000

let activeRuns = 0
const waitQueue = []
let cachedProbe = null
let cachedProbeAt = 0

async function withRunSlot(fn) {
  if (activeRuns >= MAX_CONCURRENT_RUNS) {
    if (waitQueue.length >= MAX_QUEUED_RUNS) {
      throw Object.assign(new Error('当前并发运行任务过多，请稍后重试'), { statusCode: 429 })
    }
    await new Promise((resolveSlot) => waitQueue.push(resolveSlot))
  }
  activeRuns += 1
  try {
    return await fn()
  } finally {
    activeRuns -= 1
    const next = waitQueue.shift()
    if (next) next()
  }
}

const ALLOWED_STANDARDS = new Set(['c++11', 'c++14', 'c++17', 'c++20', 'c++23', 'c11', 'c17', 'c23'])

const ALLOWED_FLAGS = new Set([
  '-O0',
  '-O1',
  '-O2',
  '-O3',
  '-Os',
  '-Og',
  '-Wall',
  '-Wextra',
  '-Wpedantic',
  '-Werror',
  '-Wshadow',
  '-Wconversion',
  '-Wno-unused-result',
  '-g',
  '-lm',
  '-pthread',
  '-fno-omit-frame-pointer',
  '-fsanitize=address',
  '-fsanitize=undefined',
  '-fsanitize=address,undefined',
  '-DLOCAL',
])

/** 仅向子进程传递最小必要环境变量，彻底隔离服务端 Token / API Key 等敏感信息 */
function buildScrubbedEnv(workDir) {
  return {
    PATH: process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    HOME: workDir,
    TMPDIR: workDir,
    GOCACHE: join(tmpdir(), 'fancode-gocache'),
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
  }
}

function truncateOutput(text, maxBytes = MAX_OUTPUT_BYTES) {
  if (typeof text !== 'string') return ''
  const buf = Buffer.from(text, 'utf8')
  if (buf.length <= maxBytes) return text
  return `${buf.subarray(0, maxBytes).toString('utf8')}\n…[输出已截断，超过 ${Math.round(maxBytes / 1024)} KB]`
}

export function normalizeExpectedOutput(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trimEnd()
}

export function sanitizeRelativePath(rawPath) {
  if (typeof rawPath !== 'string') return null
  const trimmed = rawPath.trim()
  if (!trimmed || trimmed.includes('\0') || trimmed.includes('\\') || trimmed.startsWith('/')) {
    return null
  }
  const normalized = normalize(trimmed)
  if (!normalized || normalized === '.' || normalized.startsWith('..') || normalized.includes(`${sep}..`)) {
    return null
  }
  // 拒绝以 '-' 或 '@' 开头的文件名/目录段，防止绕过编译器参数白名单
  for (const segment of normalized.split(sep)) {
    if (!segment || segment.startsWith('-') || segment.startsWith('@')) {
      return null
    }
  }
  return normalized
}

export function resolveSafeCompiler(compilerName, language) {
  const isC = /^c\d+$/i.test(String(language ?? '').trim()) || String(language ?? '').trim().toLowerCase() === 'c'
  const lower = String(compilerName ?? '').trim().toLowerCase()
  if (lower.includes('clang')) return isC ? 'clang' : 'clang++'
  if (lower.includes('gcc') || lower.includes('g++')) return isC ? 'gcc' : 'g++'
  return isC ? 'gcc' : 'g++'
}

export function resolveSafeStandard(language) {
  const raw = String(language ?? 'c++20').trim().toLowerCase()
  if (raw === 'cpp') return 'c++20'
  if (raw === 'c') return 'c17'
  const token = raw.replace(/^c\+\+/, 'c++')
  if (ALLOWED_STANDARDS.has(token)) return token
  return 'c++20'
}

export function parseSafeFlags(flagsRaw) {
  if (typeof flagsRaw !== 'string' || !flagsRaw.trim()) return { safe: [], rejected: [] }
  const tokens = flagsRaw.trim().split(/\s+/)
  const safe = []
  const rejected = []
  for (const tok of tokens) {
    if (ALLOWED_FLAGS.has(tok)) {
      safe.push(tok)
    } else {
      rejected.push(tok)
    }
  }
  return { safe, rejected }
}

export function parseCompilerDiagnostics(stderrText) {
  const diagnostics = []
  const seen = new Set()
  const cppRegex = /^(?:.+?):(\d+)(?::\d+)?:\s*(fatal error|error|warning):\s*(.+)$/gm
  let match
  while ((match = cppRegex.exec(stderrText)) !== null) {
    const line = Number(match[1]) || 1
    const level = match[2] === 'warning' ? 'warn' : 'error'
    const text = match[3].trim()
    const key = `${line}:${level}:${text}`
    if (!seen.has(key)) {
      seen.add(key)
      diagnostics.push({ line, level, text })
    }
  }

  // Python SyntaxError / Traceback line detection
  const pyMatch = stderrText.match(/File "[^"]+", line (\d+)[\s\S]*?\n([A-Za-z]+Error:[^\n]*)/)
  if (pyMatch) {
    const line = Number(pyMatch[1]) || 1
    const text = pyMatch[2].trim()
    const key = `${line}:error:${text}`
    if (!seen.has(key)) {
      seen.add(key)
      diagnostics.push({ line, level: 'error', text })
    }
  }

  return diagnostics
}

async function detectTool(bin, args = ['--version']) {
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, { timeout: 2500 })
    const firstLine = (stdout || stderr).split('\n')[0]?.trim() || bin
    return { bin, label: firstLine }
  } catch {
    return null
  }
}

export async function probeEnvironment(options = {}) {
  const now = Date.now()
  if (!options.force && cachedProbe && now - cachedProbeAt < PROBE_CACHE_TTL_MS) {
    return cachedProbe
  }
  const [gpp, clangpp, py3, nodeBin, goBin, rustcBin, javacBin, bashBin, lldbDap, gdb] = await Promise.all([
    detectTool('g++'),
    detectTool('clang++'),
    detectTool('python3'),
    detectTool('node'),
    detectTool('go', ['version']),
    detectTool('rustc'),
    detectTool('javac', ['-version']),
    detectTool('bash'),
    detectTool('lldb-dap'),
    detectTool('gdb'),
  ])

  const compilers = [gpp, clangpp].filter(Boolean).map((item) => `${item.bin} (${item.label})`)
  const languages = []
  if (gpp || clangpp) languages.push('cpp', 'c')
  if (py3) languages.push('python')
  if (nodeBin) languages.push('javascript', 'typescript')
  if (goBin) languages.push('go')
  if (rustcBin) languages.push('rust')
  if (javacBin) languages.push('java')
  if (bashBin) languages.push('shell')

  const dbg = lldbDap ? lldbDap.bin : gdb ? gdb.bin : null

  const result = {
    ok: languages.length > 0,
    statusText:
      languages.length > 0
        ? `运行后端就绪（支持 ${languages.join(' / ')}）`
        : '后端已启动，但未检测到可用编译器或解释器',
    compilers,
    languages,
    debugger: dbg,
  }
  cachedProbe = result
  cachedProbeAt = now
  return result
}

function killProcessGroup(child) {
  if (!child || typeof child.pid !== 'number') return
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    try {
      child.kill('SIGKILL')
    } catch {
      // already exited
    }
  }
}

function runProcessWithInput(cmd, args, { cwd, stdin, timeoutMs }) {
  return new Promise((resolvePromise) => {
    const started = performance.now()
    const child = spawn(cmd, args, {
      cwd,
      env: buildScrubbedEnv(cwd),
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    const maxCapture = MAX_OUTPUT_BYTES * 2
    const stdoutChunks = []
    const stderrChunks = []
    let stdoutBytes = 0
    let stderrBytes = 0
    let timedOut = false
    let settled = false

    const finish = (ok, exitCode, spawnErrMsg = '') => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      // Ensure no orphaned child processes remain in the process group
      killProcessGroup(child)
      const ms = Math.max(1, Math.round(performance.now() - started))
      const stdoutStr = Buffer.concat(stdoutChunks).toString('utf8')
      const stderrStr = spawnErrMsg || Buffer.concat(stderrChunks).toString('utf8')
      resolvePromise({
        ok: ok && !timedOut,
        timedOut,
        exitCode,
        ms,
        stdout: truncateOutput(stdoutStr),
        stderr: truncateOutput(stderrStr),
      })
    }

    const timer = setTimeout(() => {
      timedOut = true
      killProcessGroup(child)
    }, timeoutMs)

    child.stdout?.on('data', (chunk) => {
      if (stdoutBytes >= maxCapture) return
      stdoutChunks.push(chunk)
      stdoutBytes += chunk.length
    })

    child.stderr?.on('data', (chunk) => {
      if (stderrBytes >= maxCapture) return
      stderrChunks.push(chunk)
      stderrBytes += chunk.length
    })

    child.on('error', (err) => {
      finish(false, 1, err?.message || String(err))
    })

    child.on('close', (code, signal) => {
      const ok = code === 0 && !signal && !timedOut
      finish(ok, typeof code === 'number' ? code : 1)
    })

    if (child.stdin) {
      child.stdin.on('error', () => {})
      if (typeof stdin === 'string' && stdin.length > 0) {
        child.stdin.write(stdin)
      }
      child.stdin.end()
    }
  })
}

async function resolveAvailableCompiler(preferred, language) {
  const primary = resolveSafeCompiler(preferred, language)
  if (await detectTool(primary)) return primary
  const fallbacks = primary.includes('clang') ? ['g++', 'gcc'] : ['clang++', 'clang']
  for (const alt of fallbacks) {
    if (await detectTool(alt)) return alt
  }
  return primary
}

function buildErrorResult(compileCommand, targetCases, stderr, notice, diagnostics = []) {
  return {
    mode: 'api-server',
    verified: true,
    compileOk: false,
    runOk: false,
    timedOut: false,
    exitCode: 1,
    compileCommand,
    diagnostics,
    stdout: '',
    stderr,
    passed: 0,
    total: targetCases.length,
    ms: 0,
    mem: '—',
    caseResults: targetCases.map((c) => ({
      caseId: String(c.id),
      status: 'fail',
      actual: '未通过',
      ms: 0,
      mem: '—',
    })),
    notice,
  }
}

async function runCasesWithCommand(execCmd, execArgs, { workDir, targetCases, reqStdin, runMode = 'cases', timeLimitMs, compileCommand, compileStderr = '', diagnostics = [] }) {
  if (runMode === 'stdin' || targetCases.length === 0) {
    const execRes = await runProcessWithInput(execCmd, execArgs, {
      cwd: workDir,
      stdin: String(reqStdin ?? ''),
      timeoutMs: timeLimitMs,
    })
    const combinedDiag = diagnostics.length > 0 ? diagnostics : parseCompilerDiagnostics(execRes.stderr)
    const stderrOut = execRes.timedOut
      ? `运行超时（超过 ${timeLimitMs} ms 已终止进程）${execRes.stderr ? `\n${execRes.stderr}` : ''}`
      : execRes.stderr
    return {
      mode: 'api-server',
      verified: true,
      compileOk: true,
      runOk: execRes.ok,
      timedOut: execRes.timedOut,
      exitCode: execRes.exitCode,
      compileCommand,
      diagnostics: combinedDiag,
      stdout: execRes.stdout,
      stderr: stderrOut,
      passed: 0,
      total: 0,
      ms: execRes.ms,
      mem: '—',
      caseResults: [],
      notice: execRes.timedOut
        ? `运行超时（>${timeLimitMs} ms）`
        : execRes.ok
          ? `运行完成（耗时 ${execRes.ms} ms）`
          : `程序异常退出（退出码 ${execRes.exitCode}）`,
    }
  }

  const caseResults = []
  let passed = 0
  let maxMs = 0
  let lastStdout = ''
  let lastStderr = compileStderr
  let anyTimedOut = false
  let anyRuntimeError = false
  let firstErrorExitCode = 0

  for (const tc of targetCases) {
    const execRes = await runProcessWithInput(execCmd, execArgs, {
      cwd: workDir,
      stdin: String(tc.input ?? ''),
      timeoutMs: timeLimitMs,
    })
    maxMs = Math.max(maxMs, execRes.ms)
    lastStdout = execRes.stdout

    if (execRes.timedOut) {
      anyTimedOut = true
      anyRuntimeError = true
      if (firstErrorExitCode === 0) firstErrorExitCode = execRes.exitCode
      const msg = `TLE (> ${timeLimitMs} ms)`
      lastStderr = lastStderr ? `${lastStderr}\n[${tc.name ?? tc.label ?? tc.id}] ${msg}` : msg
      caseResults.push({ caseId: String(tc.id), status: 'fail', actual: msg, ms: execRes.ms, mem: '—' })
      continue
    }

    if (!execRes.ok) {
      anyRuntimeError = true
      if (firstErrorExitCode === 0) firstErrorExitCode = execRes.exitCode
      const msg = execRes.stderr.trim() || `RE (exit ${execRes.exitCode})`
      lastStderr = lastStderr ? `${lastStderr}\n[${tc.name ?? tc.label ?? tc.id}] ${msg}` : msg
      caseResults.push({ caseId: String(tc.id), status: 'fail', actual: msg, ms: execRes.ms, mem: '—' })
      continue
    }

    const normActual = normalizeExpectedOutput(execRes.stdout)
    const normExpect = normalizeExpectedOutput(tc.expect)
    const isPass = normActual === normExpect
    if (isPass) passed += 1
    caseResults.push({
      caseId: String(tc.id),
      status: isPass ? 'pass' : 'fail',
      actual: normActual || '(空输出)',
      ms: execRes.ms,
      mem: '—',
    })
  }

  const combinedDiag = diagnostics.length > 0 ? diagnostics : parseCompilerDiagnostics(lastStderr)
  return {
    mode: 'api-server',
    verified: true,
    compileOk: true,
    runOk: !anyTimedOut && !anyRuntimeError,
    timedOut: anyTimedOut,
    exitCode: anyRuntimeError ? firstErrorExitCode : 0,
    compileCommand,
    diagnostics: combinedDiag,
    stdout: lastStdout,
    stderr: lastStderr,
    passed,
    total: targetCases.length,
    ms: maxMs,
    mem: '—',
    caseResults,
    notice:
      passed === targetCases.length
        ? `全部 ${passed}/${targetCases.length} 组用例真实运行通过`
        : `真实运行完成：通过 ${passed}/${targetCases.length} 组用例`,
  }
}

function normalizeLanguageFamily(rawLang, entryFile = '') {
  const lower = String(rawLang ?? '').trim().toLowerCase()
  if (lower === 'python' || lower === 'py') return 'python'
  if (lower === 'javascript' || lower === 'js') return 'javascript'
  if (lower === 'typescript' || lower === 'ts') return 'typescript'
  if (lower === 'go' || lower === 'golang') return 'go'
  if (lower === 'rust' || lower === 'rs') return 'rust'
  if (lower === 'java') return 'java'
  if (lower === 'shell' || lower === 'sh' || lower === 'bash') return 'shell'
  if (lower.startsWith('c++') || lower === 'cpp' || lower === 'c' || /^c\d+$/.test(lower)) return 'cpp'

  const ext = extname(String(entryFile)).toLowerCase()
  if (ext === '.py') return 'python'
  if (ext === '.js' || ext === '.mjs') return 'javascript'
  if (ext === '.ts') return 'typescript'
  if (ext === '.go') return 'go'
  if (ext === '.rs') return 'rust'
  if (ext === '.java') return 'java'
  if (ext === '.sh') return 'shell'
  return 'cpp'
}

export async function executeRequest(req) {
  const family = normalizeLanguageFamily(req?.language, req?.entryFile)
  if (family === 'cpp') {
    return executeCppRequest(req)
  }
  return withRunSlot(() => executeNonCppRequest(req, family))
}

async function executeNonCppRequest(req, family) {
  const runMode = req?.runMode === 'stdin' ? 'stdin' : 'cases'
  const cases = Array.isArray(req?.cases) ? req.cases.slice(0, MAX_CASES) : []
  const targetCases =
    runMode === 'stdin' ? [] : req?.singleCaseId ? cases.filter((c) => c.id === req.singleCaseId) : cases
  const timeLimitMs = Math.max(
    MIN_TIME_LIMIT_MS,
    Math.min(MAX_TIME_LIMIT_MS, Number(req?.timeLimitMs) || 2000),
  )

  const workDir = await mkdtemp(join(tmpdir(), 'fancode-run-'))
  try {
    const extByFamily = {
      python: '.py',
      javascript: '.mjs',
      typescript: '.ts',
      go: '.go',
      rust: '.rs',
      java: '.java',
      shell: '.sh',
    }
    const defaultEntry = family === 'java' ? 'Main.java' : `main${extByFamily[family] || '.txt'}`
    const safeEntry = sanitizeRelativePath(req?.entryFile) || defaultEntry

    const incomingFiles = Array.isArray(req?.files) && req.files.length > 0 ? req.files : null
    let entryWritten = false
    if (incomingFiles) {
      for (const item of incomingFiles) {
        const rel = sanitizeRelativePath(item?.path)
        if (!rel) {
          return buildErrorResult(family, targetCases, `非法文件路径：${String(item?.path ?? '')}`, '检测到非法路径，已中止执行。')
        }
        const abs = resolve(workDir, rel)
        if (relative(workDir, abs).startsWith('..')) throw new Error('Path traversal blocked')
        await mkdir(dirname(abs), { recursive: true })
        await writeFile(abs, String(item?.content ?? ''), 'utf8')
        if (rel === safeEntry) entryWritten = true
      }
    }

    if (!entryWritten) {
      const entryAbs = resolve(workDir, safeEntry)
      await mkdir(dirname(entryAbs), { recursive: true })
      await writeFile(entryAbs, String(req?.code ?? ''), 'utf8')
    }

    if (family === 'python') {
      if (!(await detectTool('python3'))) {
        return buildErrorResult('python3', targetCases, '服务器未安装 python3', '未检测到 python3 运行环境')
      }
      return await runCasesWithCommand('python3', ['-I', safeEntry], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `python3 ${safeEntry}`,
      })
    }

    if (family === 'javascript') {
      return await runCasesWithCommand('node', [safeEntry], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `node ${safeEntry}`,
      })
    }

    if (family === 'typescript') {
      return await runCasesWithCommand('node', ['--experimental-strip-types', safeEntry], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `node --experimental-strip-types ${safeEntry}`,
      })
    }

    if (family === 'shell') {
      return await runCasesWithCommand('bash', [safeEntry], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `bash ${safeEntry}`,
      })
    }

    if (family === 'go') {
      if (!(await detectTool('go', ['version']))) {
        return buildErrorResult('go', targetCases, '服务器未安装 Go 工具链', '未检测到 go 编译器')
      }
      const outBin = join(workDir, 'app')
      const buildRes = await runProcessWithInput('go', ['build', '-o', outBin, safeEntry], {
        cwd: workDir,
        stdin: '',
        timeoutMs: COMPILE_TIMEOUT_MS,
      })
      if (!buildRes.ok) {
        return buildErrorResult(`go build ${safeEntry}`, targetCases, buildRes.stderr || 'Go 编译失败', 'Go 编译未通过', parseCompilerDiagnostics(buildRes.stderr))
      }
      return await runCasesWithCommand(outBin, [], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `go build ${safeEntry}`,
      })
    }

    if (family === 'rust') {
      if (!(await detectTool('rustc'))) {
        return buildErrorResult('rustc', targetCases, '服务器未安装 Rust (rustc)', '未检测到 rustc 编译器')
      }
      const outBin = join(workDir, 'app')
      const buildRes = await runProcessWithInput('rustc', ['-O', safeEntry, '-o', outBin], {
        cwd: workDir,
        stdin: '',
        timeoutMs: COMPILE_TIMEOUT_MS,
      })
      if (!buildRes.ok) {
        return buildErrorResult(`rustc ${safeEntry}`, targetCases, buildRes.stderr || 'Rust 编译失败', 'Rust 编译未通过', parseCompilerDiagnostics(buildRes.stderr))
      }
      return await runCasesWithCommand(outBin, [], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `rustc -O ${safeEntry}`,
      })
    }

    if (family === 'java') {
      if (!(await detectTool('javac', ['-version']))) {
        return buildErrorResult('javac', targetCases, '服务器未安装 JDK (javac)', '未检测到 Java 编译器')
      }
      const buildRes = await runProcessWithInput('javac', [safeEntry], {
        cwd: workDir,
        stdin: '',
        timeoutMs: COMPILE_TIMEOUT_MS,
      })
      if (!buildRes.ok) {
        return buildErrorResult(`javac ${safeEntry}`, targetCases, buildRes.stderr || 'Java 编译失败', 'Java 编译未通过', parseCompilerDiagnostics(buildRes.stderr))
      }
      const className = basename(safeEntry, '.java')
      return await runCasesWithCommand('java', ['-cp', dirname(safeEntry) || '.', className], {
        workDir,
        targetCases,
        reqStdin: req?.stdin,
        runMode,
        timeLimitMs,
        compileCommand: `javac ${safeEntry} && java ${className}`,
      })
    }

    return buildErrorResult(family, targetCases, `暂不支持运行语言：${family}`, '当前语言暂不支持云端运行')
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {})
  }
}

export async function executeCppRequest(req) {
  return withRunSlot(() => executeCppRequestInner(req))
}

async function executeCppRequestInner(req) {
  const language = resolveSafeStandard(req?.language)
  const isC = language.startsWith('c') && !language.startsWith('c++')
  const compilerBin = await resolveAvailableCompiler(req?.compiler, language)
  const { safe: safeFlags, rejected } = parseSafeFlags(req?.flags)
  const timeLimitMs = Math.max(
    MIN_TIME_LIMIT_MS,
    Math.min(MAX_TIME_LIMIT_MS, Number(req?.timeLimitMs) || 1000),
  )

  const runMode = req?.runMode === 'stdin' ? 'stdin' : 'cases'
  const cases = Array.isArray(req?.cases) ? req.cases.slice(0, MAX_CASES) : []
  const targetCases =
    runMode === 'stdin' ? [] : req?.singleCaseId ? cases.filter((c) => c.id === req.singleCaseId) : cases

  if (rejected.length > 0) {
    return buildErrorResult(
      `${compilerBin} -std=${language}`,
      targetCases,
      `安全校验拦截：以下编译参数不在白名单中：${rejected.join(', ')}`,
      '编译参数未通过本地安全白名单校验。',
      [{ line: 1, level: 'error', text: `包含未授权编译参数：${rejected.join(', ')}` }],
    )
  }

  const workDir = await mkdtemp(join(tmpdir(), 'fancode-run-'))
  try {
    const sourceFiles = []
    const incomingFiles = Array.isArray(req?.files) && req.files.length > 0 ? req.files : null

    if (incomingFiles) {
      for (const item of incomingFiles) {
        const rel = sanitizeRelativePath(item?.path)
        if (!rel) {
          return buildErrorResult(
            `${compilerBin} -std=${language}`,
            targetCases,
            `安全校验拦截：拒绝写入越界或非法路径「${String(item?.path ?? '')}」`,
            '多文件联编检测到非法路径，已中止执行。',
            [{ line: 1, level: 'error', text: `非法文件路径：${String(item?.path ?? '')}` }],
          )
        }
        const abs = resolve(workDir, rel)
        const checkRel = relative(workDir, abs)
        if (checkRel.startsWith('..') || checkRel === '') {
          throw new Error('Path traversal blocked')
        }
        await mkdir(dirname(abs), { recursive: true })
        await writeFile(abs, String(item?.content ?? ''), 'utf8')

        const ext = extname(rel).toLowerCase()
        if (isC ? ext === '.c' : ext === '.cpp' || ext === '.cc' || ext === '.cxx') {
          sourceFiles.push(rel)
        }
      }
    }

    if (sourceFiles.length === 0) {
      const entryName = sanitizeRelativePath(req?.entryFile) || (isC ? 'main.c' : 'main.cpp')
      const entryAbs = resolve(workDir, entryName)
      await mkdir(dirname(entryAbs), { recursive: true })
      await writeFile(entryAbs, String(req?.code ?? ''), 'utf8')
      sourceFiles.push(entryName)
    }

    const outBin = join(workDir, 'a.out')
    const includeDirs = new Set(['.'])
    for (const sf of sourceFiles) {
      const dir = dirname(sf)
      if (dir && dir !== '.') includeDirs.add(dir)
    }
    const includeArgs = Array.from(includeDirs).flatMap((d) => ['-I', d])
    const prefixedSources = sourceFiles.map((s) => (s.startsWith('.') ? s : `./${s}`))
    const compileArgs = [`-std=${language}`, ...safeFlags, ...includeArgs, ...prefixedSources, '-o', outBin]
    const compileCommand = [compilerBin, `-std=${language}`, ...safeFlags, ...sourceFiles].join(' ')

    const compileRes = await runProcessWithInput(compilerBin, compileArgs, {
      cwd: workDir,
      stdin: '',
      timeoutMs: COMPILE_TIMEOUT_MS,
    })

    const diagnostics = parseCompilerDiagnostics(compileRes.stderr)

    if (!compileRes.ok) {
      return {
        mode: 'api-server',
        verified: true,
        compileOk: false,
        runOk: false,
        timedOut: Boolean(compileRes.timedOut),
        exitCode: compileRes.exitCode,
        compileCommand,
        diagnostics,
        stdout: compileRes.stdout,
        stderr: compileRes.timedOut
          ? `编译超时（>${COMPILE_TIMEOUT_MS} ms）\n${compileRes.stderr}`.trim()
          : compileRes.stderr || '编译失败（无详细输出）',
        passed: 0,
        total: targetCases.length,
        ms: compileRes.ms,
        mem: '—',
        caseResults: targetCases.map((c) => ({
          caseId: String(c.id),
          status: 'fail',
          actual: '编译失败',
          ms: 0,
          mem: '—',
        })),
        notice: '真实编译未通过，请查看编译器诊断与错误输出。',
      }
    }

    return await runCasesWithCommand(outBin, [], {
      workDir,
      targetCases,
      reqStdin: req?.stdin,
      runMode,
      timeLimitMs,
      compileCommand,
      compileStderr: compileRes.stderr,
      diagnostics,
    })
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {})
  }
}
