import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it } from 'vitest'
import { StoreProvider, useStore } from './store'

type Api = ReturnType<typeof useStore>

function mount() {
  let api!: Api
  function Probe() {
    api = useStore()
    return null
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  act(() => root.render(<StoreProvider><Probe /></StoreProvider>))
  return { api: () => api, unmount: () => act(() => root.unmount()) }
}

describe('本地预检不产生假结果', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('纯前端运行时只记录 skipped，不改题目完成状态', async () => {
    const { api, unmount } = mount()
    act(() => api().selectProblem('1143'))
    await act(async () => {
      await api().runProblemWithBackend({ mode: 'local-browser', apiBaseUrl: '' })
    })

    const problem = api().problems.find((p) => p.id === '1143')!
    expect(problem.status).toBe('待做')
    expect(problem.completedAt).toBeUndefined()
    expect(problem.attempts).toBe(1)
    expect(problem.runHistory[0].status).toBe('skipped')
    expect(problem.runHistory[0].passed).toBe(0)
    expect(problem.cases.every((c) => c.status === 'skipped')).toBe(true)
    expect(problem.cases.every((c) => c.actual === '—')).toBe(true)
    expect(api().lastRun?.logs[api().lastRun!.logs.length - 1].text).toContain('未执行用例')

    unmount()
  })

  it('执行服务不可用时把错误送到运行面板，不写运行记录', async () => {
    const { api, unmount } = mount()
    act(() => api().selectProblem('1143'))
    await act(async () => {
      await api().runProblemWithBackend({ mode: 'api-server', apiBaseUrl: 'http://127.0.0.1:1' })
    })

    const problem = api().problems.find((p) => p.id === '1143')!
    expect(problem.runHistory).toHaveLength(0)
    expect(problem.attempts).toBe(0)
    expect(api().lastRun?.mode).toBe('api-server')
    expect(api().lastRun?.stderr).toBeTruthy()
    expect(api().lastRun?.logs.some((l) => l.tone === 'err')).toBe(true)

    unmount()
  })
})
