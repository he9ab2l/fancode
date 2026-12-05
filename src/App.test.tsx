import { test, expect } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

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

test('概览可渲染', async () => {
  const { host, root } = await renderAt('/overview')
  await waitForText(host, '概览')
  expect(host.textContent).toContain('概览')
  expect(host.textContent).toContain('学习计划')
  act(() => root.unmount())
  host.remove()
})

test('工作空间列表可渲染', async () => {
  const { host, root } = await renderAt('/workspace')
  await waitForText(host, '新建工作空间')
  expect(host.textContent).toContain('新建工作空间')
  act(() => root.unmount())
  host.remove()
})

test('旧路由重定向到工作空间列表', async () => {
  const { host, root } = await renderAt('/ide')
  await waitForText(host, '新建工作空间')
  expect(host.textContent).toContain('工作空间')
  act(() => root.unmount())
  host.remove()
})
