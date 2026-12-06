import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { getDefaultState, loadInitialState, repairPersistedState, type PersistedState } from './store'

const def = getDefaultState()

const LIST_FIELDS = [
  'problems',
  'notes',
  'tasks',
  'collections',
  'playgroundFiles',
  'playgroundFolders',
  'playgroundVersions',
  'recentIds',
  'actionHistory',
] as const

const PROBLEM_LIST_FIELDS = ['files', 'cases', 'boards', 'breakpoints', 'solutions', 'tags', 'collections', 'dataStructures'] as const

function assertRenderable(state: PersistedState) {
  for (const field of LIST_FIELDS) expect(Array.isArray(state[field]), `${field} 应为数组`).toBe(true)
  expect(state.problems.length, '题目列表不应为空').toBeGreaterThan(0)
  expect(state.prefs, 'prefs 应为对象').toBeTruthy()

  const ids = state.problems.map((p) => p.id)
  expect(ids, 'activeProblemId 必须指向存在的题目').toContain(state.activeProblemId)

  for (const p of state.problems) {
    for (const field of PROBLEM_LIST_FIELDS) {
      expect(Array.isArray(p[field]), `problem.${field} 应为数组`).toBe(true)
    }
    // 工作台的最小可编辑单元：编辑区、用例栏、画板都不能为空
    expect(p.files.length, 'problem.files 不应为空').toBeGreaterThan(0)
    expect(p.cases.length, 'problem.cases 不应为空').toBeGreaterThan(0)
    expect(p.boards.length, 'problem.boards 不应为空').toBeGreaterThan(0)
    expect(p.boards.some((b) => b.id === p.activeBoardId), 'activeBoardId 必须指向存在的画板').toBe(true)
  }
}

const payload = fc.jsonValue()

describe('repairPersistedState', () => {
  it('任意载荷都能修成可渲染状态', () => {
    fc.assert(
      fc.property(payload, (raw) => {
        const partial = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<PersistedState>) : {}
        assertRenderable(repairPersistedState(partial, def))
      }),
    )
  })

  it('修复是幂等的', () => {
    fc.assert(
      fc.property(payload, (raw) => {
        const partial = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Partial<PersistedState>) : {}
        const once = repairPersistedState(partial, def)
        expect(repairPersistedState(once, def)).toEqual(once)
      }),
    )
  })

  it('保留题目数量与顺序，不静默丢弃数据', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 10 }), (ids) => {
        const problems = ids.map((id) => ({ id }))
        const state = repairPersistedState({ problems } as Partial<PersistedState>, def)
        expect(state.problems.map((p) => p.id)).toEqual(ids)
      }),
    )
  })

  it('重复或缺失的 id 会被重新分配，保证唯一', () => {
    const state = repairPersistedState(
      { problems: [{ id: '1004' }, { id: '1004' }, { title: '无 id' }] } as unknown as Partial<PersistedState>,
      def,
    )
    const ids = state.problems.map((p) => p.id)
    expect(new Set(ids).size).toBe(3)
    expect(ids[0]).toBe('1004')
  })

  // 旧实现只校验 problems 是数组，其余字段用 {...def, ...parsed} 直接覆盖：
  // tasks: null / 缺 cases 的题目会在渲染期抛 TypeError。
  it('残缺载荷（null 列表、缺 cases 的题目）不会留下裂纹', () => {
    const state = repairPersistedState(
      {
        problems: [{ id: '001', title: '两数之和' }],
        notes: null,
        tasks: null,
        actionHistory: null,
        activeProblemId: '999',
        prefs: null,
      } as unknown as Partial<PersistedState>,
      def,
    )

    assertRenderable(state)
    expect(state.activeProblemId).toBe('001')
    expect(state.problems[0].cases).toHaveLength(1)
    expect(state.problems[0].files[0].name).toBe('main.cpp')
    expect(state.activeFileId).toBe('main')
  })
})

describe('loadInitialState', () => {
  const KEY = 'fancode-state-v2'

  it('无存档时返回默认状态', () => {
    localStorage.clear()
    expect(loadInitialState()).toEqual(def)
  })

  it('损坏的 JSON 不会抛异常', () => {
    localStorage.setItem(KEY, '{ broken')
    expect(loadInitialState()).toEqual(def)
    localStorage.clear()
  })

  it('空题目列表回落到默认状态', () => {
    localStorage.setItem(KEY, JSON.stringify({ problems: [] }))
    expect(loadInitialState()).toEqual(def)
    localStorage.clear()
  })

  it('写入再读出的状态等价（往返不变）', () => {
    const saved: PersistedState = { ...def, dailySummary: '今天只做了 1 题' }
    localStorage.setItem(KEY, JSON.stringify(saved))
    expect(loadInitialState()).toEqual(saved)
    localStorage.clear()
  })
})
