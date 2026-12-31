import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { useConfigStore } from './stores/useConfigStore'
import { useIdeStore } from './stores/useIdeStore'

describe('Winc IDE Workbench', () => {
  let container: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(async () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useConfigStore.getState().resetConfig()
    await useIdeStore.getState().resetWorkspace()
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('渲染 Winc 双浮岛外壳、4 分段侧栏、单行标签栏与底部状态栏', async () => {
    await act(async () => {
      root.render(<App />)
    })

    expect(container.textContent).toContain('fancode')
    expect(container.textContent).toContain('文件')
    expect(container.textContent).toContain('题库')
    expect(container.textContent).toContain('笔记')
    expect(container.textContent).toContain('统计')
    expect(container.textContent).toContain('两数之和')
    expect(container.textContent).toContain('运行')
    expect(container.textContent).toContain('设置')
  })

  it('支持切换侧栏 4 个视图、打开文件/笔记/统计标签以及展开按需面板', async () => {
    await act(async () => {
      root.render(<App />)
    })

    const clickTab = (label: string) => {
      const btn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === label,
      )
      expect(btn).toBeTruthy()
      act(() => {
        btn!.click()
      })
    }

    clickTab('文件')
    expect(container.textContent).toContain('main.cpp')
    expect(container.textContent).toContain('lis.py')
    expect(container.textContent).toContain('binary_search.ts')

    clickTab('笔记')
    expect(container.textContent).toContain('滑动窗口与双指针套路')
    expect(container.textContent).toContain('算法草图白板')

    clickTab('统计')
    expect(container.textContent).toContain('打开完整学习仪表盘')

    // AI & Runner panels start collapsed and toggle cleanly
    expect(container.querySelector('[aria-label="AI 助手"]')).toBeNull()
    const aiBtn = container.querySelector('[aria-label="切换 AI 助手"]') as HTMLButtonElement
    act(() => {
      aiBtn.click()
    })
    expect(container.querySelector('[aria-label="AI 助手"]')).not.toBeNull()
  })

  it('支持新建多语言文件、新建题目、导出/导入 JSON 备份', async () => {
    const store = useIdeStore.getState()
    const f = store.createFile('demo.rs', 'rust-lab', 'fn main() {}')
    expect(f.language).toBe('rust')

    const p = store.createProblem({
      title: '合并区间',
      difficulty: '中等',
      language: 'python',
      sampleInput: '[[1,3],[2,6]]',
      sampleOutput: '[[1,6]]',
    })
    expect(p.language).toBe('python')
    expect(p.cases).toHaveLength(1)

    const backup = useIdeStore.getState().exportWorkspaceJson()
    await useIdeStore.getState().resetWorkspace()
    expect(useIdeStore.getState().files.some((x) => x.name === 'demo.rs')).toBe(false)

    const res = useIdeStore.getState().importWorkspaceJson(backup)
    expect(res.ok).toBe(true)
    expect(useIdeStore.getState().files.some((x) => x.name === 'demo.rs')).toBe(true)
  })
})
