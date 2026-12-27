import { initialNotes, initialProblems, initialTasks } from '../data'
import { asArray, asBool, asRecord, asString, nextProblemId } from '../state-ops'
import { codeTemplates } from '../templates'
import { getThemeMode } from '../theme'
import type { CodeTemplate, ProblemAiSummary, ProblemEntry, StudySession } from '../../types/domain'
import type { PersistedState, WorkspacePreferences, WorkspaceStoreState } from './types'

export const STORAGE_KEY = 'fancode-state-v2'
export const SAVE_DEBOUNCE_MS = 250

const DEFAULT_AI_SUMMARY: ProblemAiSummary = {
  approach: '先从约束范围判断复杂度上限，再选择合适的数据结构。',
  complexity: '待实现后分析。',
  pitfall: '留意空输入、单元素及极值下标边界。',
  refactorTip: '保持核心算法与输入输出解耦。',
  knowledgeTags: ['算法'],
}

const defaultPrefs: WorkspacePreferences = {
  themeMode: getThemeMode(),
  editorFontSize: 13,
  dailyGoalMinutes: 120,
  weeklyGoalMinutes: 600,
  dailyProblemGoal: 3,
}

export function getDefaultState(): PersistedState {
  return {
    problems: initialProblems,
    notes: initialNotes,
    tasks: initialTasks,
    collections: ['高频基础', '动态规划', '错题本', '收藏夹'],
    templates: codeTemplates.map((t) => ({ ...t })),
    studySessions: [],
    activeProblemId: '001',
    activeFileId: 'main',
    showCanvas: false,
    showDebug: false,
    showAi: false,
    playgroundFiles: [
      {
        id: 'pg-main',
        name: 'scratch.cpp',
        folder: '',
        lang: 'cpp',
        content:
          '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n  // 自由演草：独立于题库进度\n  cout << "hello" << endl;\n  return 0;\n}\n',
      },
      {
        id: 'pg-notes',
        name: 'notes.md',
        folder: '',
        lang: 'md',
        content: '# 演草笔记\n\n- 记录临时思路与代码片段\n',
      },
    ],
    playgroundFolders: ['片段'],
    playgroundVersions: [],
    recentIds: ['001', '003', '206', '094'],
    actionHistory: [
      { id: 'ah-1', at: '20:41', label: '保存 #001 两数之和 main.cpp', route: '/workspace/001' },
      { id: 'ah-2', at: '20:39', label: '运行 #001 全部用例 (3/3)', route: '/workspace/001' },
      { id: 'ah-3', at: '20:15', label: '更新画板「哈希查补推演」', route: '/workspace/001' },
    ],
    dailySummary: '完成两数之和 O(n) 哈希表版本，下一步复习 #094 二叉树的中序遍历。',
    prefs: { ...defaultPrefs },
  }
}

const PROBLEM_ARRAY_FIELDS = [
  'files',
  'folders',
  'versions',
  'solutions',
  'cases',
  'runHistory',
  'samples',
  'ranges',
  'breakpoints',
  'debugFrames',
  'boards',
  'tags',
  'collections',
  'dataStructures',
] as const

/**
 * 把旧版本或残缺的持久化数据修成可安全渲染的结构，防止导入或旧缓存导致运行期异常。
 */
export function repairPersistedState(parsed: Partial<PersistedState>, def: PersistedState): PersistedState {
  const raw = asArray<ProblemEntry>(parsed.problems, def.problems)
  const problems: ProblemEntry[] = []

  for (const item of raw.length ? raw : def.problems) {
    if (!item || typeof item !== 'object') continue
    const repaired = { ...item } as ProblemEntry & Record<string, unknown>

    for (const field of PROBLEM_ARRAY_FIELDS) {
      if (!Array.isArray(repaired[field])) repaired[field] = [] as never
    }

    repaired.title = asString(repaired.title, '未命名题目')
    repaired.slug = asString(repaired.slug, `problem-${problems.length + 1}`)
    repaired.source = asString(repaired.source, '本地题库')
    repaired.difficulty =
      repaired.difficulty === '简单' || repaired.difficulty === '中等' || repaired.difficulty === '困难'
        ? repaired.difficulty
        : '中等'
    repaired.status =
      repaired.status === '待做' ||
      repaired.status === '进行中' ||
      repaired.status === '已完成' ||
      repaired.status === '错题' ||
      repaired.status === '需复习'
        ? repaired.status
        : '待做'
    repaired.standard = asString(repaired.standard, 'C++20')
    repaired.compiler = asString(repaired.compiler, 'Clang 18')
    repaired.flags = typeof repaired.flags === 'string' ? repaired.flags : '-O2 -Wall'
    repaired.timeLimitMs =
      typeof repaired.timeLimitMs === 'number' && Number.isFinite(repaired.timeLimitMs) ? repaired.timeLimitMs : 1000
    repaired.memLimitMb =
      typeof repaired.memLimitMb === 'number' && Number.isFinite(repaired.memLimitMb) ? repaired.memLimitMb : 256
    repaired.attempts = typeof repaired.attempts === 'number' && Number.isFinite(repaired.attempts) ? repaired.attempts : 0
    repaired.reviewCount =
      typeof repaired.reviewCount === 'number' && Number.isFinite(repaired.reviewCount) ? repaired.reviewCount : 0
    repaired.updatedAt = asString(repaired.updatedAt, '刚刚')
    repaired.statement = asString(repaired.statement, '暂无题目描述。')
    repaired.ioSpec = typeof repaired.ioSpec === 'string' ? repaired.ioSpec : ''
    repaired.constraintNote = typeof repaired.constraintNote === 'string' ? repaired.constraintNote : ''
    repaired.ideaNote = typeof repaired.ideaNote === 'string' ? repaired.ideaNote : ''
    repaired.timeComplexity = typeof repaired.timeComplexity === 'string' ? repaired.timeComplexity : 'O(n)'
    repaired.spaceComplexity = typeof repaired.spaceComplexity === 'string' ? repaired.spaceComplexity : 'O(1)'
    repaired.stdin = typeof repaired.stdin === 'string' ? repaired.stdin : ''
    repaired.starred = asBool(repaired.starred, false)
    repaired.readStdin = asBool(repaired.readStdin, true)
    repaired.killOnTimeout = asBool(repaired.killOnTimeout, true)

    const rawAi = asRecord<Partial<ProblemAiSummary>>(repaired.aiSummary, {})
    repaired.aiSummary = {
      approach: asString(rawAi.approach, DEFAULT_AI_SUMMARY.approach),
      complexity: asString(rawAi.complexity, DEFAULT_AI_SUMMARY.complexity),
      pitfall: asString(rawAi.pitfall, DEFAULT_AI_SUMMARY.pitfall),
      refactorTip: asString(rawAi.refactorTip, DEFAULT_AI_SUMMARY.refactorTip),
      knowledgeTags: Array.isArray(rawAi.knowledgeTags) ? rawAi.knowledgeTags : DEFAULT_AI_SUMMARY.knowledgeTags,
    }

    // 工作台必须至少保留一个文件、一个用例与一块画板
    if (repaired.files.length === 0) {
      repaired.files = [{ id: 'main', name: 'main.cpp', folder: '', lang: 'cpp', content: '' }]
    }
    if (repaired.cases.length === 0) {
      repaired.cases = [
        { id: 'case_01', label: '样例 1', input: '—', expect: '0', actual: '—', ms: 0, mem: '—', status: 'idle' },
      ]
    }
    if (repaired.boards.length === 0) {
      repaired.boards = [
        {
          id: 'board-1',
          name: '画板 1',
          updatedAt: '刚刚',
          revision: 0,
          nodes: [],
          edges: [],
          strokes: [],
          historySnapshots: [],
        },
      ]
    } else {
      repaired.boards = repaired.boards.map((b) => ({
        ...b,
        ...(typeof b.revision === 'number' ? { revision: b.revision } : {}),
        nodes: Array.isArray(b.nodes) ? b.nodes : [],
        edges: Array.isArray(b.edges) ? b.edges : [],
        strokes: Array.isArray(b.strokes) ? b.strokes : [],
        historySnapshots: Array.isArray(b.historySnapshots) ? b.historySnapshots : [],
      }))
    }
    if (!repaired.boards.some((board) => board.id === repaired.activeBoardId)) {
      repaired.activeBoardId = repaired.boards[0].id
    }

    const id =
      typeof repaired.id === 'string' && repaired.id && !problems.some((p) => p.id === repaired.id)
        ? repaired.id
        : nextProblemId(problems)
    problems.push({ ...repaired, id } as ProblemEntry)
  }

  const safeProblems = problems.length > 0 ? problems : def.problems
  const ids = new Set(safeProblems.map((p) => p.id))
  const wantedActive = asString(parsed.activeProblemId, def.activeProblemId)
  const activeProblemId = ids.has(wantedActive) ? wantedActive : safeProblems[0].id
  const activeFiles = safeProblems.find((p) => p.id === activeProblemId)!.files
  const wantedFile = asString(parsed.activeFileId, def.activeFileId)
  const activeFileId = activeFiles.some((f) => f.id === wantedFile) ? wantedFile : activeFiles[0].id

  const rawPlaygroundFiles = asArray(parsed.playgroundFiles, def.playgroundFiles)
  const playgroundFiles = rawPlaygroundFiles.length > 0 ? rawPlaygroundFiles : def.playgroundFiles

  const rawRecent = asArray<string>(parsed.recentIds, def.recentIds)
  const recentIds = rawRecent.filter((id) => ids.has(id))

  const rawTemplates = asArray<CodeTemplate>(parsed.templates, def.templates)
  const templates = rawTemplates
    .filter((t) => t && typeof t === 'object' && typeof t.name === 'string' && typeof t.snippet === 'string')
    .map((t, idx) => ({
      id: typeof t.id === 'string' && t.id ? t.id : `tpl-${idx + 1}`,
      name: t.name.trim() || `模板 ${idx + 1}`,
      description: typeof t.description === 'string' ? t.description : '',
      snippet: t.snippet,
    }))

  const rawSessions = asArray<StudySession>(parsed.studySessions, [])
  const studySessions = rawSessions.filter(
    (s) =>
      s &&
      typeof s === 'object' &&
      typeof s.id === 'string' &&
      typeof s.date === 'string' &&
      typeof s.problemId === 'string' &&
      typeof s.minutes === 'number' &&
      Number.isFinite(s.minutes) &&
      s.minutes > 0,
  )

  return {
    problems: safeProblems,
    notes: asArray(parsed.notes, def.notes),
    tasks: asArray(parsed.tasks, def.tasks),
    collections: asArray(parsed.collections, def.collections),
    templates: templates.length > 0 ? templates : def.templates,
    studySessions,
    activeProblemId,
    activeFileId,
    showCanvas: asBool(parsed.showCanvas, def.showCanvas),
    showDebug: asBool(parsed.showDebug, def.showDebug),
    showAi: asBool(parsed.showAi, def.showAi),
    playgroundFiles,
    playgroundFolders: asArray(parsed.playgroundFolders, def.playgroundFolders),
    playgroundVersions: asArray(parsed.playgroundVersions, def.playgroundVersions),
    recentIds: recentIds.length > 0 ? recentIds : [activeProblemId],
    actionHistory: asArray(parsed.actionHistory, def.actionHistory),
    dailySummary: asString(parsed.dailySummary, def.dailySummary),
    prefs: { ...def.prefs, ...asRecord(parsed.prefs, {}) },
  }
}

export function loadInitialState(): PersistedState {
  const def = getDefaultState()
  if (typeof localStorage === 'undefined') return def
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return def
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    if (!Array.isArray(parsed.problems) || !parsed.problems.length) return def
    return repairPersistedState(parsed, def)
  } catch {
    return def
  }
}

export function extractPersistedState(state: WorkspaceStoreState): PersistedState {
  return {
    problems: state.problems,
    notes: state.notes,
    tasks: state.tasks,
    collections: state.collections,
    templates: state.templates,
    studySessions: state.studySessions,
    activeProblemId: state.activeProblemId,
    activeFileId: state.activeFileId,
    showCanvas: state.showCanvas,
    showDebug: state.showDebug,
    showAi: state.showAi,
    playgroundFiles: state.playgroundFiles,
    playgroundFolders: state.playgroundFolders,
    playgroundVersions: state.playgroundVersions,
    recentIds: state.recentIds,
    actionHistory: state.actionHistory,
    dailySummary: state.dailySummary,
    prefs: state.prefs,
  }
}

export function savePersistedState(state: WorkspaceStoreState): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(extractPersistedState(state)))
  } catch {
    // Ignore storage quota errors
  }
}
