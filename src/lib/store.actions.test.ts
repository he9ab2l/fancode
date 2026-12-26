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
})
