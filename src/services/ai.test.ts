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

  it('blocks local /api/ai/chat proxy in local-browser mode without calling fetch and returns Chinese guidance', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    try {
      await expect(
        runAiAssist(
          { task: 'diagnose', code: 'int main() {}', language: 'cpp' },
          { ...DEFAULT_CONFIG.ai, provider: 'openai-compatible', useLocalProxy: true, apiKey: '' },
          { backendMode: 'local-browser', localApiBaseUrl: 'http://127.0.0.1:3456' },
        ),
      ).rejects.toThrow(/本地静态预检.*右下角.*设置/)
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      fetchSpy.mockRestore()
    }
  })

  it('points offline fallback copy to bottom-right Settings', async () => {
    const walkthrough = await runAiAssist(
      { task: 'walkthrough', code: 'int main() {}', language: 'cpp' },
      { ...DEFAULT_CONFIG.ai, provider: 'offline-heuristic' },
    )
    expect(walkthrough.markdown).toContain('右下角')
    expect(walkthrough.markdown).not.toContain('左下角')

    const ask = await runAiAssist(
      { task: 'ask', question: '为什么超时？' },
      { ...DEFAULT_CONFIG.ai, provider: 'offline-heuristic' },
    )
    expect(ask.markdown).toContain('右下角')
    expect(ask.markdown).not.toContain('左下角')
  })

  it('formats HTTP 401/404/429/500 and external abort errors with plain Chinese recovery instructions', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    try {
      fetchSpy.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))
      await expect(
        runAiAssist(
          { task: 'ask', question: 'test' },
          { ...DEFAULT_CONFIG.ai, provider: 'openai-compatible', apiKey: 'sk-bad' },
          { backendMode: 'local-browser' },
        ),
      ).rejects.toThrow(/鉴权失败（HTTP 401）.*右下角.*API Key/)

      fetchSpy.mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
      await expect(
        runAiAssist(
          { task: 'ask', question: 'test' },
          { ...DEFAULT_CONFIG.ai, provider: 'openai-compatible', apiKey: 'sk-test' },
          { backendMode: 'local-browser' },
        ),
      ).rejects.toThrow(/HTTP 404.*Base URL.*Model/)

      fetchSpy.mockResolvedValueOnce(new Response('Too Many Requests', { status: 429 }))
      await expect(
        runAiAssist(
          { task: 'ask', question: 'test' },
          { ...DEFAULT_CONFIG.ai, provider: 'openai-compatible', apiKey: 'sk-test' },
          { backendMode: 'local-browser' },
        ),
      ).rejects.toThrow(/HTTP 429.*右下角/)

      const controller = new AbortController()
      fetchSpy.mockImplementationOnce(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const err = new Error('aborted')
              err.name = 'AbortError'
              reject(err)
            })
          }),
      )
      const pending = runAiAssist(
        { task: 'ask', question: 'slow' },
        { ...DEFAULT_CONFIG.ai, provider: 'openai-compatible', apiKey: 'sk-test' },
        { signal: controller.signal, backendMode: 'local-browser' },
      )
      controller.abort()
      await expect(pending).rejects.toThrow(/已取消本次 AI 请求/)
    } finally {
      fetchSpy.mockRestore()
    }
  })
})
