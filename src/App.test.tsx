import { beforeEach, expect, test } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { useConfigStore } from './stores/useConfigStore'

async function renderAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>,
    )
  })
  return {
    host,
    cleanup: () => {
      act(() => root.unmount())
      host.remove()
    },
  }
}

async function waitForText(host: HTMLElement, text: string) {
  for (let i = 0; i < 40; i += 1) {
    if (host.textContent?.includes(text)) return
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40))
    })
  }
  throw new Error(`未等到文本：${text}`)
}

beforeEach(() => {
  localStorage.clear()
  useConfigStore.getState().resetConfig()
})

test('落地页可渲染并展示交互式题目预览', async () => {
  const view = await renderAt('/')
  await waitForText(view.host, '面向 C / C++ 的个人算法工作台')
  expect(view.host.textContent).toContain('两数之和')
  view.cleanup()
})

test('概览可渲染', async () => {
  const view = await renderAt('/overview')
  await waitForText(view.host, '学习计划')
  expect(view.host.textContent).toContain('概览')
  view.cleanup()
})

test('工作空间列表与编码台可渲染', async () => {
  const list = await renderAt('/workspace')
  await waitForText(list.host, '新建工作空间')
  expect(list.host.textContent).toContain('工作空间')
  list.cleanup()

  const ws = await renderAt('/workspace/001')
  await waitForText(ws.host, '运行')
  expect(ws.host.textContent).toContain('用例')
  ws.cleanup()
})

test('题库、题单与批量管理页可正常渲染，并支持路由驱动切换 Tab', async () => {
  const problems = await renderAt('/problems')
  await waitForText(problems.host, '新建题目')
  expect(problems.host.textContent).toContain('题面描述')
  problems.cleanup()

  const lists = await renderAt('/lists')
  await waitForText(lists.host, '新建题单')
  const manageTab = Array.from(lists.host.querySelectorAll('button[role="tab"]')).find((el) =>
    el.textContent?.includes('批量管理'),
  ) as HTMLButtonElement | undefined
  expect(manageTab).toBeTruthy()
  await act(async () => {
    manageTab?.click()
  })
  await waitForText(lists.host, '应用状态')
  lists.cleanup()

  const batch = await renderAt('/manage')
  await waitForText(batch.host, '应用状态')
  batch.cleanup()
})

test('知识库、代码模板与演草室可无崩溃渲染且遵循模块开关', async () => {
  const notes = await renderAt('/notes')
  await waitForText(notes.host, '新建笔记')
  expect(notes.host.textContent).toContain('代码模板')
  notes.cleanup()

  useConfigStore.getState().toggleModule('tool-templates', false)
  const notesNoTpl = await renderAt('/templates')
  await waitForText(notesNoTpl.host, '新建笔记')
  expect(notesNoTpl.host.textContent).not.toContain('快速输入输出')
  notesNoTpl.cleanup()

  const pg = await renderAt('/playground')
  await waitForText(pg.host, '保存快照')
  expect(pg.host.textContent).toContain('scratch.cpp')
  pg.cleanup()
})

test('统计页三个子视图与设置页均可渲染', async () => {
  const stats = await renderAt('/stats')
  await waitForText(stats.host, '难度分布')
  stats.cleanup()

  const history = await renderAt('/stats/history')
  await waitForText(history.host, '运行记录')
  history.cleanup()

  const settings = await renderAt('/settings')
  await waitForText(settings.host, '功能模块')
  expect(settings.host.textContent).toContain('后端执行与 AI 接口')
  settings.cleanup()
})

test('旧路由重定向与模块停用提示正常工作', async () => {
  const legacy = await renderAt('/ide')
  await waitForText(legacy.host, '新建工作空间')
  expect(legacy.host.textContent).toContain('工作空间')
  legacy.cleanup()

  useConfigStore.getState().toggleModule('stats', false)
  const guarded = await renderAt('/stats')
  await waitForText(guarded.host, '模块已停用')
  expect(guarded.host.textContent).toContain('前往设置开启')
  guarded.cleanup()
})
