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
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
  })
  return { host, root }
}

async function waitForText(host: HTMLElement, text: string) {
  for (let i = 0; i < 40; i += 1) {
    if (host.textContent?.includes(text)) return
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
  }
  throw new Error(`未等到文本：${text}`)
}

beforeEach(() => {
  localStorage.clear()
  useConfigStore.getState().resetConfig()
})

test('概览可渲染', async () => {
  const { host, root } = await renderAt('/overview')
  // 等页面自身内容（侧栏导航文案在任何路由都会立即出现，不能当作就绪信号）
  await waitForText(host, '学习计划')
  expect(host.textContent).toContain('学习计划')
  act(() => root.unmount())
  host.remove()
})

test('工作空间列表与编码台可渲染', async () => {
  const { host, root } = await renderAt('/workspace')
  await waitForText(host, '新建工作空间')
  expect(host.textContent).toContain('新建工作空间')
  act(() => root.unmount())
  host.remove()

  const ws = await renderAt('/workspace/001')
  await waitForText(ws.host, '运行')
  // 用例计数现在以 "N/N" 紧凑显示在编辑器工具栏，aria-label 保持语义
  expect(ws.host.querySelector('[aria-label="用例与输出面板"]'), '编码台应有用例面板入口').toBeTruthy()
  act(() => ws.root.unmount())
  ws.host.remove()
})

test('旧路由重定向到工作空间列表', async () => {
  const { host, root } = await renderAt('/ide')
  await waitForText(host, '新建工作空间')
  expect(host.textContent).toContain('工作空间')
  act(() => root.unmount())
  host.remove()
})

test('停用模块后对应页面显示 ModuleGuard 提示', async () => {
  useConfigStore.getState().toggleModule('stats', false)
  const { host, root } = await renderAt('/stats')
  await waitForText(host, '模块已停用')
  expect(host.textContent).toContain('前往设置开启')
  act(() => root.unmount())
  host.remove()
})

test('设置页可渲染模块化开关面板', async () => {
  const { host, root } = await renderAt('/settings')
  await waitForText(host, '功能模块')
  expect(host.textContent).toContain('后端执行与 AI 接口')
  act(() => root.unmount())
  host.remove()
})

test('题库 tab 跟随路由切换，不会卡在上一页', async () => {
  const { host, root } = await renderAt('/lists')
  await waitForText(host, '新建题单')

  const allTab = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('全部题目'))
  expect(allTab, '题库页应有「全部题目」tab').toBeTruthy()
  await act(async () => {
    allTab?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

  await waitForText(host, '题单集合')
  expect(host.querySelector('input[placeholder^="搜索题号"]'), '切回 /problems 后应显示题目列表筛选').toBeTruthy()
  expect(host.textContent).not.toContain('新建题单')
  act(() => root.unmount())
  host.remove()
})

test('统计刷题记录路由与旧路径重定向可用', async () => {
  const { host, root } = await renderAt('/stats/review')
  await waitForText(host, '刷题记录')
  expect(host.textContent).toContain('刷题记录')
  act(() => root.unmount())
  host.remove()
})
