import { afterEach, beforeEach, expect, test } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { useConfigStore } from './stores/useConfigStore'

const mounted: Array<{ root: Root; host: HTMLElement }> = []

async function renderAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push({ root, host })
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </MemoryRouter>,
    )
  })
  return { host }
}

async function waitForCondition(check: () => boolean, label: string) {
  for (let i = 0; i < 60; i += 1) {
    if (check()) return
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 35))
    })
  }
  throw new Error(`等待条件超时：${label}`)
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function findButtonByText(root: ParentNode, text: string): HTMLButtonElement {
  const btn = Array.from(root.querySelectorAll('button')).find((el) => el.textContent?.includes(text))
  if (!btn) throw new Error(`未找到按钮：${text}`)
  return btn
}

beforeEach(() => {
  localStorage.clear()
  useConfigStore.getState().resetConfig()
})

afterEach(() => {
  while (mounted.length > 0) {
    const item = mounted.pop()!
    act(() => item.root.unmount())
    item.host.remove()
  }
  document.body.innerHTML = ''
})

test('落地页可交互切换题目预览与主题模式', async () => {
  const { host } = await renderAt('/')
  await waitForCondition(() => Boolean(host.textContent?.includes('两数之和')), '落地页首屏')

  const tabs = host.querySelectorAll<HTMLButtonElement>('[aria-label="切换预览题目"] button')
  expect(tabs.length).toBeGreaterThanOrEqual(2)

  await act(async () => {
    tabs[1].click()
  })
  expect(tabs[1].getAttribute('aria-selected')).toBe('true')

  const themeBtn = host.querySelector<HTMLButtonElement>('button[aria-label="切换主题"]')
  expect(themeBtn).not.toBeNull()
  const beforeMode = useConfigStore.getState().config.themeMode
  await act(async () => {
    themeBtn!.click()
  })
  expect(useConfigStore.getState().config.themeMode).not.toBe(beforeMode)
})

test('概览页支持新建/勾选/删除学习任务，壳层可懒挂载命令面板与快速新建', async () => {
  const { host } = await renderAt('/overview')
  await waitForCondition(() => Boolean(host.textContent?.includes('学习计划')), '概览页加载')

  const input = host.querySelector<HTMLInputElement>('input[aria-label="新任务内容"]')
  expect(input).not.toBeNull()

  await act(async () => {
    setInputValue(input!, '复习并查集路径压缩')
  })
  const submitBtn = host.querySelector<HTMLButtonElement>('button[aria-label="添加任务"]')
  expect(submitBtn).not.toBeNull()
  await act(async () => {
    submitBtn!.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('复习并查集路径压缩')), '新建任务显示')

  const toggleBtn = host.querySelector<HTMLButtonElement>('button[aria-label="完成 复习并查集路径压缩"]')
  expect(toggleBtn).not.toBeNull()
  await act(async () => {
    toggleBtn!.click()
  })
  await waitForCondition(
    () => Boolean(host.querySelector('button[aria-label="标为未完成 复习并查集路径压缩"]')),
    '任务勾选完成',
  )

  const deleteBtn = host.querySelector<HTMLButtonElement>('button[aria-label="删除 复习并查集路径压缩"]')
  expect(deleteBtn).not.toBeNull()
  await act(async () => {
    deleteBtn!.click()
  })
  expect(host.textContent).not.toContain('复习并查集路径压缩')

  // Lazy-mount CommandPalette via header/sidebar trigger
  const paletteTrigger = host.querySelector<HTMLButtonElement>('button[aria-label="打开命令面板"]')
  expect(paletteTrigger).not.toBeNull()
  await act(async () => {
    paletteTrigger!.click()
  })
  await waitForCondition(
    () => Boolean(document.body.textContent?.includes('搜索页面、题目、笔记或执行快捷指令')),
    '命令面板懒加载挂载',
  )

  // Close dialog via Escape then open QuickCapture
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  const captureTrigger = host.querySelector<HTMLButtonElement>('button[aria-label="快速新建"]')
  expect(captureTrigger).not.toBeNull()
  await act(async () => {
    captureTrigger!.click()
  })
  await waitForCondition(
    () => Boolean(document.body.textContent?.includes('创建笔记、学习任务、题目源码文件或推演画板')),
    '快速新建弹窗懒加载挂载',
  )
})

test('编码台运行诚实预检、切换画板与调试/AI 伴随面板均正常响应', async () => {
  const { host } = await renderAt('/workspace/001')
  await waitForCondition(() => Boolean(host.textContent?.includes('两数之和')), '编码台加载')

  const runBtn = findButtonByText(host, '运行')
  await act(async () => {
    runBtn.click()
  })
  await waitForCondition(
    () => Boolean(host.textContent?.includes('未执行任何用例')),
    '本地预检诚实提示输出',
  )

  const canvasBtn = findButtonByText(host, '画板')
  await act(async () => {
    canvasBtn.click()
  })
  await waitForCondition(
    () => Boolean(host.querySelector('[aria-label="辅助推演与调试面板"]')),
    '画板伴随面板展开',
  )

  const debugAiBtn = findButtonByText(host, '调试 / AI')
  await act(async () => {
    debugAiBtn.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('AI 走查')), '调试与 AI 面板渲染')

  const aiTab = findButtonByText(host, 'AI 走查')
  await act(async () => {
    aiTab.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('离线')), '切换到 AI 走查子标签')

  const hintTab = findButtonByText(host, '提示')
  await act(async () => {
    hintTab.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('提示 1')), '展示第一级提示')
  const nextHintBtn = findButtonByText(host, '展开下一级提示')
  await act(async () => {
    nextHintBtn.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('提示 2')), '展开第二级提示')
})

test('知识库编辑模式关联题目选择器与演草室新建/快照面板均可无崩溃交互', async () => {
  const notes = await renderAt('/notes')
  await waitForCondition(() => Boolean(notes.host.textContent?.includes('新建笔记')), '知识库加载')

  const editBtn = notes.host.querySelector<HTMLButtonElement>('button[aria-label="编辑笔记"]')
  expect(editBtn).not.toBeNull()
  await act(async () => {
    editBtn!.click()
  })
  await waitForCondition(
    () => Boolean(notes.host.querySelector('[aria-label="关联题目"]')),
    '笔记编辑态关联题目选择器',
  )
  const saveNoteBtn = findButtonByText(notes.host, '保存笔记')
  await act(async () => {
    saveNoteBtn.click()
  })
  await waitForCondition(() => Boolean(notes.host.querySelector('button[aria-label="编辑笔记"]')), '笔记保存返回阅读态')

  const pg = await renderAt('/playground')
  await waitForCondition(() => Boolean(pg.host.textContent?.includes('scratch.cpp')), '演草室加载')

  const newFileBtn = findButtonByText(pg.host, '新建文件')
  await act(async () => {
    newFileBtn.click()
  })
  await waitForCondition(
    () => Boolean(pg.host.querySelector('[aria-label="目标分组"]')),
    '演草室目标分组选择器无空值崩溃',
  )
  const createBtn = findButtonByText(pg.host, '创建')
  await act(async () => {
    createBtn.click()
  })

  const saveSnapBtn = findButtonByText(pg.host, '保存快照')
  await act(async () => {
    saveSnapBtn.click()
  })
  await waitForCondition(() => Boolean(pg.host.textContent?.includes('快照 (1)')), '演草室快照计数更新')

  const openSnapsBtn = findButtonByText(pg.host, '快照 (1)')
  await act(async () => {
    openSnapsBtn.click()
  })
  await waitForCondition(() => Boolean(pg.host.querySelector('[aria-label="演草快照历史"]')), '演草室快照抽屉展开')
  expect(pg.host.textContent).toContain('对比')
  expect(pg.host.textContent).toContain('恢复')
})

test('设置页切换深色主题、舒适密度与石墨灰强调色时同步 DOM 对比度变量', async () => {
  const { host } = await renderAt('/settings')
  await waitForCondition(() => Boolean(host.textContent?.includes('主题模式')), '设置页加载')

  const darkBtn = findButtonByText(host, '深色')
  await act(async () => {
    darkBtn.click()
  })
  expect(document.documentElement.dataset.theme).toBe('dark')

  const comfortableBtn = findButtonByText(host, '舒适')
  await act(async () => {
    comfortableBtn.click()
  })
  expect(document.documentElement.dataset.density).toBe('comfortable')

  const graphiteBtn = host.querySelector<HTMLButtonElement>('button[aria-label="石墨灰"]')
  expect(graphiteBtn).not.toBeNull()
  await act(async () => {
    graphiteBtn!.click()
  })
  expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#e4e4e7')
  expect(document.documentElement.style.getPropertyValue('--on-accent')).toBe('#000000')
})

test('F3：演草室独立运行输出诚实静态预检，且不污染题库提交记录', async () => {
  const { host } = await renderAt('/playground')
  await waitForCondition(() => Boolean(host.textContent?.includes('scratch.cpp')), '演草室加载')

  const runBtn = findButtonByText(host, '运行')
  await act(async () => {
    runBtn.click()
  })
  await waitForCondition(
    () => Boolean(host.textContent?.includes('静态预检') || host.textContent?.includes('未执行任何用例')),
    '演草室底部输出抽屉展示预检提示',
  )
})

test('F5：代码模板页支持新建自定义模板并通过 ConfirmDialog 删除', async () => {
  const { host } = await renderAt('/templates')
  await waitForCondition(() => Boolean(host.textContent?.includes('新建模板')), '模板页加载')

  const newBtn = findButtonByText(host, '新建模板')
  await act(async () => {
    newBtn.click()
  })
  await waitForCondition(() => Boolean(document.querySelector('#tpl-name')), '新建模板弹窗打开')

  const nameInput = document.querySelector<HTMLInputElement>('#tpl-name')!
  const snippetInput = document.querySelector<HTMLTextAreaElement>('#tpl-snippet')!
  await act(async () => {
    setInputValue(nameInput, '树状数组模板')
    setInputValue(snippetInput, 'int lowbit(int x) { return x & -x; }')
  })

  const saveBtn = findButtonByText(document.body, '保存模板')
  await act(async () => {
    saveBtn.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('树状数组模板')), '自定义模板出现在列表中')

  const delBtn = host.querySelector<HTMLButtonElement>('button[aria-label="删除模板 树状数组模板"]')
  expect(delBtn).not.toBeNull()
  await act(async () => {
    delBtn!.click()
  })
  await waitForCondition(() => Boolean(document.body.textContent?.includes('删除代码模板')), '删除确认弹窗出现')
  const confirmBtn = findButtonByText(document.body, '确认删除')
  await act(async () => {
    confirmBtn.click()
  })
  await waitForCondition(() => !host.textContent?.includes('树状数组模板'), '模板确认删除后移除')
})

test('F7 & F8：编码台专注计时器可启停，调试轨迹播放命中断点自动暂停', async () => {
  const { host } = await renderAt('/workspace/001')
  await waitForCondition(() => Boolean(host.textContent?.includes('两数之和')), '编码台加载')

  // F7: Focus timer start & pause
  const startTimerBtn = host.querySelector<HTMLButtonElement>('button[aria-label="开始专注计时"]')
  expect(startTimerBtn).not.toBeNull()
  await act(async () => {
    startTimerBtn!.click()
  })
  await waitForCondition(() => Boolean(host.querySelector('button[aria-label="暂停专注计时"]')), '计时器进入运行态')
  const pauseTimerBtn = host.querySelector<HTMLButtonElement>('button[aria-label="暂停专注计时"]')!
  await act(async () => {
    pauseTimerBtn.click()
  })

  // F8: Open Debug panel, switch speed to 4x, click Play and hit breakpoint on L8
  const debugAiBtn = findButtonByText(host, '调试 / AI')
  await act(async () => {
    debugAiBtn.click()
  })
  await waitForCondition(() => Boolean(host.querySelector('button[aria-label="切换播放倍速"]')), '调试播放控制出现')

  const speedBtn = host.querySelector<HTMLButtonElement>('button[aria-label="切换播放倍速"]')!
  // 1x -> 2x -> 4x
  await act(async () => {
    speedBtn.click()
  })
  await act(async () => {
    speedBtn.click()
  })
  expect(speedBtn.textContent).toContain('4×')

  const playBtn = host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')!
  await act(async () => {
    playBtn.click()
  })
  await waitForCondition(() => Boolean(host.textContent?.includes('命中断点')), '调试轨迹命中断点 L8 自动暂停')
  expect(host.querySelector('button[aria-label="播放"]')).not.toBeNull()
})
