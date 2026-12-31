import { afterEach, describe, expect, it, vi } from 'vitest'
import { initialProblems } from '../lib/data'
import { parseRawProblemText, runAiAssist } from './ai'

const offlineConfig = {
  provider: 'offline-heuristic' as const,
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiKey: '',
}

describe('ai service & problem parser', () => {
  const sample = initialProblems[0]

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('parseRawProblemText 提取标题、难度、标签与示例输入输出', () => {
    const raw = [
      '# 56. 合并区间',
      '中等 · LeetCode',
      '以数组 intervals 表示若干个区间的集合，请合并所有重叠的区间。',
      '输入：intervals = [[1,3],[2,6]]',
      '输出：[[1,6]]',
    ].join('\n')
    const draft = parseRawProblemText(raw)
    expect(draft.title).toBe('合并区间')
    expect(draft.difficulty).toBe('中等')
    expect(draft.source).toBe('LeetCode')
    expect(draft.sampleInput).toBe('intervals = [[1,3],[2,6]]')
    expect(draft.sampleOutput).toBe('[[1,6]]')
  })

  it('离线模式覆盖 walkthrough / diagnose / complexity / parse-problem 四类任务', async () => {
    const walkthrough = await runAiAssist(
      { task: 'walkthrough', problem: sample, code: sample.files[0].content, selectedLine: 5 },
      offlineConfig,
    )
    expect(walkthrough.mode).toBe('offline-heuristic')
    expect(walkthrough.markdown).toContain('设置 → 后端执行与 AI 接口')

    const diagnose = await runAiAssist(
      { task: 'diagnose', problem: sample, code: 'int main() { return 0;', lastStderr: 'error: expected }' },
      offlineConfig,
    )
    expect(diagnose.markdown).toContain('大括号')
    expect(diagnose.markdown).toContain('error: expected }')

    const complexity = await runAiAssist(
      { task: 'complexity', problem: sample, code: sample.files[0].content },
      offlineConfig,
    )
    expect(complexity.markdown).toContain(sample.aiSummary.complexity)

    const parsed = await runAiAssist(
      { task: 'parse-problem', problem: sample, code: '', rawProblemText: '# 二分查找\n输入：nums=[1,2]\n输出：1' },
      offlineConfig,
    )
    expect(parsed.title).toContain('题面拆解')
    expect(parsed.markdown).toContain('二分查找')
  })

  it('配置 openai-compatible 与 API Key 时调用 chat/completions', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: '### 实时走查结果' } }] }), { status: 200 }),
    )
    const res = await runAiAssist(
      { task: 'walkthrough', problem: sample, code: sample.files[0].content },
      { provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1/', model: 'test-model', apiKey: 'sk-test' },
    )
    expect(res.mode).toBe('openai-compatible')
    expect(res.markdown).toBe('### 实时走查结果')
  })

  it('F4：开启本地服务端 AI 代理后请求 {localApiBaseUrl}/api/ai/chat 且无需前端暴露 API Key', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: '### 本地代理分析' } }] }), { status: 200 }),
    )
    const res = await runAiAssist(
      { task: 'complexity', problem: sample, code: sample.files[0].content },
      {
        provider: 'openai-compatible',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: '',
        useLocalProxy: true,
      },
      { localApiBaseUrl: 'http://127.0.0.1:3456/' },
    )
    expect(res.mode).toBe('openai-compatible')
    expect(res.markdown).toBe('### 本地代理分析')
    expect(spy).toHaveBeenCalledTimes(1)
    const [calledUrl, calledInit] = spy.mock.calls[0]
    expect(calledUrl).toBe('http://127.0.0.1:3456/api/ai/chat')
    const headers = (calledInit?.headers ?? {}) as Record<string, string>
    expect(headers.Authorization).toBeUndefined()
  })

  it('开启本地服务端 AI 代理并提供 localApiToken 时附带 Bearer 令牌头', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: '### 鉴权代理分析' } }] }), { status: 200 }),
    )
    const res = await runAiAssist(
      { task: 'walkthrough', problem: sample, code: sample.files[0].content },
      {
        provider: 'openai-compatible',
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        apiKey: '',
        useLocalProxy: true,
      },
      { localApiBaseUrl: 'http://127.0.0.1:3456/', localApiToken: 'local-session-token' },
    )
    expect(res.mode).toBe('openai-compatible')
    expect(res.markdown).toBe('### 鉴权代理分析')
    const [, calledInit] = spy.mock.calls[0]
    const headers = (calledInit?.headers ?? {}) as Record<string, string>
    expect(headers.Authorization).toBe('Bearer local-session-token')
  })
})
