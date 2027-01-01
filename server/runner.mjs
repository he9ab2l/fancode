import { execFile, spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, normalize, relative, resolve, sep } from 'node:path'
import { performance } from 'node:perf_hooks'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const MAX_OUTPUT_BYTES = 64 * 1024
const MAX_CASES = 50
const MAX_WORKSPACE_FILES = 64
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

/**
 * 统一将 req.files 多文件或 req.code 单文件安全落盘到 workDir。
 * options: { defaultEntry, collectSources?, compileCommandLabel, targetCases }
 * 返回 { ok, errorResult, safeEntry, sourceFiles }。
 */
export async function stageWorkspaceFiles(workDir, req, options = {}) {
  const { defaultEntry, collectSources, compileCommandLabel, targetCases = [] } = options
  const isCppMode = typeof collectSources === 'function'
  const safeEntry = sanitizeRelativePath(req?.entryFile) || defaultEntry
  const incomingFiles = Array.isArray(req?.files) && req.files.length > 0 ? req.files : null
  const sourceFiles = []
  const writtenFiles = []

  if (incomingFiles) {
    if (incomingFiles.length > MAX_WORKSPACE_FILES) {
      const errorResult = buildErrorResult(
        compileCommandLabel,
        targetCases,
        `安全校验拦截：单次运行附带文件数量（${incomingFiles.length}）超出 ${MAX_WORKSPACE_FILES} 个上限`,
        '附带文件数量超出限制，已中止执行。',
      )
      return { ok: false, errorResult, safeEntry, sourceFiles: [] }
    }
    for (const item of incomingFiles) {
      const rel = sanitizeRelativePath(item?.path)
      if (!rel) {
        const rawPath = String(item?.path ?? '')
        const errorResult = isCppMode
          ? buildErrorResult(
              compileCommandLabel,
              targetCases,
              `安全校验拦截：拒绝写入越界或非法路径「${rawPath}」`,
              '多文件联编检测到非法路径，已中止执行。',
              [{ line: 1, level: 'error', text: `非法文件路径：${rawPath}` }],
            )
          : buildErrorResult(
              compileCommandLabel,
              targetCases,
              `非法文件路径：${rawPath}`,
              '检测到非法路径，已中止执行。',
            )
        return { ok: false, errorResult, safeEntry, sourceFiles: [] }
      }
      const abs = resolve(workDir, rel)
      const checkRel = relative(workDir, abs)
      if (checkRel.startsWith('..') || checkRel === '') {
        throw new Error('Path traversal blocked')
      }
      await mkdir(dirname(abs), { recursive: true })
      await writeFile(abs, String(item?.content ?? ''), 'utf8')
      writtenFiles.push(rel)
      if (isCppMode && collectSources(rel)) {
        sourceFiles.push(rel)
      }
    }
  }

  const entryWritten = writtenFiles.includes(safeEntry)
  const shouldWriteCode = isCppMode ? sourceFiles.length === 0 : !entryWritten
  if (shouldWriteCode) {
    const entryAbs = resolve(workDir, safeEntry)
    const checkRel = relative(workDir, entryAbs)
    if (checkRel.startsWith('..') || checkRel === '') {
      throw new Error('Path traversal blocked')
    }
    await mkdir(dirname(entryAbs), { recursive: true })
    await writeFile(entryAbs, String(req?.code ?? ''), 'utf8')
    writtenFiles.push(safeEntry)
    if (isCppMode) sourceFiles.push(safeEntry)
  }

  return {
    ok: true,
    errorResult: null,
    safeEntry,
    sourceFiles: isCppMode ? sourceFiles : writtenFiles,
  }
}

/**
 * 非 C/C++ 语言声明式运行配置：
 * - defaultEntry: 默认入口文件名
 * - probe: 探测工具及参数；missing: 缺失时的错误信息
 * - compile: 可选编译步骤；exec: 生成最终执行命令
 */
const NON_CPP_RUNNERS = {
  python: {
    defaultEntry: 'main.py',
    probe: { bin: 'python3', args: ['--version'], command: 'python3', stderr: '服务器未安装 python3', notice: '未检测到 python3 运行环境' },
    exec: (safeEntry) => ({ cmd: 'python3', args: ['-I', safeEntry], label: `python3 ${safeEntry}` }),
  },
  javascript: {
    defaultEntry: 'main.mjs',
    exec: (safeEntry) => ({ cmd: 'node', args: [safeEntry], label: `node ${safeEntry}` }),
  },
  typescript: {
    defaultEntry: 'main.ts',
    exec: (safeEntry) => ({ cmd: 'node', args: ['--experimental-strip-types', safeEntry], label: `node --experimental-strip-types ${safeEntry}` }),
  },
  shell: {
    defaultEntry: 'main.sh',
    exec: (safeEntry) => ({ cmd: 'bash', args: [safeEntry], label: `bash ${safeEntry}` }),
  },
  go: {
    defaultEntry: 'main.go',
    probe: { bin: 'go', args: ['version'], command: 'go', stderr: '服务器未安装 Go 工具链', notice: '未检测到 go 编译器' },
    compile: (safeEntry, workDir) => ({
      cmd: 'go',
      args: ['build', '-o', join(workDir, 'app'), safeEntry],
      failureCommand: `go build ${safeEntry}`,
      failureStderr: 'Go 编译失败',
      failureNotice: 'Go 编译未通过',
    }),
    exec: (safeEntry, workDir) => ({ cmd: join(workDir, 'app'), args: [], label: `go build ${safeEntry}` }),
  },
  rust: {
    defaultEntry: 'main.rs',
    probe: { bin: 'rustc', args: ['--version'], command: 'rustc', stderr: '服务器未安装 Rust (rustc)', notice: '未检测到 rustc 编译器' },
    compile: (safeEntry, workDir) => ({
      cmd: 'rustc',
      args: ['-O', safeEntry, '-o', join(workDir, 'app')],
      failureCommand: `rustc ${safeEntry}`,
      failureStderr: 'Rust 编译失败',
      failureNotice: 'Rust 编译未通过',
    }),
    exec: (safeEntry, workDir) => ({ cmd: join(workDir, 'app'), args: [], label: `rustc -O ${safeEntry}` }),
  },
  java: {
    defaultEntry: 'Main.java',
    probe: { bin: 'javac', args: ['-version'], command: 'javac', stderr: '服务器未安装 JDK (javac)', notice: '未检测到 Java 编译器' },
    compile: (safeEntry) => ({
      cmd: 'javac',
      args: [safeEntry],
      failureCommand: `javac ${safeEntry}`,
      failureStderr: 'Java 编译失败',
      failureNotice: 'Java 编译未通过',
    }),
    exec: (safeEntry) => {
      const className = basename(safeEntry, '.java')
      return {
        cmd: 'java',
        args: ['-cp', dirname(safeEntry) || '.', className],
        label: `javac ${safeEntry} && java ${className}`,
      }
    },
  },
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

  const runner = NON_CPP_RUNNERS[family]
  if (!runner) {
    return buildErrorResult(family, targetCases, `暂不支持运行语言：${family}`, '当前语言暂不支持云端运行')
  }

  const workDir = await mkdtemp(join(tmpdir(), 'fancode-run-'))
  try {
    const staged = await stageWorkspaceFiles(workDir, req, {
      defaultEntry: runner.defaultEntry,
      compileCommandLabel: family,
      targetCases,
    })
    if (!staged.ok) return staged.errorResult
    const { safeEntry } = staged

    if (runner.probe && !(await detectTool(runner.probe.bin, runner.probe.args))) {
      return buildErrorResult(runner.probe.command, targetCases, runner.probe.stderr, runner.probe.notice)
    }

    if (runner.compile) {
      const build = runner.compile(safeEntry, workDir)
      const buildRes = await runProcessWithInput(build.cmd, build.args, {
        cwd: workDir,
        stdin: '',
        timeoutMs: COMPILE_TIMEOUT_MS,
      })
      if (!buildRes.ok) {
        return buildErrorResult(
          build.failureCommand,
          targetCases,
          buildRes.stderr || build.failureStderr,
          build.failureNotice,
          parseCompilerDiagnostics(buildRes.stderr),
        )
      }
    }

    const exec = runner.exec(safeEntry, workDir)
    return await runCasesWithCommand(exec.cmd, exec.args, {
      workDir,
      targetCases,
      reqStdin: req?.stdin,
      runMode,
      timeLimitMs,
      compileCommand: exec.label,
    })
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
    const staged = await stageWorkspaceFiles(workDir, req, {
      defaultEntry: isC ? 'main.c' : 'main.cpp',
      compileCommandLabel: `${compilerBin} -std=${language}`,
      targetCases,
      collectSources: (rel) => {
        const ext = extname(rel).toLowerCase()
        return isC ? ext === '.c' : ext === '.cpp' || ext === '.cc' || ext === '.cxx'
      },
    })
    if (!staged.ok) return staged.errorResult
    const { sourceFiles } = staged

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
