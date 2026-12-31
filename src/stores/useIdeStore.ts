import { create } from 'zustand'
import { indexedDbWorkspaceRepository } from '../lib/idb-storage'
import { createInitialWorkspace } from '../lib/seed-ide'
import { fetchCloudWorkspace, isCloudSyncReady, pushCloudWorkspace } from '../services/cloud-sync'
import { executeCode } from '../services/execution'
import type { ExecuteResponse } from '../services/types'
import {
  detectLanguageFromFilename,
  type CodeTemplate,
  type Difficulty,
  type IdeTab,
  type IdeTabKind,
  type LanguageId,
  type NoteItem,
  type ProblemItem,
  type ProblemStatus,
  type ProjectFile,
  type RunRecord,
  type SidebarView,
  type SyntaxDiagnostic,
  type TestCaseItem,
  type WhiteboardItem,
  type WorkspaceSnapshot,
} from '../types/ide'
import { useConfigStore } from './useConfigStore'

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function makeTabId(kind: IdeTabKind, refId: string): string {
  return `tab-${kind}-${refId}`
}

export interface IdeStoreState extends WorkspaceSnapshot {
  hydrated: boolean
  saving: boolean
  cloudSyncState: 'local' | 'syncing' | 'synced' | 'error'
  cloudSyncMessage: string
  // Transient UI panels (default collapsed for Winc restraint)
  runnerOpen: boolean
  aiOpen: boolean
  settingsOpen: boolean
  paletteOpen: boolean
  running: boolean
  stdinDraft: string
  lastRun: ExecuteResponse | null
  diagnosticsByTarget: Record<string, SyntaxDiagnostic[]>
  cursorLine: number

  // Lifecycle & persistence
  hydrate: () => Promise<void>
  syncFromCloud: () => Promise<{ ok: boolean; message: string }>
  exportWorkspaceJson: () => string
  importWorkspaceJson: (raw: string) => { ok: boolean; error?: string }
  resetWorkspace: () => Promise<void>

  // UI shell controls
  setSidebarView: (view: SidebarView) => void
  setRunnerOpen: (open: boolean) => void
  setAiOpen: (open: boolean) => void
  setSettingsOpen: (open: boolean) => void
  setPaletteOpen: (open: boolean) => void
  setStdinDraft: (stdin: string) => void
  setCursorLine: (line: number) => void

  // Tabs & split pane
  openTab: (kind: IdeTabKind, refId: string) => void
  closeTab: (tabId: string) => void
  setActiveTab: (tabId: string) => void
  toggleSplitTab: (tabId: string | null) => void

  // Files & folders
  createFolder: (name: string) => void
  createFile: (name: string, folder?: string, content?: string) => ProjectFile
  updateFileContent: (fileId: string, content: string) => void
  renameFile: (fileId: string, nextName: string) => void
  deleteFile: (fileId: string) => void

  // Problems
  createProblem: (input: {
    title: string
    difficulty?: Difficulty
    source?: string
    tags?: string[]
    statement?: string
    language?: LanguageId
    solutionCode?: string
    sampleInput?: string
    sampleOutput?: string
  }) => ProblemItem
  updateProblem: (problemId: string, patch: Partial<ProblemItem>) => void
  deleteProblem: (problemId: string) => void
  addTestCase: (problemId: string, input: string, expect: string, name?: string) => void
  deleteTestCase: (problemId: string, caseId: string) => void

  // Notes & Whiteboards & Templates
  createNote: (title?: string, folder?: string, content?: string) => NoteItem
  updateNote: (noteId: string, patch: Partial<NoteItem>) => void
  deleteNote: (noteId: string) => void
  createWhiteboard: (title?: string, problemId?: string) => WhiteboardItem
  updateWhiteboardScene: (boardId: string, sceneData: string) => void
  deleteWhiteboard: (boardId: string) => void
  createTemplate: (tpl: Omit<CodeTemplate, 'id'>) => CodeTemplate
  deleteTemplate: (templateId: string) => void
  insertTemplateIntoActive: (templateId: string) => boolean

  // Execution
  runActiveCode: (options?: { singleCaseId?: string; stdin?: string }) => Promise<ExecuteResponse | null>
}

function extractSnapshot(s: IdeStoreState): WorkspaceSnapshot {
  return {
    version: 3,
    folders: s.folders,
    files: s.files,
    problems: s.problems,
    notes: s.notes,
    whiteboards: s.whiteboards,
    templates: s.templates,
    runHistory: s.runHistory,
    openTabs: s.openTabs,
    activeTabId: s.activeTabId,
    splitTabId: s.splitTabId,
    sidebarView: s.sidebarView,
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null
let pendingSnapshot: WorkspaceSnapshot | null = null

function schedulePersist(state: IdeStoreState) {
  pendingSnapshot = extractSnapshot(state)
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    const snap = pendingSnapshot
    pendingSnapshot = null
    persistTimer = null
    if (!snap) return
    void indexedDbWorkspaceRepository.save(snap).finally(() => {
      useIdeStore.setState({ saving: false })
    })

    const backend = useConfigStore.getState().config.backend
    if (isCloudSyncReady(backend)) {
      if (cloudSyncTimer) clearTimeout(cloudSyncTimer)
      useIdeStore.setState({ cloudSyncState: 'syncing', cloudSyncMessage: '云端同步中…' })
      cloudSyncTimer = setTimeout(() => {
        cloudSyncTimer = null
        void pushCloudWorkspace(snap, useConfigStore.getState().config.backend).then((res) => {
          useIdeStore.setState({
            cloudSyncState: res.ok ? 'synced' : 'error',
            cloudSyncMessage: res.ok ? '云端已同步' : res.error ?? '同步失败',
          })
        })
      }, 650)
    }
  }, 280)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (pendingSnapshot) {
      if (persistTimer) clearTimeout(persistTimer)
      persistTimer = null
      void indexedDbWorkspaceRepository.save(pendingSnapshot)
      pendingSnapshot = null
    }
  })
}

const initial = createInitialWorkspace()

export const useIdeStore = create<IdeStoreState>()((set, get) => {
  const commit = (updater: (s: IdeStoreState) => Partial<IdeStoreState>) => {
    set((s) => {
      const next = { ...s, ...updater(s), saving: true }
      schedulePersist(next)
      return next
    })
  }

  return {
    ...initial,
    hydrated: false,
    saving: false,
    cloudSyncState: 'local',
    cloudSyncMessage: '',
    runnerOpen: false,
    aiOpen: false,
    settingsOpen: false,
    paletteOpen: false,
    running: false,
    stdinDraft: '',
    lastRun: null,
    diagnosticsByTarget: {},
    cursorLine: 1,

    hydrate: async () => {
      const saved = await indexedDbWorkspaceRepository.load()
      if (saved) {
        set({ ...saved, hydrated: true })
      } else {
        set({ hydrated: true })
      }
      const backend = useConfigStore.getState().config.backend
      if (isCloudSyncReady(backend)) {
        void get().syncFromCloud()
      }
    },

    syncFromCloud: async () => {
      const backend = useConfigStore.getState().config.backend
      if (!isCloudSyncReady(backend)) {
        set({ cloudSyncState: 'local', cloudSyncMessage: '未配置云端令牌' })
        return { ok: false, message: '请先填写访问令牌' }
      }
      set({ cloudSyncState: 'syncing', cloudSyncMessage: '正在拉取云端数据…' })
      const res = await fetchCloudWorkspace(backend)
      if (!res.ok) {
        set({ cloudSyncState: 'error', cloudSyncMessage: res.error ?? '云端同步失败' })
        return { ok: false, message: res.error ?? '云端同步失败' }
      }
      if (res.snapshot) {
        set({ ...res.snapshot, cloudSyncState: 'synced', cloudSyncMessage: '云端已同步' })
        await indexedDbWorkspaceRepository.save(res.snapshot)
        return { ok: true, message: '已从云端恢复最新工作区' }
      }
      // Server empty: initialize server with local snapshot
      const pushed = await pushCloudWorkspace(extractSnapshot(get()), backend)
      set({
        cloudSyncState: pushed.ok ? 'synced' : 'error',
        cloudSyncMessage: pushed.ok ? '云端已同步' : pushed.error ?? '同步失败',
      })
      return {
        ok: pushed.ok,
        message: pushed.ok ? '已将当前工作区初始化至云端' : pushed.error ?? '同步失败',
      }
    },

    exportWorkspaceJson: () => JSON.stringify(extractSnapshot(get()), null, 2),

    importWorkspaceJson: (raw) => {
      try {
        const parsed = JSON.parse(raw) as Partial<WorkspaceSnapshot>
        if (!parsed || parsed.version !== 3 || !Array.isArray(parsed.files) || !Array.isArray(parsed.problems)) {
          return { ok: false, error: '无效的 FanCode v3 备份文件格式' }
        }
        const merged: WorkspaceSnapshot = {
          ...createInitialWorkspace(),
          ...parsed,
          version: 3,
        }
        set({ ...merged, saving: true })
        schedulePersist(get())
        return { ok: true }
      } catch {
        return { ok: false, error: 'JSON 解析失败' }
      }
    },

    resetWorkspace: async () => {
      await indexedDbWorkspaceRepository.clear()
      const fresh = createInitialWorkspace()
      set({ ...fresh, lastRun: null, diagnosticsByTarget: {}, saving: false })
    },

    setSidebarView: (view) => commit(() => ({ sidebarView: view })),
    setRunnerOpen: (open) => set({ runnerOpen: open }),
    setAiOpen: (open) => set({ aiOpen: open }),
    setSettingsOpen: (open) => set({ settingsOpen: open }),
    setPaletteOpen: (open) => set({ paletteOpen: open }),
    setStdinDraft: (stdin) => set({ stdinDraft: stdin }),
    setCursorLine: (line) => set({ cursorLine: line }),

    openTab: (kind, refId) =>
      commit((s) => {
        const id = makeTabId(kind, refId)
        const exists = s.openTabs.some((t) => t.id === id)
        const openTabs: IdeTab[] = exists ? s.openTabs : [...s.openTabs, { id, kind, refId }]
        return { openTabs, activeTabId: id }
      }),

    closeTab: (tabId) =>
      commit((s) => {
        const idx = s.openTabs.findIndex((t) => t.id === tabId)
        if (idx === -1) return {}
        const openTabs = s.openTabs.filter((t) => t.id !== tabId)
        let activeTabId = s.activeTabId
        if (activeTabId === tabId) {
          activeTabId = openTabs[Math.max(0, idx - 1)]?.id ?? openTabs[0]?.id ?? null
        }
        const splitTabId = s.splitTabId === tabId ? null : s.splitTabId
        return { openTabs, activeTabId, splitTabId }
      }),

    setActiveTab: (tabId) => commit(() => ({ activeTabId: tabId })),

    toggleSplitTab: (tabId) =>
      commit((s) => ({
        splitTabId: s.splitTabId === tabId ? null : tabId,
      })),

    createFolder: (name) => {
      const clean = name.trim().replace(/^\/+|\/+$/g, '')
      if (!clean) return
      commit((s) => (s.folders.includes(clean) ? {} : { folders: [...s.folders, clean] }))
    },

    createFile: (name, folder = '', content = '') => {
      const cleanName = name.trim() || 'untitled.cpp'
      const lang = detectLanguageFromFilename(cleanName)
      const file: ProjectFile = {
        id: makeId('file'),
        name: cleanName,
        folder: folder.trim(),
        language: lang,
        content,
        updatedAt: todayStr(),
      }
      commit((s) => {
        const folders =
          file.folder && !s.folders.includes(file.folder) ? [...s.folders, file.folder] : s.folders
        const tabId = makeTabId('file', file.id)
        return {
          folders,
          files: [...s.files, file],
          openTabs: [...s.openTabs, { id: tabId, kind: 'file', refId: file.id }],
          activeTabId: tabId,
        }
      })
      return file
    },

    updateFileContent: (fileId, content) =>
      commit((s) => ({
        files: s.files.map((f) => (f.id === fileId ? { ...f, content, updatedAt: todayStr() } : f)),
      })),

    renameFile: (fileId, nextName) => {
      const clean = nextName.trim()
      if (!clean) return
      const lang = detectLanguageFromFilename(clean)
      commit((s) => ({
        files: s.files.map((f) =>
          f.id === fileId ? { ...f, name: clean, language: lang, updatedAt: todayStr() } : f,
        ),
      }))
    },

    deleteFile: (fileId) =>
      commit((s) => {
        const tabId = makeTabId('file', fileId)
        const openTabs = s.openTabs.filter((t) => t.id !== tabId)
        const activeTabId = s.activeTabId === tabId ? (openTabs[0]?.id ?? null) : s.activeTabId
        return {
          files: s.files.filter((f) => f.id !== fileId),
          openTabs,
          activeTabId,
          splitTabId: s.splitTabId === tabId ? null : s.splitTabId,
        }
      }),

    createProblem: (input) => {
      const nextCode = String(get().problems.length + 1)
      const lang = input.language ?? 'cpp'
      const defaultCode =
        lang === 'python'
          ? 'import sys\n\ndef solve() -> None:\n    data = sys.stdin.read().strip()\n    print(data)\n\nif __name__ == "__main__":\n    solve()\n'
          : '#include <iostream>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    return 0;\n}\n'
      const cases: TestCaseItem[] =
        input.sampleInput || input.sampleOutput
          ? [
              {
                id: makeId('case'),
                name: '样例 1',
                input: input.sampleInput ?? '',
                expect: input.sampleOutput ?? '',
                status: 'idle',
              },
            ]
          : []
      const prob: ProblemItem = {
        id: makeId('prob'),
        code: nextCode,
        title: input.title.trim() || '未命名题目',
        difficulty: input.difficulty ?? '中等',
        status: '未开始',
        tags: input.tags?.length ? input.tags : ['算法'],
        source: input.source?.trim() || '自定义',
        statement: input.statement?.trim() || '在这里记录题目描述、约束条件与思路要点。',
        language: lang,
        solutionCode: input.solutionCode ?? defaultCode,
        cases,
        updatedAt: todayStr(),
      }
      commit((s) => {
        const tabId = makeTabId('problem', prob.id)
        return {
          problems: [prob, ...s.problems],
          openTabs: [...s.openTabs, { id: tabId, kind: 'problem', refId: prob.id }],
          activeTabId: tabId,
        }
      })
      return prob
    },

    updateProblem: (problemId, patch) =>
      commit((s) => ({
        problems: s.problems.map((p) =>
          p.id === problemId ? { ...p, ...patch, updatedAt: todayStr() } : p,
        ),
      })),

    deleteProblem: (problemId) =>
      commit((s) => {
        const tabId = makeTabId('problem', problemId)
        const openTabs = s.openTabs.filter((t) => t.id !== tabId)
        const activeTabId = s.activeTabId === tabId ? (openTabs[0]?.id ?? null) : s.activeTabId
        return {
          problems: s.problems.filter((p) => p.id !== problemId),
          openTabs,
          activeTabId,
          splitTabId: s.splitTabId === tabId ? null : s.splitTabId,
        }
      }),

    addTestCase: (problemId, input, expect, name) =>
      commit((s) => ({
        problems: s.problems.map((p) => {
          if (p.id !== problemId) return p
          const nextCase: TestCaseItem = {
            id: makeId('case'),
            name: name?.trim() || `样例 ${p.cases.length + 1}`,
            input,
            expect,
            status: 'idle',
          }
          return { ...p, cases: [...p.cases, nextCase], updatedAt: todayStr() }
        }),
      })),

    deleteTestCase: (problemId, caseId) =>
      commit((s) => ({
        problems: s.problems.map((p) =>
          p.id === problemId ? { ...p, cases: p.cases.filter((c) => c.id !== caseId) } : p,
        ),
      })),

    createNote: (title = '新建笔记', folder = '学习笔记', content = '# 新建笔记\n\n') => {
      const note: NoteItem = {
        id: makeId('note'),
        title: title.trim() || '新建笔记',
        folder: folder.trim() || '学习笔记',
        tags: [],
        content,
        updatedAt: todayStr(),
      }
      commit((s) => {
        const tabId = makeTabId('note', note.id)
        return {
          notes: [note, ...s.notes],
          openTabs: [...s.openTabs, { id: tabId, kind: 'note', refId: note.id }],
          activeTabId: tabId,
        }
      })
      return note
    },

    updateNote: (noteId, patch) =>
      commit((s) => ({
        notes: s.notes.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: todayStr() } : n)),
      })),

    deleteNote: (noteId) =>
      commit((s) => {
        const tabId = makeTabId('note', noteId)
        const openTabs = s.openTabs.filter((t) => t.id !== tabId)
        const activeTabId = s.activeTabId === tabId ? (openTabs[0]?.id ?? null) : s.activeTabId
        return {
          notes: s.notes.filter((n) => n.id !== noteId),
          openTabs,
          activeTabId,
          splitTabId: s.splitTabId === tabId ? null : s.splitTabId,
        }
      }),

    createWhiteboard: (title = '新思维白板', problemId) => {
      const wb: WhiteboardItem = {
        id: makeId('wb'),
        title: title.trim() || '新思维白板',
        problemId,
        sceneData: '',
        updatedAt: todayStr(),
      }
      commit((s) => {
        const tabId = makeTabId('whiteboard', wb.id)
        return {
          whiteboards: [wb, ...s.whiteboards],
          openTabs: [...s.openTabs, { id: tabId, kind: 'whiteboard', refId: wb.id }],
          activeTabId: tabId,
        }
      })
      return wb
    },

    updateWhiteboardScene: (boardId, sceneData) =>
      commit((s) => ({
        whiteboards: s.whiteboards.map((w) =>
          w.id === boardId ? { ...w, sceneData, updatedAt: todayStr() } : w,
        ),
      })),

    deleteWhiteboard: (boardId) =>
      commit((s) => {
        const tabId = makeTabId('whiteboard', boardId)
        const openTabs = s.openTabs.filter((t) => t.id !== tabId)
        const activeTabId = s.activeTabId === tabId ? (openTabs[0]?.id ?? null) : s.activeTabId
        return {
          whiteboards: s.whiteboards.filter((w) => w.id !== boardId),
          openTabs,
          activeTabId,
          splitTabId: s.splitTabId === tabId ? null : s.splitTabId,
        }
      }),

    createTemplate: (tpl) => {
      const item: CodeTemplate = { ...tpl, id: makeId('tpl') }
      commit((s) => ({ templates: [item, ...s.templates] }))
      return item
    },

    deleteTemplate: (templateId) =>
      commit((s) => ({ templates: s.templates.filter((t) => t.id !== templateId) })),

    insertTemplateIntoActive: (templateId) => {
      const s = get()
      const tpl = s.templates.find((t) => t.id === templateId)
      const tab = s.openTabs.find((t) => t.id === s.activeTabId)
      if (!tpl || !tab) return false
      if (tab.kind === 'file') {
        const f = s.files.find((x) => x.id === tab.refId)
        if (!f) return false
        get().updateFileContent(f.id, f.content ? `${f.content}\n\n${tpl.code}` : tpl.code)
        return true
      }
      if (tab.kind === 'problem') {
        const p = s.problems.find((x) => x.id === tab.refId)
        if (!p) return false
        get().updateProblem(p.id, {
          solutionCode: p.solutionCode ? `${p.solutionCode}\n\n${tpl.code}` : tpl.code,
        })
        return true
      }
      return false
    },

    runActiveCode: async (options) => {
      const s = get()
      const activeTab = s.openTabs.find((t) => t.id === s.activeTabId)
      if (!activeTab || (activeTab.kind !== 'file' && activeTab.kind !== 'problem')) return null

      const backend = useConfigStore.getState().config.backend
      set({ running: true, runnerOpen: true })

      try {
        if (activeTab.kind === 'problem') {
          const prob = s.problems.find((p) => p.id === activeTab.refId)
          if (!prob) return null
          const res = await executeCode(
            {
              problemId: prob.id,
              code: prob.solutionCode,
              entryFile: prob.language === 'cpp' ? 'main.cpp' : `main.${prob.language}`,
              language: prob.language === 'cpp' ? 'c++20' : prob.language,
              compiler: 'g++',
              flags: '-O2 -Wall',
              timeLimitMs: 2000,
              memLimitMb: 256,
              stdin: options?.stdin ?? s.stdinDraft,
              cases: prob.cases,
              singleCaseId: options?.singleCaseId,
            },
            backend,
          )

          const caseMap = new Map(res.caseResults.map((r) => [r.caseId, r]))
          const nextCases = prob.cases.map((c) => {
            const matched = caseMap.get(c.id)
            return matched
              ? { ...c, status: matched.status, actual: matched.actual, ms: matched.ms }
              : c
          })
          let nextStatus: ProblemStatus = prob.status
          if (res.verified && res.compileOk && res.total > 0 && res.passed === res.total) {
            nextStatus = '已完成'
          } else if (prob.status === '未开始') {
            nextStatus = '练习中'
          }

          const record: RunRecord = {
            id: makeId('run'),
            targetId: prob.id,
            targetKind: 'problem',
            targetTitle: `#${prob.code} ${prob.title}`,
            language: prob.language,
            status: !res.compileOk
              ? 'compile-error'
              : !res.verified
                ? 'preview'
                : res.passed === res.total
                  ? 'pass'
                  : 'fail',
            verified: res.verified,
            passed: res.passed,
            total: res.total,
            ms: res.ms,
            createdAt: new Date().toISOString(),
          }

          commit((cur) => ({
            problems: cur.problems.map((p) =>
              p.id === prob.id ? { ...p, cases: nextCases, status: nextStatus, updatedAt: todayStr() } : p,
            ),
            runHistory: [record, ...cur.runHistory].slice(0, 200),
          }))
          set((cur) => ({
            lastRun: res,
            diagnosticsByTarget: { ...cur.diagnosticsByTarget, [prob.id]: res.diagnostics },
          }))
          return res
        }

        const file = s.files.find((f) => f.id === activeTab.refId)
        if (!file) return null
        const res = await executeCode(
          {
            problemId: file.id,
            code: file.content,
            entryFile: file.name,
            files: s.files
              .filter((f) => f.folder === file.folder)
              .map((f) => ({ path: f.name, content: f.content })),
            language: file.language === 'cpp' ? 'c++20' : file.language,
            compiler: 'g++',
            flags: '-O2 -Wall',
            timeLimitMs: 2000,
            memLimitMb: 256,
            stdin: options?.stdin ?? s.stdinDraft,
            cases: [],
          },
          backend,
        )

        const record: RunRecord = {
          id: makeId('run'),
          targetId: file.id,
          targetKind: 'file',
          targetTitle: file.folder ? `${file.folder}/${file.name}` : file.name,
          language: file.language,
          status: !res.compileOk ? 'compile-error' : res.verified ? 'pass' : 'preview',
          verified: res.verified,
          passed: res.passed,
          total: res.total,
          ms: res.ms,
          createdAt: new Date().toISOString(),
        }

        commit((cur) => ({ runHistory: [record, ...cur.runHistory].slice(0, 200) }))
        set((cur) => ({
          lastRun: res,
          diagnosticsByTarget: { ...cur.diagnosticsByTarget, [file.id]: res.diagnostics },
        }))
        return res
      } finally {
        set({ running: false })
      }
    },
  }
})
