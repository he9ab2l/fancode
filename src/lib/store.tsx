import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  codeTemplates,
  initialNotes,
  initialProblems,
  initialTasks,
  summaryMetrics,
  type ActionHistoryItem,
  type CanvasBoard,
  type CanvasEdge,
  type CanvasNode,
  type CanvasStroke,
  type CodeTemplate,
  type CodeVersion,
  type Difficulty,
  type NoteEntry,
  type ProblemEntry,
  type ProblemStatus,
  type StudyTask,
  type WorkspaceFile,
} from './data'
import { asArray, asBool, asRecord, asString, nextProblemId, nextTestCaseId, pushAction, stampId } from './state-ops'
import type { ExecuteResponse } from '../services/types'
import { executeCode } from '../services/execution'
import type { BackendConfig } from '../core/config'

export interface WorkspacePreferences {
  editorFontSize: 12 | 13 | 14
  autoSave: boolean
  dailyGoalMinutes: number
  weeklyGoalMinutes: number
  dailyProblemGoal: number
}

export interface PersistedState {
  problems: ProblemEntry[]
  notes: NoteEntry[]
  tasks: StudyTask[]
  templates: CodeTemplate[]
  collections: string[]
  activeProblemId: string
  activeFileId: string
  showCanvas: boolean
  showDebug: boolean
  showAi: boolean
  playgroundFiles: WorkspaceFile[]
  playgroundFolders: string[]
  playgroundVersions: CodeVersion[]
  recentIds: string[]
  actionHistory: ActionHistoryItem[]
  dailySummary: string
  prefs: WorkspacePreferences
}

const STORAGE_KEY = 'fancode-state-v2'
const SAVE_DEBOUNCE_MS = 250

const defaultPrefs: WorkspacePreferences = {
  editorFontSize: 13,
  autoSave: true,
  dailyGoalMinutes: summaryMetrics.todayGoal,
  weeklyGoalMinutes: summaryMetrics.weekGoal,
  dailyProblemGoal: summaryMetrics.dailyProblemGoal,
}

export function getDefaultState(): PersistedState {
  return {
    problems: initialProblems,
    notes: initialNotes,
    tasks: initialTasks,
    templates: codeTemplates,
    collections: ['高频基础', '动态规划', '错题本', '收藏夹'],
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
        content: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n  // 自由演草：不计入题目进度\n  cout << "hello" << endl;\n  return 0;\n}\n',
      },
      {
        id: 'pg-notes',
        name: 'notes.md',
        folder: '',
        lang: 'md',
        content: '# 演草笔记\n\n- 记录临时思路与片段\n',
      },
    ],
    playgroundFolders: ['片段'],
    playgroundVersions: [],
    recentIds: ['001', '003', '206', '094'],
    actionHistory: [
      { id: 'ah-1', at: '20:41', label: '保存 001 两数之和 main.cpp', route: '/workspace' },
      { id: 'ah-2', at: '20:39', label: '运行 3/3 用例通过', route: '/workspace' },
      { id: 'ah-3', at: '20:15', label: '更新画板「哈希查补推演」', route: '/workspace' },
    ],
    dailySummary: '完成两数之和 O(n) 哈希表版本并通过全部样例，优先复习 094 二叉树的中序遍历。',
    prefs: defaultPrefs,
  }
}

const PROBLEM_ARRAY_FIELDS = [
  'files',
  'cases',
  'boards',
  'breakpoints',
  'solutions',
  'tags',
  'collections',
  'dataStructures',
] as const

/**
 * 把旧版本或残缺的持久化数据修成可渲染的形状：字段缺失时回落到默认值，而不是让渲染期抛异常。
 */
export function repairPersistedState(parsed: Partial<PersistedState>, def: PersistedState): PersistedState {
  const raw = asArray<ProblemEntry>(parsed.problems, def.problems)
  const problems: ProblemEntry[] = []

  for (const item of raw.length ? raw : def.problems) {
    const repaired = { ...item } as ProblemEntry & Record<string, unknown>
    for (const field of PROBLEM_ARRAY_FIELDS) {
      if (!Array.isArray(repaired[field])) repaired[field] = [] as never
    }
    // 工作台必须至少有一个文件、一个用例、一块画板，否则编辑区与用例栏会退化成空壳。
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
        { id: 'board-1', name: '画板 1', updatedAt: '刚刚', nodes: [], edges: [], strokes: [], historySnapshots: [] },
      ]
    }
    if (!repaired.boards.some((board) => board.id === repaired.activeBoardId)) {
      repaired.activeBoardId = repaired.boards[0].id
    }
    // 旧版 nextProblemId 会产出重复 id；把重复与缺失的 id 重新分配，避免 find() 命中错题。
    const id = typeof repaired.id === 'string' && repaired.id && !problems.some((p) => p.id === repaired.id)
      ? repaired.id
      : nextProblemId(problems)
    problems.push({ ...repaired, id } as ProblemEntry)
  }

  const ids = new Set(problems.map((p) => p.id))
  const wantedActive = asString(parsed.activeProblemId, def.activeProblemId)
  const activeProblemId = ids.has(wantedActive) ? wantedActive : problems[0].id
  const activeFiles = problems.find((p) => p.id === activeProblemId)!.files
  const wantedFile = asString(parsed.activeFileId, def.activeFileId)
  const activeFileId = activeFiles.some((f) => f.id === wantedFile) ? wantedFile : activeFiles[0].id

  return {
    problems,
    notes: asArray(parsed.notes, def.notes),
    tasks: asArray(parsed.tasks, def.tasks),
    templates: asArray(parsed.templates, def.templates),
    collections: asArray(parsed.collections, def.collections),
    activeProblemId,
    activeFileId,
    showCanvas: asBool(parsed.showCanvas, def.showCanvas),
    showDebug: asBool(parsed.showDebug, def.showDebug),
    showAi: asBool(parsed.showAi, def.showAi),
    playgroundFiles: asArray(parsed.playgroundFiles, def.playgroundFiles),
    playgroundFolders: asArray(parsed.playgroundFolders, def.playgroundFolders),
    playgroundVersions: asArray(parsed.playgroundVersions, def.playgroundVersions),
    recentIds: asArray(parsed.recentIds, def.recentIds),
    actionHistory: asArray(parsed.actionHistory, def.actionHistory),
    dailySummary: asString(parsed.dailySummary, def.dailySummary),
    prefs: { ...def.prefs, ...asRecord(parsed.prefs, {}) },
  }
}

export function loadInitialState(): PersistedState {
  const def = getDefaultState()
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

export interface RunResult {
  problemId: string
  timestamp: string
  mode?: 'api-server' | 'local-preview'
  notice?: string
  stdout?: string
  stderr?: string
  logs: { tag: string; text: string; tone: 'cmd' | 'ok' | 'out' | 'err' | 'meta' }[]
}

interface StoreValue extends PersistedState {
  activeProblem: ProblemEntry
  activeBoard: CanvasBoard
  lastRun: RunResult | null
  saving: boolean
  selectProblem: (problemId: string) => void
  setActiveFileId: (fileId: string) => void
  setShowCanvas: (v: boolean) => void
  setShowDebug: (v: boolean) => void
  setShowAi: (v: boolean) => void
  updateFileContent: (problemId: string, fileId: string, content: string) => void
  createFile: (problemId: string, name: string, folder: string) => void
  renameFile: (problemId: string, fileId: string, name: string) => void
  deleteFile: (problemId: string, fileId: string) => void
  createFolder: (problemId: string, folderName: string) => void
  saveVersionSnapshot: (problemId: string, fileId: string, note: string) => void
  restoreVersion: (problemId: string, versionId: string) => void
  toggleBreakpoint: (problemId: string, line: number) => void
  toggleBreakpointEnabled: (problemId: string, line: number) => void
  updateBreakpointCondition: (problemId: string, line: number, condition: string) => void
  updateCompilerConfig: (problemId: string, patch: Partial<Pick<ProblemEntry, 'standard' | 'compiler' | 'flags' | 'timeLimitMs' | 'memLimitMb' | 'readStdin' | 'killOnTimeout'>>) => void
  updateStdin: (problemId: string, stdin: string) => void
  runProblemWithBackend: (backend: BackendConfig, singleCaseId?: string) => Promise<void>
  addTestCase: (problemId: string, label: string, input: string, expect: string) => void
  deleteTestCase: (problemId: string, caseId: string) => void
  setActiveBoard: (problemId: string, boardId: string) => void
  createBoard: (problemId: string, name: string) => void
  duplicateBoard: (problemId: string, boardId: string) => void
  deleteBoard: (problemId: string, boardId: string) => void
  saveBoardSnapshot: (problemId: string, boardId: string) => void
  restoreBoardSnapshot: (problemId: string, boardId: string, idx: number) => void
  updateBoardContent: (
    problemId: string,
    boardId: string,
    patch: { nodes?: CanvasNode[]; edges?: CanvasEdge[]; strokes?: CanvasStroke[]; sceneData?: string },
  ) => void
  addProblem: (entry: {
    title: string
    difficulty: Difficulty
    tags: string[]
    source?: string
    statement: string
    sampleInput: string
    sampleOutput: string
  }) => ProblemEntry
  updateProblem: (problemId: string, patch: Partial<ProblemEntry>) => void
  deleteProblem: (problemId: string) => void
  toggleProblemStar: (problemId: string) => void
  updateProblemStatus: (problemId: string, status: ProblemStatus) => void
  addSolution: (problemId: string, title: string, time: string, space: string, code: string) => void
  addCollection: (name: string) => void
  addNote: (note: Omit<NoteEntry, 'id' | 'updatedAt'>) => void
  updateNote: (noteId: string, patch: Partial<Pick<NoteEntry, 'title' | 'body' | 'category' | 'tags' | 'problemId'>>) => void
  deleteNote: (noteId: string) => void
  toggleNoteStar: (noteId: string) => void
  addTask: (title: string, kind: StudyTask['kind'], due: string) => void
  toggleTask: (taskId: string) => void
  deleteTask: (taskId: string) => void
  addTemplate: (name: string, snippet: string) => void
  deleteTemplate: (templateId: string) => void
  setDailySummary: (summary: string) => void
  updatePrefs: (patch: Partial<WorkspacePreferences>) => void
  createPlaygroundFile: (name: string, folder: string) => void
  updatePlaygroundFile: (fileId: string, content: string) => void
  renamePlaygroundFile: (fileId: string, name: string) => void
  deletePlaygroundFile: (fileId: string) => void
  createPlaygroundFolder: (name: string) => void
  savePlaygroundVersion: (fileId: string) => void
  exportAllJson: () => string
  importAllJson: (raw: string) => boolean
  resetDemo: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState)
  const [lastRun, setLastRun] = useState<RunResult | null>(null)
  const [saving, setSaving] = useState(false)
  const stateRef = useRef(state)
  stateRef.current = state
  const savingTimerRef = useRef<number | null>(null)

  const pulseSaving = useCallback(() => {
    setSaving((prev) => (prev ? prev : true))
    if (savingTimerRef.current) window.clearTimeout(savingTimerRef.current)
    savingTimerRef.current = window.setTimeout(() => {
      savingTimerRef.current = null
      setSaving(false)
    }, 600)
  }, [])

  useEffect(() => {
    return () => {
      if (savingTimerRef.current) window.clearTimeout(savingTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      } catch {
        // Ignore quota errors
      }
    }, SAVE_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [state])

  // 防抖窗口内关页/切后台时必须落盘，使用 stateRef 避免每次按键都反复解绑全局事件
  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current))
      } catch {
        // Ignore quota errors
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const activeProblem = useMemo(
    () => state.problems.find((p) => p.id === state.activeProblemId) ?? state.problems[0],
    [state.problems, state.activeProblemId],
  )

  const activeBoard = useMemo(
    () => activeProblem.boards.find((b) => b.id === activeProblem.activeBoardId) ?? activeProblem.boards[0],
    [activeProblem.boards, activeProblem.activeBoardId],
  )

  const selectProblem = useCallback((problemId: string) => {
    setState((s) => {
      const target = s.problems.find((p) => p.id === problemId)
      if (!target) return s
      return {
        ...s,
        activeProblemId: problemId,
        activeFileId: target.files[0]?.id ?? 'main',
        recentIds: [problemId, ...s.recentIds.filter((id) => id !== problemId)].slice(0, 8),
        actionHistory: pushAction(s.actionHistory, `打开 ${target.id} ${target.title}`, '/workspace'),
      }
    })
  }, [])

  const setActiveFileId = useCallback((activeFileId: string) => {
    setState((s) => ({ ...s, activeFileId }))
  }, [])

  const setShowCanvas = useCallback((showCanvas: boolean) => setState((s) => ({ ...s, showCanvas })), [])
  const setShowDebug = useCallback((showDebug: boolean) => setState((s) => ({ ...s, showDebug })), [])
  const setShowAi = useCallback((showAi: boolean) => setState((s) => ({ ...s, showAi })), [])

  const updateFileContent = useCallback((problemId: string, fileId: string, content: string) => {
    pulseSaving()
    setState((s) => {
      const target = s.problems.find((p) => p.id === problemId)
      const file = target?.files.find((f) => f.id === fileId)
      if (file && file.content === content) return s
      return {
        ...s,
        problems: s.problems.map((p) =>
          p.id === problemId
            ? {
                ...p,
                updatedAt: '刚刚',
                files: p.files.map((f) => (f.id === fileId ? { ...f, content } : f)),
              }
            : p,
        ),
      }
    })
  }, [pulseSaving])

  const createFile = useCallback((problemId: string, name: string, folder: string) => {
    const clean = name.trim() || 'helper.cpp'
    const ext = clean.split('.').pop()?.toLowerCase()
    const lang: WorkspaceFile['lang'] = ext === 'md' ? 'md' : ext === 'txt' ? 'txt' : ext === 'h' ? 'h' : 'cpp'
    const fileId = stampId('f')
    setState((s) => ({
      ...s,
      activeFileId: fileId,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              folders: p.folders.includes(folder) ? p.folders : [...p.folders, folder],
              files: [...p.files, { id: fileId, name: clean, folder, lang, content: `// ${clean}\n` }],
            }
          : p,
      ),
    }))
  }, [])

  const renameFile = useCallback((problemId: string, fileId: string, name: string) => {
    const clean = name.trim()
    if (!clean) return
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? { ...p, files: p.files.map((f) => (f.id === fileId ? { ...f, name: clean } : f)) }
          : p,
      ),
    }))
  }, [])

  const deleteFile = useCallback((problemId: string, fileId: string) => {
    setState((s) => {
      const targetProb = s.problems.find((p) => p.id === problemId)
      if (!targetProb || targetProb.files.length <= 1) return s
      const nextFiles = targetProb.files.filter((f) => f.id !== fileId)
      return {
        ...s,
        activeFileId: s.activeFileId === fileId ? nextFiles[0].id : s.activeFileId,
        problems: s.problems.map((p) => (p.id === problemId ? { ...p, files: nextFiles } : p)),
      }
    })
  }, [])

  const createFolder = useCallback((problemId: string, folderName: string) => {
    const clean = folderName.trim()
    if (!clean) return
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId && !p.folders.includes(clean) ? { ...p, folders: [...p.folders, clean] } : p,
      ),
    }))
  }, [])

  const saveVersionSnapshot = useCallback((problemId: string, fileId: string, note: string) => {
    const now = new Date()
    const savedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    pulseSaving()
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const file = p.files.find((f) => f.id === fileId) ?? p.files[0]
        return {
          ...p,
          updatedAt: '刚刚',
          versions: [
            {
              id: stampId('v'),
              fileId: file.id,
              fileName: file.name,
              savedAt,
              note: note.trim() || '手动保存版本',
              content: file.content,
            },
            ...p.versions.slice(0, 14),
          ],
        }
      }),
    }))
  }, [pulseSaving])

  const restoreVersion = useCallback((problemId: string, versionId: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const ver = p.versions.find((v) => v.id === versionId)
        if (!ver) return p
        return {
          ...p,
          updatedAt: '已恢复版本',
          files: p.files.map((f) => (f.id === ver.fileId ? { ...f, content: ver.content } : f)),
        }
      }),
    }))
  }, [])

  const toggleBreakpoint = useCallback((problemId: string, line: number) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const exists = p.breakpoints.some((b) => b.line === line)
        return {
          ...p,
          breakpoints: exists
            ? p.breakpoints.filter((b) => b.line !== line)
            : [...p.breakpoints, { line, enabled: true, condition: '无条件', hits: 0 }].sort((a, b) => a.line - b.line),
        }
      }),
    }))
  }, [])

  const toggleBreakpointEnabled = useCallback((problemId: string, line: number) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              breakpoints: p.breakpoints.map((b) => (b.line === line ? { ...b, enabled: !b.enabled } : b)),
            }
          : p,
      ),
    }))
  }, [])

  const updateBreakpointCondition = useCallback((problemId: string, line: number, condition: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              breakpoints: p.breakpoints.map((b) => (b.line === line ? { ...b, condition } : b)),
            }
          : p,
      ),
    }))
  }, [])

  const updateCompilerConfig = useCallback(
    (
      problemId: string,
      patch: Partial<Pick<ProblemEntry, 'standard' | 'compiler' | 'flags' | 'timeLimitMs' | 'memLimitMb' | 'readStdin' | 'killOnTimeout'>>,
    ) => {
      setState((s) => ({
        ...s,
        problems: s.problems.map((p) => (p.id === problemId ? { ...p, ...patch } : p)),
      }))
    },
    [],
  )

  const updateStdin = useCallback((problemId: string, stdin: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => (p.id === problemId ? { ...p, stdin } : p)),
    }))
  }, [])

  const applyExecuteResult = useCallback(
    (p: ProblemEntry, res: ExecuteResponse, singleCaseId?: string) => {
      const now = new Date()
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
      const isoDate = now.toISOString().slice(0, 10)
      const mainFile = p.files[0]?.name ?? 'main.cpp'
      const commandText = res.compileCommand || `${p.compiler.toLowerCase().split(' ')[0]}++ -std=${p.standard.toLowerCase()} ${p.flags} ${mainFile}`

      if (!res.compileOk) {
        setState((s) => ({
          ...s,
          actionHistory: pushAction(s.actionHistory, `编译失败 ${p.id} ${p.title}`, `/workspace/${p.id}`),
          problems: s.problems.map((item) =>
            item.id === p.id
              ? {
                  ...item,
                  attempts: item.attempts + 1,
                  updatedAt: '刚刚',
                  runHistory: [
                    {
                      id: stampId('rh'),
                      at: stamp,
                      isoDate,
                      status: 'compile_error',
                      passed: 0,
                      total: res.total,
                      ms: 0,
                      mem: '—',
                      stdout: res.stdout,
                      stderr: res.stderr,
                    },
                    ...item.runHistory.slice(0, 19),
                  ],
                }
              : item,
          ),
        }))

        setLastRun({
          problemId: p.id,
          timestamp: stamp,
          mode: res.mode,
          notice: res.notice,
          stdout: res.stdout,
          stderr: res.stderr,
          logs: [
            { tag: '编译', text: commandText, tone: 'cmd' },
            { tag: '错误', text: res.stderr || `${mainFile}:1:1: error: compilation failed`, tone: 'err' },
            { tag: '结果', text: '编译失败 · 退出码 1', tone: 'err' },
          ],
        })
        return
      }

      const verified = res.verified !== false
      const resultMap = new Map(res.caseResults.map((r) => [r.caseId, r]))
      setState((s) => ({
        ...s,
        actionHistory: pushAction(
          s.actionHistory,
          verified
            ? `运行 ${p.id} ${singleCaseId ?? '全部用例'} (${res.passed}/${res.total})`
            : `本地预检 ${p.id}（未执行用例）`,
          `/workspace/${p.id}`,
        ),
        problems: s.problems.map((item) => {
          if (item.id !== p.id) return item
          const nextCases = item.cases.map((c) => {
            const matched = resultMap.get(c.id)
            if (!matched) return c
            return {
              ...c,
              actual: matched.actual,
              ms: matched.ms,
              mem: matched.mem,
              status: matched.status,
            }
          })
          const allPass = verified && nextCases.length > 0 && nextCases.every((c) => c.status === 'pass')
          const runStatus = verified ? (res.passed === res.total ? ('pass' as const) : ('fail' as const)) : ('skipped' as const)
          return {
            ...item,
            attempts: item.attempts + 1,
            updatedAt: '刚刚',
            status: allPass
              ? ('已完成' as const)
              : verified && item.status === '待做'
                ? ('进行中' as const)
                : item.status,
            completedAt: allPass ? (item.completedAt ?? new Date().toLocaleDateString('zh-CN')) : item.completedAt,
            cases: nextCases,
            runHistory: [
              {
                id: stampId('rh'),
                at: stamp,
                isoDate,
                status: runStatus,
                passed: res.passed,
                total: res.total,
                ms: res.ms,
                mem: res.mem,
                stdout: res.stdout,
                stderr: res.stderr,
              },
              ...item.runHistory.slice(0, 19),
            ],
          }
        }),
      }))

      setLastRun({
        problemId: p.id,
        timestamp: stamp,
        mode: res.mode,
        notice: res.notice,
        stdout: res.stdout,
        stderr: res.stderr,
        logs: [
          { tag: '编译', text: commandText, tone: 'cmd' },
          {
            tag: '状态',
            text: verified
              ? res.mode === 'api-server'
                ? '后端沙箱编译完成'
                : '本地静态预检通过'
              : '本地静态预检通过（未执行用例）',
            tone: 'ok',
          },
          ...(verified ? [{ tag: '运行', text: `./main < ${singleCaseId ?? 'all_cases'}.in`, tone: 'cmd' as const }] : []),
          ...(res.stdout ? [{ tag: '输出', text: res.stdout, tone: 'out' as const }] : []),
          ...(res.stderr ? [{ tag: '标准错误', text: res.stderr, tone: 'err' as const }] : []),
          {
            tag: '结果',
            text: verified
              ? `${res.passed} / ${res.total} 用例通过 · ${res.ms} ms · ${res.mem}`
              : '未执行用例，不计入通过率与题目完成状态',
            tone: verified ? (res.passed === res.total ? 'meta' : 'err') : 'meta',
          },
        ],
      })
    },
    [],
  )

  const runProblemWithBackend = useCallback(
    async (backend: BackendConfig, singleCaseId?: string) => {
      const cur = stateRef.current
      const p = cur.problems.find((x) => x.id === cur.activeProblemId) ?? cur.problems[0]
      const activeFile = p.files.find((f) => f.id === cur.activeFileId) ?? p.files[0]
      try {
        const res = await executeCode(
          {
            problemId: p.id,
            code: activeFile?.content ?? '',
            language: p.standard,
            compiler: p.compiler,
            flags: p.flags,
            timeLimitMs: p.timeLimitMs,
            memLimitMb: p.memLimitMb,
            stdin: p.stdin,
            cases: p.cases,
            singleCaseId,
          },
          backend,
        )
        applyExecuteResult(p, res, singleCaseId)
      } catch (err) {
        const message = err instanceof Error ? err.message : '执行请求失败'
        const now = new Date()
        const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
        setLastRun({
          problemId: p.id,
          timestamp: stamp,
          mode: backend.mode === 'api-server' ? 'api-server' : 'local-preview',
          notice: '执行服务不可用，本次没有产生任何用例结果。',
          stdout: '',
          stderr: message,
          logs: [
            { tag: '请求', text: `${backend.apiBaseUrl.replace(/\/+$/, '')}/api/execute`, tone: 'cmd' },
            { tag: '错误', text: message, tone: 'err' },
            {
              tag: '结果',
              text: '未获得执行结果：请检查后端服务是否启动，或切换为本地静态预检。',
              tone: 'meta',
            },
          ],
        })
      }
    },
    [applyExecuteResult],
  )

  const addTestCase = useCallback((problemId: string, label: string, input: string, expect: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const nextId = nextTestCaseId(p.cases)
        return {
          ...p,
          cases: [
            ...p.cases,
            {
              id: nextId,
              label: label.trim() || `自定义 ${p.cases.length + 1}`,
              input: input.trim() || '—',
              expect: expect.trim() || '0',
              actual: '—',
              ms: 0,
              mem: '—',
              status: 'idle',
            },
          ],
        }
      }),
    }))
  }, [])

  const deleteTestCase = useCallback((problemId: string, caseId: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId && p.cases.length > 1
          ? { ...p, cases: p.cases.filter((c) => c.id !== caseId) }
          : p,
      ),
    }))
  }, [])

  const setActiveBoard = useCallback((problemId: string, boardId: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => (p.id === problemId ? { ...p, activeBoardId: boardId } : p)),
    }))
  }, [])

  const createBoard = useCallback((problemId: string, name: string) => {
    const id = stampId('b')
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              activeBoardId: id,
              boards: [
                ...p.boards,
                {
                  id,
                  name: name.trim() || `画板 ${p.boards.length + 1}`,
                  updatedAt: '刚刚',
                  nodes: [],
                  edges: [],
                  strokes: [],
                  historySnapshots: [],
                },
              ],
            }
          : p,
      ),
    }))
  }, [])

  const duplicateBoard = useCallback((problemId: string, boardId: string) => {
    const id = stampId('b')
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const src = p.boards.find((b) => b.id === boardId) ?? p.boards[0]
        return {
          ...p,
          activeBoardId: id,
          boards: [
            ...p.boards,
            {
              ...src,
              id,
              name: `${src.name} 副本`,
              updatedAt: '刚刚',
              historySnapshots: [],
            },
          ],
        }
      }),
    }))
  }, [])

  const deleteBoard = useCallback((problemId: string, boardId: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId || p.boards.length <= 1) return p
        const next = p.boards.filter((b) => b.id !== boardId)
        return {
          ...p,
          activeBoardId: p.activeBoardId === boardId ? next[0].id : p.activeBoardId,
          boards: next,
        }
      }),
    }))
  }, [])

  const saveBoardSnapshot = useCallback((problemId: string, boardId: string) => {
    const now = new Date()
    const savedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    pulseSaving()
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              boards: p.boards.map((b) =>
                b.id === boardId
                  ? {
                      ...b,
                      historySnapshots: [
                        { savedAt, nodes: b.nodes, edges: b.edges, strokes: b.strokes, sceneData: b.sceneData },
                        ...b.historySnapshots.slice(0, 9),
                      ],
                    }
                  : b,
              ),
            }
          : p,
      ),
    }))
  }, [pulseSaving])

  const restoreBoardSnapshot = useCallback((problemId: string, boardId: string, idx: number) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              boards: p.boards.map((b) => {
                if (b.id !== boardId || !b.historySnapshots[idx]) return b
                const snap = b.historySnapshots[idx]
                return {
                  ...b,
                  nodes: snap.nodes,
                  edges: snap.edges,
                  strokes: snap.strokes,
                  sceneData: snap.sceneData,
                  updatedAt: '已恢复',
                }
              }),
            }
          : p,
      ),
    }))
  }, [])

  const updateBoardContent = useCallback(
    (
      problemId: string,
      boardId: string,
      patch: { nodes?: CanvasNode[]; edges?: CanvasEdge[]; strokes?: CanvasStroke[]; sceneData?: string },
    ) => {
      pulseSaving()
      setState((s) => ({
        ...s,
        problems: s.problems.map((p) =>
          p.id === problemId
            ? {
                ...p,
                updatedAt: '刚刚',
                boards: p.boards.map((b) =>
                  b.id === boardId ? { ...b, ...patch, updatedAt: '刚刚' } : b,
                ),
              }
            : p,
        ),
      }))
    },
    [pulseSaving],
  )

  const addProblem = useCallback(
    (entry: {
      title: string
      difficulty: Difficulty
      tags: string[]
      source?: string
      statement: string
      sampleInput: string
      sampleOutput: string
    }) => {
      const id = nextProblemId(stateRef.current.problems)
      const boardId = `b-${id}`
      const created: ProblemEntry = {
        id,
        slug: `problem-${id}`,
        title: entry.title.trim() || '未命名题目',
        source: entry.source?.trim() || '手动导入',
        difficulty: entry.difficulty,
        tags: entry.tags.length ? entry.tags : ['算法'],
        dataStructures: ['数组'],
        collections: ['高频基础'],
        starred: false,
        status: '待做',
        attempts: 0,
        updatedAt: '刚刚',
        reviewCount: 0,
        standard: 'C++20',
        compiler: 'Clang 18',
        flags: '-O2 -Wall',
        timeLimitMs: 1000,
        memLimitMb: 256,
        readStdin: true,
        killOnTimeout: true,
        statement: entry.statement.trim() || '暂无题目描述。',
        ioSpec: '标准输入输出',
        constraintNote: '在编码台左侧可直接编辑用例与记录思路。',
        ideaNote: '',
        timeComplexity: 'O(n)',
        spaceComplexity: 'O(1)',
        samples: [{ input: entry.sampleInput.trim() || 'nums = [1, 2, 3]', output: entry.sampleOutput.trim() || '6' }],
        ranges: ['时间限制 1000 ms · 空间限制 256 MB'],
        stdin: entry.sampleInput.trim() || '1 2 3',
        folders: ['src', 'tests'],
        files: [
          {
            id: 'main',
            name: 'solution.cpp',
            folder: 'src',
            lang: 'cpp',
            content: [
              '#include <bits/stdc++.h>',
              'using namespace std;',
              '',
              'int solve() {',
              '  // 实现题目解法',
              '  return 0;',
              '}',
              '',
              'int main() {',
              '  cout << solve() << "\\n";',
              '  return 0;',
              '}',
            ].join('\n'),
          },
        ],
        versions: [],
        solutions: [],
        cases: [{ id: 'case_01', label: '导入样例', input: entry.sampleInput.trim() || '1 2 3', expect: entry.sampleOutput.trim() || '0', actual: '—', ms: 0, mem: '—', status: 'idle' }],
        runHistory: [],
        breakpoints: [{ line: 5, enabled: true, condition: '无条件', hits: 0 }],
        debugFrames: [
          {
            id: 0,
            line: 5,
            label: '进入 solve()',
            detail: '当前停在解法入口。',
            stack: [{ fn: 'solve()', at: ':5', params: 'void', active: true }, { fn: 'main()', at: ':10', params: 'void' }],
            callGraph: [{ fn: 'main()', note: '入口' }, { fn: 'solve()', note: '当前帧', active: true }],
            vars: [{ name: 'ans', type: 'int', value: '0', scope: 'local', changed: true }],
            heap: null,
            stackMap: [{ name: 'ans', val: '0', bytes: 4 }],
            ptr: null,
            events: [{ label: '进入 solve()', kind: 'call' }],
            viz: { kind: 'array', title: '输入序列', arrayItems: [{ index: 0, val: '1', active: true }, { index: 1, val: '2' }, { index: 2, val: '3' }] },
            elapsed: '0.0 ms',
          },
        ],
        activeBoardId: boardId,
        boards: [
          {
            id: boardId,
            name: '思路推演',
            updatedAt: '刚刚',
            nodes: [{ id: `n-${id}-1`, x: 40, y: 44, w: 190, h: 68, kind: 'box', title: entry.title.trim() || '题目拆解', body: '输入 -> 状态 -> 输出', tone: 'accent' }],
            edges: [],
            strokes: [],
            historySnapshots: [],
          },
        ],
        aiSummary: {
          approach: '先从暴力或样例特征分析约束范围，再选择合适的辅助数据结构。',
          complexity: '待实现后分析。',
          pitfall: '留意空输入与边界极值。',
          refactorTip: '保持核心解法函数与输入输出解耦。',
          knowledgeTags: entry.tags.length ? entry.tags : ['算法'],
        },
      }
      setState((s) => ({
        ...s,
        problems: [created, ...s.problems],
        activeProblemId: created.id,
        activeFileId: 'main',
        recentIds: [created.id, ...s.recentIds].slice(0, 8),
        actionHistory: pushAction(s.actionHistory, `导入题目 ${created.id} ${created.title}`, '/problems'),
      }))
      return created
    },
    [],
  )

  const updateProblem = useCallback((problemId: string, patch: Partial<ProblemEntry>) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => (p.id === problemId ? { ...p, ...patch, updatedAt: '刚刚' } : p)),
    }))
  }, [])

  const deleteProblem = useCallback((problemId: string) => {
    setState((s) => {
      if (s.problems.length <= 1) return s
      const next = s.problems.filter((p) => p.id !== problemId)
      return {
        ...s,
        problems: next,
        activeProblemId: s.activeProblemId === problemId ? next[0].id : s.activeProblemId,
      }
    })
  }, [])

  const toggleProblemStar = useCallback((problemId: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const nextStar = !p.starred
        const nextCols = nextStar
          ? Array.from(new Set([...p.collections, '收藏夹']))
          : p.collections.filter((c) => c !== '收藏夹')
        return { ...p, starred: nextStar, collections: nextCols }
      }),
    }))
  }, [])

  const updateProblemStatus = useCallback((problemId: string, status: ProblemStatus) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? { ...p, status, completedAt: status === '已完成' ? '刚刚' : p.completedAt, updatedAt: '刚刚' }
          : p,
      ),
    }))
  }, [])

  const addSolution = useCallback((problemId: string, title: string, time: string, space: string, code: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId
          ? {
              ...p,
              solutions: [
                ...p.solutions,
                { id: stampId('sol'), title: title.trim() || '新解法', time, space, code, updatedAt: '刚刚', versions: [] },
              ],
            }
          : p,
      ),
    }))
  }, [])

  const addCollection = useCallback((name: string) => {
    const clean = name.trim()
    if (!clean) return
    setState((s) => ({
      ...s,
      collections: s.collections.includes(clean) ? s.collections : [...s.collections, clean],
    }))
  }, [])

  const addNote = useCallback((note: Omit<NoteEntry, 'id' | 'updatedAt'>) => {
    const entry: NoteEntry = { ...note, id: stampId('note'), updatedAt: '刚刚' }
    setState((s) => ({
      ...s,
      notes: [entry, ...s.notes],
      actionHistory: pushAction(s.actionHistory, `新增笔记「${entry.title}」`, '/notes'),
    }))
  }, [])

  const updateNote = useCallback(
    (noteId: string, patch: Partial<Pick<NoteEntry, 'title' | 'body' | 'category' | 'tags' | 'problemId'>>) => {
      setState((s) => ({
        ...s,
        notes: s.notes.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: '刚刚' } : n)),
      }))
    },
    [],
  )

  const deleteNote = useCallback((noteId: string) => {
    setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== noteId) }))
  }, [])

  const toggleNoteStar = useCallback((noteId: string) => {
    setState((s) => ({
      ...s,
      notes: s.notes.map((n) => (n.id === noteId ? { ...n, starred: !n.starred } : n)),
    }))
  }, [])

  const addTask = useCallback((title: string, kind: StudyTask['kind'], due: string) => {
    const clean = title.trim()
    if (!clean) return
    setState((s) => ({
      ...s,
      tasks: [{ id: stampId('task'), title: clean, kind, due: due.trim() || '今天', done: false }, ...s.tasks],
    }))
  }, [])

  const toggleTask = useCallback((taskId: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
    }))
  }, [])

  const deleteTask = useCallback((taskId: string) => {
    setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== taskId) }))
  }, [])

  const addTemplate = useCallback((name: string, snippet: string) => {
    const cleanName = name.trim()
    const cleanSnippet = snippet.trim()
    if (!cleanName || !cleanSnippet) return
    setState((s) => ({
      ...s,
      templates: [{ id: stampId('tpl'), name: cleanName, snippet: cleanSnippet }, ...s.templates],
    }))
  }, [])

  const deleteTemplate = useCallback((templateId: string) => {
    setState((s) => ({
      ...s,
      templates: s.templates.filter((t) => t.id !== templateId),
    }))
  }, [])

  const setDailySummary = useCallback((dailySummary: string) => setState((s) => ({ ...s, dailySummary })), [])

  const updatePrefs = useCallback((patch: Partial<WorkspacePreferences>) => {
    setState((s) => ({ ...s, prefs: { ...s.prefs, ...patch } }))
  }, [])

  const createPlaygroundFile = useCallback((name: string, folder: string) => {
    const clean = name.trim() || 'scratch.cpp'
    const ext = clean.split('.').pop()?.toLowerCase()
    const lang: WorkspaceFile['lang'] = ext === 'md' ? 'md' : ext === 'txt' ? 'txt' : ext === 'h' ? 'h' : 'cpp'
    setState((s) => ({
      ...s,
      playgroundFiles: [
        ...s.playgroundFiles,
        { id: stampId('pg'), name: clean, folder, lang, content: lang === 'md' ? `# ${clean}\n` : `// ${clean}\n` },
      ],
      playgroundFolders: folder && !s.playgroundFolders.includes(folder) ? [...s.playgroundFolders, folder] : s.playgroundFolders,
      actionHistory: pushAction(s.actionHistory, `新建演草文件 ${clean}`, '/playground'),
    }))
  }, [])

  const updatePlaygroundFile = useCallback((fileId: string, content: string) => {
    pulseSaving()
    setState((s) => {
      const target = s.playgroundFiles.find((f) => f.id === fileId)
      if (target && target.content === content) return s
      return {
        ...s,
        playgroundFiles: s.playgroundFiles.map((f) => (f.id === fileId ? { ...f, content } : f)),
      }
    })
  }, [pulseSaving])

  const renamePlaygroundFile = useCallback((fileId: string, name: string) => {
    const clean = name.trim()
    if (!clean) return
    setState((s) => ({ ...s, playgroundFiles: s.playgroundFiles.map((f) => (f.id === fileId ? { ...f, name: clean } : f)) }))
  }, [])

  const deletePlaygroundFile = useCallback((fileId: string) => {
    setState((s) => {
      if (s.playgroundFiles.length <= 1) return s
      return { ...s, playgroundFiles: s.playgroundFiles.filter((f) => f.id !== fileId) }
    })
  }, [])

  const createPlaygroundFolder = useCallback((name: string) => {
    const clean = name.trim()
    if (!clean) return
    setState((s) => ({ ...s, playgroundFolders: s.playgroundFolders.includes(clean) ? s.playgroundFolders : [...s.playgroundFolders, clean] }))
  }, [])

  const savePlaygroundVersion = useCallback((fileId: string) => {
    pulseSaving()
    setState((s) => {
      const file = s.playgroundFiles.find((f) => f.id === fileId)
      if (!file) return s
      const now = new Date()
      const savedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      return {
        ...s,
        playgroundVersions: [
          { id: stampId('pgv'), fileId, fileName: file.name, savedAt, note: '手动保存', content: file.content },
          ...s.playgroundVersions.slice(0, 19),
        ],
        actionHistory: pushAction(s.actionHistory, `保存演草 ${file.name}`, '/playground'),
      }
    })
  }, [pulseSaving])

  const exportAllJson = useCallback(() => JSON.stringify(stateRef.current, null, 2), [])

  const importAllJson = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<PersistedState>
      if (!Array.isArray(parsed.problems) || !parsed.problems.length) return false
      const def = getDefaultState()
      setState(repairPersistedState(parsed, def))
      return true
    } catch {
      return false
    }
  }, [])

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    const fresh = getDefaultState()
    setState(fresh)
    setLastRun(null)
  }, [])

  const value = useMemo<StoreValue>(
    () => ({
      ...state,
      activeProblem,
      activeBoard,
      lastRun,
      saving,
      selectProblem,
      setActiveFileId,
      setShowCanvas,
      setShowDebug,
      setShowAi,
      updateFileContent,
      createFile,
      renameFile,
      deleteFile,
      createFolder,
      saveVersionSnapshot,
      restoreVersion,
      toggleBreakpoint,
      toggleBreakpointEnabled,
      updateBreakpointCondition,
      updateCompilerConfig,
      updateStdin,
      runProblemWithBackend,
      addTestCase,
      deleteTestCase,
      setActiveBoard,
      createBoard,
      duplicateBoard,
      deleteBoard,
      saveBoardSnapshot,
      restoreBoardSnapshot,
      updateBoardContent,
      addProblem,
      updateProblem,
      deleteProblem,
      toggleProblemStar,
      updateProblemStatus,
      addSolution,
      addCollection,
      addNote,
      updateNote,
      deleteNote,
      toggleNoteStar,
      addTask,
      toggleTask,
      deleteTask,
      addTemplate,
      deleteTemplate,
      setDailySummary,
      updatePrefs,
      createPlaygroundFile,
      updatePlaygroundFile,
      renamePlaygroundFile,
      deletePlaygroundFile,
      createPlaygroundFolder,
      savePlaygroundVersion,
      exportAllJson,
      importAllJson,
      resetDemo,
    }),
    [
      state,
      activeProblem,
      activeBoard,
      lastRun,
      saving,
      selectProblem,
      setActiveFileId,
      setShowCanvas,
      setShowDebug,
      setShowAi,
      updateFileContent,
      createFile,
      renameFile,
      deleteFile,
      createFolder,
      saveVersionSnapshot,
      restoreVersion,
      toggleBreakpoint,
      toggleBreakpointEnabled,
      updateBreakpointCondition,
      updateCompilerConfig,
      updateStdin,
      runProblemWithBackend,
      addTestCase,
      deleteTestCase,
      setActiveBoard,
      createBoard,
      duplicateBoard,
      deleteBoard,
      saveBoardSnapshot,
      restoreBoardSnapshot,
      updateBoardContent,
      addProblem,
      updateProblem,
      deleteProblem,
      toggleProblemStar,
      updateProblemStatus,
      addSolution,
      addCollection,
      addNote,
      updateNote,
      deleteNote,
      toggleNoteStar,
      addTask,
      toggleTask,
      deleteTask,
      addTemplate,
      deleteTemplate,
      setDailySummary,
      updatePrefs,
      createPlaygroundFile,
      updatePlaygroundFile,
      renamePlaygroundFile,
      deletePlaygroundFile,
      createPlaygroundFolder,
      savePlaygroundVersion,
      exportAllJson,
      importAllJson,
      resetDemo,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
