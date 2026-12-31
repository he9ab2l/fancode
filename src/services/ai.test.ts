import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG } from '../core/config'
import { parseRawProblemText, runAiAssist } from './ai'

describe('AI service', () => {
  it('parses raw pasted problem text into structured draft offline', () => {
    const draft = parseRawProblemText(
      '1. 两数之和\n难度：简单\nLeetCode 给定数组 nums 和 target\n输入：4 9\n输出：0 1',
    )
    expect(draft.title).toBe('两数之和')
    expect(draft.difficulty).toBe('简单')
    expect(draft.source).toBe('LeetCode')
    expect(draft.sampleInput).toBe('4 9')
    expect(draft.sampleOutput).toBe('0 1')
  })

  it('forwards Bearer token when calling local /api/ai/chat proxy', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: 'ok-from-proxy' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    try {
      const res = await runAiAssist(
        { task: 'diagnose', code: 'int main() {}', language: 'cpp' },
        { ...DEFAULT_CONFIG.ai, provider: 'openai-compatible', useLocalProxy: true },
        { localApiBaseUrl: 'http://127.0.0.1:3456', localApiToken: 'local-tok-123' },
      )
      expect(res.mode).toBe('openai-compatible')
      expect(res.markdown).toBe('ok-from-proxy')
      const [url, init] = fetchSpy.mock.calls[0]
      expect(url).toBe('http://127.0.0.1:3456/api/ai/chat')
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer local-tok-123')
    } finally {
      fetchSpy.mockRestore()
    }
  })
})
