import type { ActionHistoryItem, ProblemEntry, TestCase } from '../types/domain'

let sequence = 0

/**
 * 生成带单调序号的唯一 id。同毫秒内的多次调用不会重复。
 */
export function stampId(prefix: string, now = Date.now()): string {
  sequence = (sequence + 1) % 1_000_000
  return `${prefix}-${now}-${sequence}`
}

/**
 * 新题 id：在已有数字 id 的最大值上递增，保证永不复用。
 * 依赖数组长度会在「导入 → 删除 → 再导入」后复用同一个 id。
 */
export function nextProblemId(problems: Pick<ProblemEntry, 'id'>[]): string {
  const max = problems.reduce((acc, p) => {
    const n = Number(p.id)
    return Number.isFinite(n) && n > acc ? n : acc
  }, 1000)
  return String(max + 1)
}

/**
 * 新用例 id：按已有 case_NN 的最大序号递增，容忍调用方给出手工编辑或有空档的 id。
 */
export function nextTestCaseId(cases: Pick<TestCase, 'id'>[]): string {
  const max = cases.reduce((acc, c) => {
    const n = Number(c.id.replace(/^case_/, ''))
    return Number.isFinite(n) && n > acc ? n : acc
  }, 0)
  return `case_${String(max + 1).padStart(2, '0')}`
}

export function pushAction(
  list: ActionHistoryItem[],
  label: string,
  route: string,
  now: Date = new Date(),
): ActionHistoryItem[] {
  const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return [{ id: stampId('ah', now.getTime()), at, label, route }, ...list.slice(0, 14)]
}

export function asArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback
}

export function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback
}

export function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function asRecord<T extends object>(value: unknown, fallback: T): T {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as T) : fallback
}
