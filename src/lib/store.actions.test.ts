import { describe, expect, it } from 'vitest'
import { useConfigStore } from '../stores/useConfigStore'
import { createWorkspaceStore } from './store/createWorkspaceStore'

describe('WorkspaceStore CRUD 与状态不变量', () => {
  it('新增、批量改状态、删除题目时保持 activeFileId / recentIds / 至少保留一题不变量', () => {
    const store = createWorkspaceStore()
    const created = store.getState().addProblem({
      title: '最小路径和',
      difficulty: '中等',
      tags: ['动态规划'],
      statement: '求左上角到右下角最小路径和。',
      sampleInput: '[[1,3],[1,5]]',
      sampleOutput: '7',
    })
    expect(store.getState().activeProblemId).toBe(created.id)
    expect(store.getState().recentIds[0]).toBe(created.id)

    store.getState().batchUpdateProblemStatus([created.id], '已完成')
    const updated = store.getState().problems.find((p) => p.id === created.id)!
    expect(updated.status).toBe('已完成')
    expect(updated.completedAt).toBeTruthy()

    // 删除当前题目后应切换 activeProblemId、重置 activeFileId 并清理 recentIds
    store.getState().deleteProblem(created.id)
    expect(store.getState().problems.some((p) => p.id === created.id)).toBe(false)
    expect(store.getState().recentIds).not.toContain(created.id)
    const nextActive = store.getState().problems.find((p) => p.id === store.getState().activeProblemId)!
    expect(nextActive.files.some((f) => f.id === store.getState().activeFileId)).toBe(true)

    // 批量删光时必须保留至少一道题
    const allIds = store.getState().problems.map((p) => p.id)
    store.getState().batchDeleteProblems(allIds)
    expect(store.getState().problems.length).toBe(1)
  })

  it('文件 CRUD 与版本快照保存/恢复正常工作，最后一个文件不可删除', () => {
    const store = createWorkspaceStore()
    const pid = store.getState().activeProblemId
    store.getState().createFile(pid, 'helper.hpp', 'src')
    const added = store.getState().problems.find((p) => p.id === pid)!.files.find((f) => f.name === 'helper.hpp')!
    expect(added.lang).toBe('h')

    store.getState().updateFileContent(pid, added.id, '// v1')
    store.getState().saveVersionSnapshot(pid, added.id, '第一版')
    store.getState().updateFileContent(pid, added.id, '// v2')

    const ver = store.getState().problems.find((p) => p.id === pid)!.versions[0]
    store.getState().restoreVersion(pid, ver.id)
    expect(store.getState().problems.find((p) => p.id === pid)!.files.find((f) => f.id === added.id)!.content).toBe('// v1')

    // 尝试删除所有文件，确保至少留一个
    const files = store.getState().problems.find((p) => p.id === pid)!.files
    files.forEach((f) => store.getState().deleteFile(pid, f.id))
    expect(store.getState().problems.find((p) => p.id === pid)!.files.length).toBe(1)
  })

  it('画板快照恢复会单调递增 revision，避免误触发重建或二次恢复失效', () => {
    const store = createWorkspaceStore()
    const pid = store.getState().activeProblemId
    const boardId = store.getState().problems.find((p) => p.id === pid)!.activeBoardId

    store.getState().updateBoardContent(pid, boardId, { sceneData: '{"elements":[{"id":"1"}]}' })
    store.getState().saveBoardSnapshot(pid, boardId)
    store.getState().updateBoardContent(pid, boardId, { sceneData: '{"elements":[{"id":"2"}]}' })
    store.getState().saveBoardSnapshot(pid, boardId)

    store.getState().restoreBoardSnapshot(pid, boardId, 1)
    const afterFirst = store.getState().problems.find((p) => p.id === pid)!.boards.find((b) => b.id === boardId)!
    expect(afterFirst.sceneData).toBe('{"elements":[{"id":"1"}]}')
    expect(afterFirst.revision).toBe(1)

    store.getState().restoreBoardSnapshot(pid, boardId, 0)
    const afterSecond = store.getState().problems.find((p) => p.id === pid)!.boards.find((b) => b.id === boardId)!
    expect(afterSecond.sceneData).toBe('{"elements":[{"id":"2"}]}')
    expect(afterSecond.revision).toBe(2)
  })

  it('演草室快照支持保存、恢复与删除，且 resetDemo 不覆盖 ConfigStore 主题', () => {
    useConfigStore.getState().updateConfig({ themeMode: 'dark' })
    const store = createWorkspaceStore()
    const fid = store.getState().playgroundFiles[0].id

    store.getState().updatePlaygroundFile(fid, '// snapshot-code')
    store.getState().savePlaygroundVersion(fid)
    const snapId = store.getState().playgroundVersions[0].id
    store.getState().updatePlaygroundFile(fid, '// modified')
    store.getState().restorePlaygroundVersion(snapId)
    expect(store.getState().playgroundFiles[0].content).toBe('// snapshot-code')

    store.getState().deletePlaygroundVersion(snapId)
    expect(store.getState().playgroundVersions).toHaveLength(0)

    store.getState().resetDemo()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('F5：代码模板支持新建、编辑、删除与恢复内置默认模板', () => {
    const store = createWorkspaceStore()
    const initialCount = store.getState().templates.length
    expect(initialCount).toBeGreaterThanOrEqual(4)

    store.getState().addTemplate({
      name: '线段树模板',
      description: '区间求和 O(log n)',
      snippet: 'struct SegTree {};',
    })
    const created = store.getState().templates.find((t) => t.name === '线段树模板')!
    expect(created).toBeTruthy()
    expect(store.getState().templates.length).toBe(initialCount + 1)

    store.getState().updateTemplate(created.id, { name: '动态开点线段树' })
    expect(store.getState().templates.find((t) => t.id === created.id)?.name).toBe('动态开点线段树')

    store.getState().deleteTemplate(created.id)
    expect(store.getState().templates.some((t) => t.id === created.id)).toBe(false)

    // 删掉内置模板后可通过 resetDefaultTemplates 恢复
    store.getState().deleteTemplate(store.getState().templates[0].id)
    expect(store.getState().templates.length).toBe(initialCount - 1)
    store.getState().resetDefaultTemplates()
    expect(store.getState().templates.length).toBe(initialCount)
  })

  it('F6：支持文件跨目录移动、用例编辑、解法编辑删除、题单改名/删单与题目归属切换', () => {
    const store = createWorkspaceStore()
    const pid = store.getState().activeProblemId

    // 1. 跨目录移动文件
    const targetFile = store.getState().problems.find((p) => p.id === pid)!.files[0]
    store.getState().moveFile(pid, targetFile.id, 'custom_dir')
    const movedProblem = store.getState().problems.find((p) => p.id === pid)!
    expect(movedProblem.files.find((f) => f.id === targetFile.id)?.folder).toBe('custom_dir')
    expect(movedProblem.folders).toContain('custom_dir')

    // 2. 用例就地编辑
    const caseId = movedProblem.cases[0].id
    store.getState().updateTestCase(pid, caseId, { label: '边界大数据', input: '100000', expect: '42' })
    const editedCase = store.getState().problems.find((p) => p.id === pid)!.cases.find((c) => c.id === caseId)!
    expect(editedCase.label).toBe('边界大数据')
    expect(editedCase.input).toBe('100000')
    expect(editedCase.expect).toBe('42')

    // 3. 解法编辑与删除
    store.getState().addSolution(pid, '双指针解法', 'O(n log n)', 'O(1)', 'int solve() { return 0; }')
    const sol = store.getState().problems.find((p) => p.id === pid)!.solutions[0]
    store.getState().updateSolution(pid, sol.id, { title: '排序+双指针', time: 'O(n log n)' })
    expect(store.getState().problems.find((p) => p.id === pid)!.solutions.find((s) => s.id === sol.id)?.title).toBe(
      '排序+双指针',
    )
    store.getState().deleteSolution(pid, sol.id)
    expect(store.getState().problems.find((p) => p.id === pid)!.solutions.some((s) => s.id === sol.id)).toBe(false)

    // 4. 题单改名、增删题目、删除题单
    store.getState().addCollection('冲刺周赛')
    expect(store.getState().collections).toContain('冲刺周赛')
    store.getState().toggleProblemInCollection(pid, '冲刺周赛')
    expect(store.getState().problems.find((p) => p.id === pid)!.collections).toContain('冲刺周赛')

    store.getState().renameCollection('冲刺周赛', '蓝桥杯冲刺')
    expect(store.getState().collections).toContain('蓝桥杯冲刺')
    expect(store.getState().collections).not.toContain('冲刺周赛')
    expect(store.getState().problems.find((p) => p.id === pid)!.collections).toContain('蓝桥杯冲刺')

    store.getState().toggleProblemInCollection(pid, '蓝桥杯冲刺')
    expect(store.getState().problems.find((p) => p.id === pid)!.collections).not.toContain('蓝桥杯冲刺')

    store.getState().deleteCollection('蓝桥杯冲刺')
    expect(store.getState().collections).not.toContain('蓝桥杯冲刺')
  })

  it('F7：logStudySession 记录真实专注时长并按日期归档', () => {
    const store = createWorkspaceStore()
    const beforeLen = store.getState().studySessions.length
    store.getState().logStudySession('001', 25)
    const sessions = store.getState().studySessions
    expect(sessions.length).toBe(beforeLen + 1)
    expect(sessions[0].minutes).toBe(25)
    expect(sessions[0].problemId).toBe('001')
    expect(sessions[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('F2：api-server 模式下 runProblemWithBackend 透传完整多文件源码树与入口文件', async () => {
    const store = createWorkspaceStore()
    let capturedBody: Record<string, unknown> | null = null

    const origFetch = globalThis.fetch
    globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      return new Response(
        JSON.stringify({
          mode: 'api-server',
          verified: true,
          compileOk: true,
          compileCommand: 'g++ -std=c++20 src/main.cpp',
          diagnostics: [],
          stdout: '0 1',
          stderr: '',
          passed: 1,
          total: 1,
          ms: 5,
          mem: '2.0 MB',
          caseResults: [{ caseId: 'case_01', status: 'pass', actual: '0 1', ms: 5, mem: '2.0 MB' }],
          notice: '',
        }),
        { status: 200 },
      )
    }) as typeof fetch

    try {
      await store
        .getState()
        .runProblemWithBackend({ mode: 'api-server', apiBaseUrl: 'http://127.0.0.1:3456' }, 'case_01')
    } finally {
      globalThis.fetch = origFetch
    }

    expect(capturedBody).not.toBeNull()
    expect(capturedBody!.entryFile).toBe('src/main.cpp')
    expect(Array.isArray(capturedBody!.files)).toBe(true)
    const files = capturedBody!.files as Array<{ path: string; content: string }>
    expect(files.some((f) => f.path === 'src/main.cpp')).toBe(true)
    expect(files.some((f) => f.path === 'src/solution.h')).toBe(true)
  })
})
