import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { nextProblemId, nextTestCaseId, pushAction, stampId } from './state-ops'
import type { ActionHistoryItem, ProblemEntry, TestCase } from './data'

const problemIds = fc.array(fc.string(), { maxLength: 30 })

describe('nextProblemId', () => {
  it('返回的 id 不在已有集合中（任意 id 集合）', () => {
    fc.assert(
      fc.property(problemIds, (ids) => {
        const problems = ids.map((id) => ({ id })) as Pick<ProblemEntry, 'id'>[]
        return !ids.includes(nextProblemId(problems))
      }),
    )
  })

  // 旧实现是 String(1000 + problems.length + 1)：长度回到 3 时必然复用同一个 id。
  it('导入 → 删除 → 再导入 不复用 id', () => {
    const initial = ['001', '003', '094'].map((id) => ({ id })) as Pick<ProblemEntry, 'id'>[]
    const firstImport = nextProblemId(initial)
    const afterDelete = [...initial, { id: firstImport }].filter((p) => p.id !== '003')
    const secondImport = nextProblemId(afterDelete)

    expect(afterDelete).toHaveLength(initial.length)
    expect(secondImport).not.toBe(firstImport)
  })
})

describe('nextTestCaseId', () => {
  // 旧实现是 case_${cases.length + 1}：id 有空档时必然撞车。
  it('对有空档的既有 id 也不重复', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 99 }), { maxLength: 20 }), (nums) => {
        const cases = nums.map((n) => ({ id: `case_${String(n).padStart(2, '0')}` })) as Pick<TestCase, 'id'>[]
        return !cases.some((c) => c.id === nextTestCaseId(cases))
      }),
    )
  })

  it('空用例集从 case_01 开始', () => {
    expect(nextTestCaseId([])).toBe('case_01')
  })
})

describe('stampId', () => {
  it('同一毫秒内连续调用不重复', () => {
    const ids = new Set(Array.from({ length: 5000 }, () => stampId('img', 1_700_000_000_000)))
    expect(ids.size).toBe(5000)
  })

  it('id 以给定前缀与时间戳开头', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 8 }), (prefix) => stampId(prefix, 42).startsWith(`${prefix}-42-`)),
    )
  })
})

describe('pushAction', () => {
  const now = new Date(2026, 11, 5, 9, 30, 15, 250)

  it('历史长度上限 15 条，最新在最前', () => {
    let list: ActionHistoryItem[] = []
    for (let i = 0; i < 40; i += 1) list = pushAction(list, `第 ${i} 条`, '/workspace', now)
    expect(list).toHaveLength(15)
    expect(list[0].label).toBe('第 39 条')
  })

  // 旧实现 id 为 ah-${Date.now()}：同一毫秒内推入的全部撞车，React 列表 key 重复。
  it('同一毫秒内连续推入的 id 唯一', () => {
    let list: ActionHistoryItem[] = []
    for (let i = 0; i < 50; i += 1) list = pushAction(list, `操作 ${i}`, '/workspace', now)
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length)
  })

  it('时间格式为 HH:MM', () => {
    const [item] = pushAction([], 'x', '/', now)
    expect(item.at).toBe('09:30')
  })
})
