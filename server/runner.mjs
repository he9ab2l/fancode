import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path'
import { performance } from 'node:perf_hooks'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const MAX_OUTPUT_BYTES = 64 * 1024
const COMPILE_TIMEOUT_MS = 10000
const MIN_TIME_LIMIT_MS = 100
const MAX_TIME_LIMIT_MS = 10000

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
  return normalized
}

export function resolveSafeCompiler(compilerName, language) {
  const isC = /^c\d+$/i.test(String(language ?? '').trim())
  const lower = String(compilerName ?? '').trim().toLowerCase()
  if (lower.includes('clang')) return isC ? 'clang' : 'clang++'
  if (lower.includes('gcc') || lower.includes('g++')) return isC ? 'gcc' : 'g++'
  return isC ? 'gcc' : 'g++'
}

export function resolveSafeStandard(language) {
  const token = String(language ?? 'c++20')
    .trim()
    .toLowerCase()
    .replace(/^c\+\+/, 'c++')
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
  const regex = /^(?:.+?):(\d+)(?::\d+)?:\s*(fatal error|error|warning):\s*(.+)$/gm
  let match
  while ((match = regex.exec(stderrText)) !== null) {
    const line = Number(match[1]) || 1
    const level = match[2] === 'warning' ? 'warn' : 'error'
    const text = match[3].trim()
    const key = `${line}:${level}:${text}`
    if (!seen.has(key)) {
      seen.add(key)
      diagnostics.push({ line, level, text })
    }
  }
  return diagnostics
}

async function detectTool(bin, args = ['--version']) {
  try {
    const { stdout } = await execFileAsync(bin, args, { timeout: 2500 })
    const firstLine = stdout.split('\n')[0]?.trim() || bin
    return { bin, label: firstLine }
  } catch {
    return null
  }
}

export async function probeEnvironment() {
  const [gpp, clangpp, lldbDap, gdb] = await Promise.all([
    detectTool('g++'),
    detectTool('clang++'),
    detectTool('lldb-dap'),
    detectTool('gdb'),
  ])

  const compilers = [gpp, clangpp].filter(Boolean).map((item) => `${item.bin} (${item.label})`)
  const dbg = lldbDap ? lldbDap.bin : gdb ? gdb.bin : null

  return {
    ok: compilers.length > 0,
    statusText:
      compilers.length > 0
        ? `本地编译服务就绪（检测到 ${compilers.length} 个编译器）`
        : '本地服务已启动，但未检测到 g++ 或 clang++',
    compilers,
    debugger: dbg,
  }
}

function runProcessWithInput(cmd, args, { cwd, stdin, timeoutMs }) {
  return new Promise((resolvePromise) => {
    const started = performance.now()
    const child = execFile(
      cmd,
      args,
      {
        cwd,
        timeout: timeoutMs,
        maxBuffer: MAX_OUTPUT_BYTES * 2,
        killSignal: 'SIGKILL',
      },
      (err, stdout, stderr) => {
        const ms = Math.max(1, Math.round(performance.now() - started))
        const timedOut = Boolean(err && (err.killed || err.signal === 'SIGKILL' || err.code === 'ETIMEDOUT'))
        const exitCode = typeof err?.code === 'number' ? err.code : err ? 1 : 0
        resolvePromise({
          ok: !err,
          timedOut,
          exitCode,
          ms,
          stdout: truncateOutput(String(stdout ?? '')),
          stderr: truncateOutput(String(stderr ?? '')),
        })
      },
    )
    if (child.stdin) {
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

export async function executeCppRequest(req) {
  const language = resolveSafeStandard(req?.language)
  const isC = language.startsWith('c') && !language.startsWith('c++')
  const compilerBin = await resolveAvailableCompiler(req?.compiler, language)
  const { safe: safeFlags, rejected } = parseSafeFlags(req?.flags)
  const timeLimitMs = Math.max(
    MIN_TIME_LIMIT_MS,
    Math.min(MAX_TIME_LIMIT_MS, Number(req?.timeLimitMs) || 1000),
  )

  const cases = Array.isArray(req?.cases) ? req.cases : []
  const targetCases = req?.singleCaseId ? cases.filter((c) => c.id === req.singleCaseId) : cases

  if (rejected.length > 0) {
    return {
      mode: 'api-server',
      verified: true,
      compileOk: false,
      compileCommand: `${compilerBin} -std=${language}`,
      diagnostics: [{ line: 1, level: 'error', text: `包含未授权编译参数：${rejected.join(', ')}` }],
      stdout: '',
      stderr: `安全校验拦截：以下编译参数不在白名单中：${rejected.join(', ')}`,
      passed: 0,
      total: targetCases.length,
      ms: 0,
      mem: '—',
      caseResults: targetCases.map((c) => ({
        caseId: String(c.id),
        status: 'fail',
        actual: '参数被拦截',
        ms: 0,
        mem: '—',
      })),
      notice: '编译参数未通过本地安全白名单校验。',
    }
  }

  const workDir = await mkdtemp(join(tmpdir(), 'fancode-run-'))
  try {
    const sourceFiles = []
    const incomingFiles = Array.isArray(req?.files) && req.files.length > 0 ? req.files : null

    if (incomingFiles) {
      for (const item of incomingFiles) {
        const rel = sanitizeRelativePath(item?.path)
        if (!rel) {
          return {
            mode: 'api-server',
            verified: true,
            compileOk: false,
            compileCommand: `${compilerBin} -std=${language}`,
            diagnostics: [{ line: 1, level: 'error', text: `非法文件路径：${String(item?.path ?? '')}` }],
            stdout: '',
            stderr: `安全校验拦截：拒绝写入越界或非法路径「${String(item?.path ?? '')}」`,
            passed: 0,
            total: targetCases.length,
            ms: 0,
            mem: '—',
            caseResults: targetCases.map((c) => ({
              caseId: String(c.id),
              status: 'fail',
              actual: '路径非法',
              ms: 0,
              mem: '—',
            })),
            notice: '多文件联编检测到非法路径，已中止执行。',
          }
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
    const compileArgs = [`-std=${language}`, ...safeFlags, ...includeArgs, ...sourceFiles, '-o', outBin]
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

    // No test cases -> single free-run against req.stdin (e.g. Playground)
    if (targetCases.length === 0) {
      const execRes = await runProcessWithInput(outBin, [], {
        cwd: workDir,
        stdin: String(req?.stdin ?? ''),
        timeoutMs: timeLimitMs,
      })
      const stderrOut = execRes.timedOut
        ? `运行超时（超过 ${timeLimitMs} ms 已终止进程）${execRes.stderr ? `\n${execRes.stderr}` : ''}`
        : execRes.stderr
      return {
        mode: 'api-server',
        verified: true,
        compileOk: true,
        compileCommand,
        diagnostics,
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
            ? `编译并运行完成（耗时 ${execRes.ms} ms）`
            : `程序异常退出（退出码 ${execRes.exitCode}）`,
      }
    }

    // Execute all target cases
    const caseResults = []
    let passed = 0
    let maxMs = 0
    let lastStdout = ''
    let lastStderr = compileRes.stderr

    for (const tc of targetCases) {
      const execRes = await runProcessWithInput(outBin, [], {
        cwd: workDir,
        stdin: String(tc.input ?? ''),
        timeoutMs: timeLimitMs,
      })
      maxMs = Math.max(maxMs, execRes.ms)
      lastStdout = execRes.stdout

      if (execRes.timedOut) {
        const msg = `TLE (> ${timeLimitMs} ms)`
        lastStderr = lastStderr ? `${lastStderr}\n[${tc.label ?? tc.id}] ${msg}` : msg
        caseResults.push({
          caseId: String(tc.id),
          status: 'fail',
          actual: msg,
          ms: execRes.ms,
          mem: '—',
        })
        continue
      }

      if (!execRes.ok) {
        const msg = execRes.stderr.trim() || `RE (exit ${execRes.exitCode})`
        lastStderr = lastStderr ? `${lastStderr}\n[${tc.label ?? tc.id}] ${msg}` : msg
        caseResults.push({
          caseId: String(tc.id),
          status: 'fail',
          actual: msg,
          ms: execRes.ms,
          mem: '—',
        })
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

    return {
      mode: 'api-server',
      verified: true,
      compileOk: true,
      compileCommand,
      diagnostics,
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
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {})
  }
}
