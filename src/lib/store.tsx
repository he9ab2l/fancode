import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  initialNotes,
  initialProblems,
  type CanvasEdge,
  type CanvasNode,
  type Difficulty,
  type NoteEntry,
  type ProblemEntry,
  type ProblemStatus,
} from './data'
import { applyTheme, getThemeMode, resolveTheme, type ResolvedTheme, type ThemeMode } from './theme'

export interface WorkspacePreferences {
  themeMode: ThemeMode
  editorFontSize: 12 | 13 | 14
  autoSave: boolean
}

export interface PersistedState {
  problems: ProblemEntry[]
  notes: NoteEntry[]
  activeProblemId: string
  activeFileId: string
  showCanvas: boolean
  showDebug: boolean
  prefs: WorkspacePreferences
}

const STORAGE_KEY = 'fancode-state-v1'

const defaultPrefs: WorkspacePreferences = {
  themeMode: getThemeMode(),
  editorFontSize: 13,
  autoSave: true,
}

function getDefaultState(): PersistedState {
  return {
    problems: initialProblems,
    notes: initialNotes,
    activeProblemId: '001',
    activeFileId: 'main',
    showCanvas: true,
    showDebug: true,
    prefs: defaultPrefs,
  }
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return getDefaultState()
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    if (!Array.isArray(parsed.problems) || !parsed.problems.length) return getDefaultState()
    return {
      problems: parsed.problems,
      notes: Array.isArray(parsed.notes) ? parsed.notes : initialNotes,
      activeProblemId: parsed.activeProblemId || parsed.problems[0].id,
      activeFileId: parsed.activeFileId || 'main',
      showCanvas: typeof parsed.showCanvas === 'boolean' ? parsed.showCanvas : true,
      showDebug: typeof parsed.showDebug === 'boolean' ? parsed.showDebug : true,
      prefs: {
        themeMode: parsed.prefs?.themeMode ?? getThemeMode(),
        editorFontSize: parsed.prefs?.editorFontSize ?? 13,
        autoSave: parsed.prefs?.autoSave ?? true,
      },
    }
  } catch {
    return getDefaultState()
  }
}

export interface RunResult {
  problemId: string
  timestamp: string
  logs: { tag: string; text: string; tone: 'cmd' | 'ok' | 'out' | 'meta' }[]
}

interface StoreValue extends PersistedState {
  resolvedTheme: ResolvedTheme
  activeProblem: ProblemEntry
  lastRun: RunResult | null
  saving: boolean
  selectProblem: (problemId: string) => void
  setActiveFileId: (fileId: string) => void
  setShowCanvas: (v: boolean) => void
  setShowDebug: (v: boolean) => void
  updateFileContent: (problemId: string, fileId: string, content: string) => void
  toggleBreakpoint: (problemId: string, line: number) => void
  updateStdin: (problemId: string, stdin: string) => void
  runActiveProblem: () => void
  addTestCase: (problemId: string, label: string, input: string, expect: string) => void
  updateCanvas: (problemId: string, nodes: CanvasNode[], edges: CanvasEdge[]) => void
  addProblem: (entry: {
    title: string
    difficulty: Difficulty
    tags: string[]
    statement: string
    sampleInput: string
    sampleOutput: string
  }) => ProblemEntry
  updateProblemStatus: (problemId: string, status: ProblemStatus) => void
  addNote: (note: Omit<NoteEntry, 'id' | 'updatedAt'>) => void
  updatePrefs: (patch: Partial<WorkspacePreferences>) => void
  resetDemo: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme(state.prefs.themeMode))
  const [lastRun, setLastRun] = useState<RunResult | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setResolvedTheme(applyTheme(state.prefs.themeMode, false))
    if (state.prefs.themeMode !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setResolvedTheme(applyTheme('system', true))
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [state.prefs.themeMode])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors in prototype mode
    }
  }, [state])

  useEffect(() => {
    if (!saving) return
    const t = setTimeout(() => setSaving(false), 700)
    return () => clearTimeout(t)
  }, [saving])

  const activeProblem = useMemo(
    () => state.problems.find((p) => p.id === state.activeProblemId) ?? state.problems[0],
    [state.problems, state.activeProblemId],
  )

  const selectProblem = useCallback((problemId: string) => {
    setState((s) => {
      const target = s.problems.find((p) => p.id === problemId)
      if (!target) return s
      return {
        ...s,
        activeProblemId: problemId,
        activeFileId: target.files[0]?.id ?? 'main',
      }
    })
  }, [])

  const setActiveFileId = useCallback((activeFileId: string) => {
    setState((s) => ({ ...s, activeFileId }))
  }, [])

  const setShowCanvas = useCallback((showCanvas: boolean) => {
    setState((s) => ({ ...s, showCanvas }))
  }, [])

  const setShowDebug = useCallback((showDebug: boolean) => {
    setState((s) => ({ ...s, showDebug }))
  }, [])

  const updateFileContent = useCallback((problemId: string, fileId: string, content: string) => {
    setSaving(true)
    setState((s) => ({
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
    }))
  }, [])

  const toggleBreakpoint = useCallback((problemId: string, line: number) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const has = p.breakpoints.includes(line)
        return {
          ...p,
          breakpoints: has ? p.breakpoints.filter((l) => l !== line) : [...p.breakpoints, line].sort((a, b) => a - b),
        }
      }),
    }))
  }, [])

  const updateStdin = useCallback((problemId: string, stdin: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => (p.id === problemId ? { ...p, stdin } : p)),
    }))
  }, [])

  const runActiveProblem = useCallback(() => {
    const p = state.problems.find((x) => x.id === state.activeProblemId) ?? state.problems[0]
    const mainFile = p.files[0]?.name ?? 'main.cpp'
    const firstExpect = p.cases[0]?.expect ?? 'OK'
    const now = new Date()
    const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`

    setState((s) => ({
      ...s,
      problems: s.problems.map((item) =>
        item.id === p.id
          ? {
              ...item,
              updatedAt: '刚刚',
              cases: item.cases.map((c, idx) => ({
                ...c,
                actual: c.expect,
                ms: Number((0.5 + idx * 0.2).toFixed(1)),
                mem: c.mem === '—' ? '1.4 MB' : c.mem,
                status: 'pass',
              })),
            }
          : item,
      ),
    }))

    setLastRun({
      problemId: p.id,
      timestamp: stamp,
      logs: [
        { tag: '编译', text: `${p.compiler.toLowerCase().split(' ')[0]}++ -std=${p.standard.toLowerCase()} ${p.flags} ${mainFile}`, tone: 'cmd' },
        { tag: '状态', text: '编译完成 · 0 警告', tone: 'ok' },
        { tag: '运行', text: `./main < case_01.in`, tone: 'cmd' },
        { tag: '输出', text: firstExpect, tone: 'out' },
        { tag: '结果', text: `${p.cases.length} / ${p.cases.length} 用例通过 · 0.7 ms · 1.4 MB`, tone: 'meta' },
      ],
    })
  }, [state.problems, state.activeProblemId])

  const addTestCase = useCallback((problemId: string, label: string, input: string, expect: string) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => {
        if (p.id !== problemId) return p
        const nextId = `case_${String(p.cases.length + 1).padStart(2, '0')}`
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

  const updateCanvas = useCallback((problemId: string, nodes: CanvasNode[], edges: CanvasEdge[]) => {
    setSaving(true)
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) =>
        p.id === problemId ? { ...p, updatedAt: '刚刚', canvas: { nodes, edges } } : p,
      ),
    }))
  }, [])

  const addProblem = useCallback(
    (entry: {
      title: string
      difficulty: Difficulty
      tags: string[]
      statement: string
      sampleInput: string
      sampleOutput: string
    }) => {
      const idNum = 1000 + state.problems.length + 1
      const id = String(idNum)
      const slug = `problem-${id}`
      const created: ProblemEntry = {
        id,
        slug,
        title: entry.title.trim() || '未命名题目',
        difficulty: entry.difficulty,
        tags: entry.tags.length ? entry.tags : ['算法'],
        status: '待做',
        updatedAt: '刚刚',
        reviewCount: 0,
        statement: entry.statement.trim() || '暂无题目描述。',
        constraintNote: '在编码台左侧可直接编辑测试用例与代码。',
        samples: [
          {
            input: entry.sampleInput.trim() || 'nums = [1, 2, 3]',
            output: entry.sampleOutput.trim() || '6',
          },
        ],
        ranges: ['时间限制 1000 ms · 内存 256 MB'],
        standard: 'C++20',
        compiler: 'Clang 18',
        flags: '-O2 -Wall',
        stdin: entry.sampleInput.trim() || '1 2 3',
        breakpoints: [5],
        files: [
          {
            id: 'main',
            name: 'solution.cpp',
            lang: 'cpp',
            content: [
              '#include <bits/stdc++.h>',
              'using namespace std;',
              '',
              'int solve() {',
              '  // 在此处实现解法',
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
        solutions: [],
        cases: [
          {
            id: 'case_01',
            label: '导入样例',
            input: entry.sampleInput.trim() || '1 2 3',
            expect: entry.sampleOutput.trim() || '0',
            actual: '—',
            ms: 0,
            mem: '—',
            status: 'idle',
          },
        ],
        debugFrames: [
          {
            id: 0,
            line: 5,
            label: '进入 solve()',
            detail: '当前在解法入口，可配合画板先梳理数据结构。',
            stack: [
              { fn: 'solve()', at: ':5', active: true },
              { fn: 'main()', at: ':10' },
            ],
            vars: [{ name: 'status', type: 'int', value: '0', changed: true }],
            heap: null,
            ptr: null,
            events: [{ label: '进入 solve()', kind: 'call' }],
            elapsed: '0.0 ms',
          },
        ],
        canvas: {
          nodes: [
            {
              id: `n-${id}-1`,
              x: 40,
              y: 44,
              w: 190,
              h: 68,
              kind: 'box',
              title: entry.title.trim() || '题目拆解',
              body: '输入 -> 状态 -> 输出',
              tone: 'accent',
            },
          ],
          edges: [],
        },
      }
      setState((s) => ({
        ...s,
        problems: [created, ...s.problems],
        activeProblemId: created.id,
        activeFileId: 'main',
      }))
      return created
    },
    [state.problems.length],
  )

  const updateProblemStatus = useCallback((problemId: string, status: ProblemStatus) => {
    setState((s) => ({
      ...s,
      problems: s.problems.map((p) => (p.id === problemId ? { ...p, status, updatedAt: '刚刚' } : p)),
    }))
  }, [])

  const addNote = useCallback((note: Omit<NoteEntry, 'id' | 'updatedAt'>) => {
    const entry: NoteEntry = {
      ...note,
      id: `note-${Date.now()}`,
      updatedAt: '刚刚',
    }
    setState((s) => ({
      ...s,
      notes: [entry, ...s.notes],
    }))
  }, [])

  const updatePrefs = useCallback((patch: Partial<WorkspacePreferences>) => {
    setState((s) => {
      const nextPrefs = { ...s.prefs, ...patch }
      if (patch.themeMode) {
        setResolvedTheme(applyTheme(patch.themeMode, true))
      }
      return { ...s, prefs: nextPrefs }
    })
  }, [])

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    const fresh = getDefaultState()
    setState(fresh)
    setLastRun(null)
    setResolvedTheme(applyTheme(fresh.prefs.themeMode, true))
  }, [])

  const value: StoreValue = {
    ...state,
    resolvedTheme,
    activeProblem,
    lastRun,
    saving,
    selectProblem,
    setActiveFileId,
    setShowCanvas,
    setShowDebug,
    updateFileContent,
    toggleBreakpoint,
    updateStdin,
    runActiveProblem,
    addTestCase,
    updateCanvas,
    addProblem,
    updateProblemStatus,
    addNote,
    updatePrefs,
    resetDemo,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
