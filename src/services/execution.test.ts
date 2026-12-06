import { describe, expect, it } from 'vitest'
import { initialProblems } from '../lib/data'
import { executeCode } from './execution'

describe('execution service (local-preview)', () => {
  const sample = initialProblems[0]

  it('空源码与语法标记会真实判为编译失败', async () => {
    const emptyRes = await executeCode(
      {
        problemId: sample.id,
        code: '   ',
        language: 'C++20',
        compiler: 'Clang 19',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        cases: sample.cases,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(emptyRes.compileOk).toBe(false)
    expect(emptyRes.mode).toBe('local-preview')
    expect(emptyRes.passed).toBe(0)

    const unclosedRes = await executeCode(
      {
        problemId: sample.id,
        code: 'int main() { return 0;',
        language: 'C++20',
        compiler: 'Clang 19',
        flags: '-O2',
        timeLimitMs: 1000,
        memLimitMb: 256,
        cases: sample.cases,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(unclosedRes.compileOk).toBe(false)
    expect(unclosedRes.stderr).toContain('大括号')
  })

  it('语法预检通过时只对指定 singleCaseId 或全量用例返回预览结果', async () => {
    const res = await executeCode(
      {
        problemId: sample.id,
        code: sample.files[0].content,
        language: sample.standard,
        compiler: sample.compiler,
        flags: sample.flags,
        timeLimitMs: sample.timeLimitMs,
        memLimitMb: sample.memLimitMb,
        cases: sample.cases,
        singleCaseId: sample.cases[0].id,
      },
      { mode: 'local-browser', apiBaseUrl: '' },
    )
    expect(res.compileOk).toBe(true)
    expect(res.total).toBe(1)
    expect(res.passed).toBe(1)
    expect(res.notice).toContain('本地预览模式')
  })
})
