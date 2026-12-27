import { createStore, type StoreApi } from 'zustand/vanilla'
import { executeCode, resolveCompilerCommand } from '../../services/execution'
import type { ExecuteResponse } from '../../services/types'
import type { ProblemEntry, WorkspaceFile } from '../../types/domain'
import { nextProblemId, nextTestCaseId, pushAction, stampId } from '../state-ops'
import { codeTemplates } from '../templates'
import {
  extractPersistedState,
  getDefaultState,
  loadInitialState,
  repairPersistedState,
  STORAGE_KEY,
} from './persistence'
import type { NewProblemInput, PersistedState, WorkspaceStoreState } from './types'

function formatClock(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function formatClockWithSeconds(now = new Date()): string {
  return `${formatClock(now)}:${String(now.getSeconds()).padStart(2, '0')}`
}

function inferLang(name: string): WorkspaceFile['lang'] {
  const ext = name.split('.').pop()?.toLowerCase()
  if (ext === 'md') return 'md'
  if (ext === 'txt') return 'txt'
  if (ext === 'h' || ext === 'hpp') return 'h'
  return 'cpp'
}

function createProblemEntry(id: string, entry: NewProblemInput): ProblemEntry {
  const boardId = `b-${id}`
  const title = entry.title.trim() || '未命名题目'
  const sampleInput = entry.sampleInput.trim() || 'nums = [1, 2, 3]'
  const sampleOutput = entry.sampleOutput.trim() || '6'
  const tags = entry.tags.length ? entry.tags : ['算法']

  return {
    id,
    slug: `problem-${id}`,
    title,
    source: entry.source?.trim() || '手动导入',
    difficulty: entry.difficulty,
    tags,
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
    samples: [{ input: sampleInput, output: sampleOutput }],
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
    cases: [
      {
        id: 'case_01',
        label: '导入样例',
        input: sampleInput,
        expect: sampleOutput,
        actual: '—',
        ms: 0,
        mem: '—',
        status: 'idle',
      },
    ],
    runHistory: [],
    breakpoints: [{ line: 5, enabled: true, condition: '无条件', hits: 0 }],
    debugFrames: [
      {
        id: 0,
        line: 5,
        label: '进入 solve()',
        detail: '当前停在解法入口。',
        stack: [
          { fn: 'solve()', at: ':5', params: 'void', active: true },
          { fn: 'main()', at: ':10', params: 'void' },
        ],
        callGraph: [
          { fn: 'main()', note: '入口' },
          { fn: 'solve()', note: '当前帧', active: true },
        ],
        vars: [{ name: 'ans', type: 'int', value: '0', scope: 'local', changed: true }],
        heap: null,
        stackMap: [{ name: 'ans', val: '0', bytes: 4 }],
        ptr: null,
        events: [{ label: '进入 solve()', kind: 'call' }],
        viz: {
          kind: 'array',
          title: '输入序列',
          arrayItems: [
            { index: 0, val: '1', active: true },
            { index: 1, val: '2' },
            { index: 2, val: '3' },
          ],
        },
        elapsed: '0.0 ms',
      },
    ],
    activeBoardId: boardId,
    boards: [
      {
        id: boardId,
        name: '思路推演',
        updatedAt: '刚刚',
        revision: 0,
        nodes: [
          {
            id: `n-${id}-1`,
            x: 40,
            y: 44,
            w: 190,
            h: 68,
            kind: 'box',
            title,
            body: '输入 -> 状态 -> 输出',
            tone: 'accent',
          },
        ],
        edges: [],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '先从约束范围判断复杂度上限，再选择合适的辅助数据结构。',
      complexity: '待实现后分析。',
      pitfall: '留意空输入与边界极值。',
      refactorTip: '保持核心解法函数与输入输出解耦。',
      knowledgeTags: tags,
    },
  }
}

export type WorkspaceStoreApi = StoreApi<WorkspaceStoreState>

export function createWorkspaceStore(initial?: PersistedState): WorkspaceStoreApi {
  const seed = initial ?? loadInitialState()

  return createStore<WorkspaceStoreState>()((set, get) => {
    const commit = (
      updater: (s: WorkspaceStoreState) => Partial<WorkspaceStoreState> | null,
      opts?: { markSaving?: boolean },
    ) => {
      set((s) => {
        const patch = updater(s)
        if (!patch) return s
        return {
          ...patch,
          ...(opts?.markSaving ? { saving: true } : {}),
          persistedRevision: s.persistedRevision + 1,
        }
      })
    }

    const applyExecuteResult = (p: ProblemEntry, res: ExecuteResponse, singleCaseId?: string) => {
      const now = new Date()
      const stamp = formatClockWithSeconds(now)
      const isoDate = now.toISOString().slice(0, 10)
      const mainFile = p.files[0]?.name ?? 'main.cpp'
      const commandText = res.compileCommand || resolveCompilerCommand(p.compiler, p.standard, p.flags, mainFile)

      if (!res.compileOk) {
        commit((s) => ({
          actionHistory: pushAction(s.actionHistory, `编译失败 #${p.id} ${p.title}`, `/workspace/${p.id}`),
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
          lastRun: {
            problemId: p.id,
            timestamp: stamp,
            mode: res.mode,
            notice: res.notice,
            stdout: res.stdout,
            stderr: res.stderr,
            logs: [
              { tag: '编译', text: commandText, tone: 'cmd' },
              { tag: '错误', text: res.stderr || `${mainFile}:1:1: error: compilation failed`, tone: 'err' },
              { tag: '结果', text: '编译未通过 · 退出码 1', tone: 'err' },
            ],
          },
        }))
        return
      }

      const verified = res.verified !== false
      const resultMap = new Map(res.caseResults.map((r) => [r.caseId, r]))
      commit((s) => ({
        actionHistory: pushAction(
          s.actionHistory,
          verified
            ? `运行 #${p.id} ${singleCaseId ?? '全部用例'} (${res.passed}/${res.total})`
            : `本地预检 #${p.id}（未执行用例）`,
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
          const runStatus = verified
            ? res.passed === res.total
              ? ('pass' as const)
              : ('fail' as const)
            : ('skipped' as const)
          return {
            ...item,
            attempts: item.attempts + 1,
            updatedAt: '刚刚',
            status: allPass
              ? ('已完成' as const)
              : verified && item.status === '待做'
                ? ('进行中' as const)
                : item.status,
            completedAt: allPass ? (item.completedAt ?? now.toLocaleDateString('zh-CN')) : item.completedAt,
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
        lastRun: {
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
                  ? '编译完成'
                  : '静态预检通过'
                : '静态预检通过（未执行用例）',
              tone: 'ok',
            },
            ...(verified ? [{ tag: '运行', text: `./main < ${singleCaseId ?? 'all_cases'}.in`, tone: 'cmd' as const }] : []),
            ...(res.stdout ? [{ tag: '输出', text: res.stdout, tone: 'out' as const }] : []),
            ...(res.stderr ? [{ tag: '标准错误', text: res.stderr, tone: 'err' as const }] : []),
            {
              tag: '结果',
              text: verified
                ? `${res.passed} / ${res.total} 用例通过 · ${res.ms} ms · ${res.mem}`
                : '未执行用例，不计入通过率与题目进度',
              tone: verified ? (res.passed === res.total ? 'meta' : 'err') : 'meta',
            },
          ],
        },
      }))
    }

    return {
      ...seed,
      lastRun: null,
      saving: false,
      persistedRevision: 0,

      setSaving: (saving) => set({ saving }),

      selectProblem: (problemId) => {
        commit((s) => {
          const target = s.problems.find((p) => p.id === problemId)
          if (!target) return null
          return {
            activeProblemId: problemId,
            activeFileId: target.files[0]?.id ?? 'main',
            recentIds: [problemId, ...s.recentIds.filter((id) => id !== problemId)].slice(0, 8),
            actionHistory: pushAction(s.actionHistory, `打开 #${target.id} ${target.title}`, `/workspace/${target.id}`),
          }
        })
      },

      setActiveFileId: (activeFileId) => commit(() => ({ activeFileId })),
      setShowCanvas: (showCanvas) => commit(() => ({ showCanvas })),
      setShowDebug: (showDebug) => commit(() => ({ showDebug })),
      setShowAi: (showAi) => commit(() => ({ showAi })),

      updateFileContent: (problemId, fileId, content) => {
        commit(
          (s) => ({
            problems: s.problems.map((p) =>
              p.id === problemId
                ? {
                    ...p,
                    updatedAt: '刚刚',
                    files: p.files.map((f) => (f.id === fileId ? { ...f, content } : f)),
                  }
                : p,
            ),
          }),
          { markSaving: true },
        )
      },

      createFile: (problemId, name, folder) => {
        const clean = name.trim() || 'helper.cpp'
        const fileId = stampId('f')
        const lang = inferLang(clean)
        commit((s) => ({
          activeFileId: fileId,
          problems: s.problems.map((p) =>
            p.id === problemId
              ? {
                  ...p,
                  folders: folder && !p.folders.includes(folder) ? [...p.folders, folder] : p.folders,
                  files: [...p.files, { id: fileId, name: clean, folder, lang, content: lang === 'md' ? `# ${clean}\n` : `// ${clean}\n` }],
                }
              : p,
          ),
        }))
      },

      renameFile: (problemId, fileId, name) => {
        const clean = name.trim()
        if (!clean) return
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? { ...p, files: p.files.map((f) => (f.id === fileId ? { ...f, name: clean, lang: inferLang(clean) } : f)) }
              : p,
          ),
        }))
      },

      moveFile: (problemId, fileId, folder) => {
        const targetFolder = folder.trim()
        commit((s) => ({
          problems: s.problems.map((p) => {
            if (p.id !== problemId) return p
            const nextFolders =
              targetFolder && !p.folders.includes(targetFolder) ? [...p.folders, targetFolder] : p.folders
            return {
              ...p,
              folders: nextFolders,
              files: p.files.map((f) => (f.id === fileId ? { ...f, folder: targetFolder } : f)),
            }
          }),
        }))
      },

      reorderOrMoveFile: (problemId, fileId, targetFolder, targetFileId, position = 'before') => {
        const cleanFolder = targetFolder.trim()
        commit((s) => ({
          problems: s.problems.map((p) => {
            if (p.id !== problemId) return p
            const source = p.files.find((f) => f.id === fileId)
            if (!source) return p
            if (targetFileId && targetFileId === fileId) return p
            const nextFolders =
              cleanFolder && !p.folders.includes(cleanFolder) ? [...p.folders, cleanFolder] : p.folders
            const moved = { ...source, folder: cleanFolder }
            const remaining = p.files.filter((f) => f.id !== fileId)
            if (targetFileId) {
              const targetIdx = remaining.findIndex((f) => f.id === targetFileId)
              if (targetIdx !== -1) {
                const insertIdx = position === 'after' ? targetIdx + 1 : targetIdx
                remaining.splice(insertIdx, 0, moved)
                return { ...p, folders: nextFolders, files: remaining }
              }
            }
            return { ...p, folders: nextFolders, files: [...remaining, moved] }
          }),
        }))
      },

      deleteFile: (problemId, fileId) => {
        commit((s) => {
          const targetProb = s.problems.find((p) => p.id === problemId)
          if (!targetProb || targetProb.files.length <= 1) return null
          const nextFiles = targetProb.files.filter((f) => f.id !== fileId)
          return {
            activeFileId: s.activeFileId === fileId ? nextFiles[0].id : s.activeFileId,
            problems: s.problems.map((p) => (p.id === problemId ? { ...p, files: nextFiles } : p)),
          }
        })
      },

      createFolder: (problemId, folderName) => {
        const clean = folderName.trim()
        if (!clean) return
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId && !p.folders.includes(clean) ? { ...p, folders: [...p.folders, clean] } : p,
          ),
        }))
      },

      saveVersionSnapshot: (problemId, fileId, note) => {
        const savedAt = formatClock()
        commit(
          (s) => ({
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
                    note: note.trim() || '手动快照',
                    content: file.content,
                  },
                  ...p.versions.slice(0, 14),
                ],
              }
            }),
          }),
          { markSaving: true },
        )
      },

      restoreVersion: (problemId, versionId) => {
        commit((s) => ({
          problems: s.problems.map((p) => {
            if (p.id !== problemId) return p
            const ver = p.versions.find((v) => v.id === versionId)
            if (!ver) return p
            return {
              ...p,
              updatedAt: '刚刚',
              files: p.files.map((f) => (f.id === ver.fileId ? { ...f, content: ver.content } : f)),
            }
          }),
        }))
      },

      toggleBreakpoint: (problemId, line) => {
        commit((s) => ({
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
      },

      toggleBreakpointEnabled: (problemId, line) => {
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? {
                  ...p,
                  breakpoints: p.breakpoints.map((b) => (b.line === line ? { ...b, enabled: !b.enabled } : b)),
                }
              : p,
          ),
        }))
      },

      updateBreakpointCondition: (problemId, line, condition) => {
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? {
                  ...p,
                  breakpoints: p.breakpoints.map((b) => (b.line === line ? { ...b, condition } : b)),
                }
              : p,
          ),
        }))
      },

      updateCompilerConfig: (problemId, patch) => {
        commit((s) => ({
          problems: s.problems.map((p) => (p.id === problemId ? { ...p, ...patch } : p)),
        }))
      },

      updateStdin: (problemId, stdin) => {
        commit((s) => ({
          problems: s.problems.map((p) => (p.id === problemId ? { ...p, stdin } : p)),
        }))
      },

      runProblemWithBackend: async (backend, singleCaseId) => {
        const snapshot = get()
        const p = snapshot.problems.find((x) => x.id === snapshot.activeProblemId) ?? snapshot.problems[0]
        const activeFile = p.files.find((f) => f.id === snapshot.activeFileId) ?? p.files[0]
        const entryFile = activeFile
          ? activeFile.folder
            ? `${activeFile.folder}/${activeFile.name}`
            : activeFile.name
          : 'main.cpp'
        const sourceFiles = p.files
          .filter((f) => f.lang === 'cpp' || f.lang === 'h')
          .map((f) => ({
            path: f.folder ? `${f.folder}/${f.name}` : f.name,
            content: f.content,
          }))
        try {
          const res = await executeCode(
            {
              problemId: p.id,
              code: activeFile?.content ?? '',
              entryFile,
              files: sourceFiles.length > 0 ? sourceFiles : undefined,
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
          const stamp = formatClockWithSeconds()
          set({
            lastRun: {
              problemId: p.id,
              timestamp: stamp,
              mode: backend.mode === 'api-server' ? 'api-server' : 'local-preview',
              notice: '执行服务不可用，本次未产生用例结果。',
              stdout: '',
              stderr: message,
              logs: [
                { tag: '请求', text: `${backend.apiBaseUrl.trim().replace(/\/+$/, '')}/api/execute`, tone: 'cmd' },
                { tag: '错误', text: message, tone: 'err' },
                {
                  tag: '结果',
                  text: '未获得执行结果：请检查编译服务是否运行，或切回本地静态预检。',
                  tone: 'meta',
                },
              ],
            },
          })
        }
      },

      addTestCase: (problemId, label, input, expect) => {
        commit((s) => ({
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
      },

      updateTestCase: (problemId, caseId, patch) => {
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? {
                  ...p,
                  cases: p.cases.map((c) =>
                    c.id === caseId
                      ? {
                          ...c,
                          label: patch.label !== undefined ? patch.label.trim() || c.label : c.label,
                          input: patch.input !== undefined ? patch.input : c.input,
                          expect: patch.expect !== undefined ? patch.expect : c.expect,
                          status: 'idle',
                          actual: '—',
                        }
                      : c,
                  ),
                }
              : p,
          ),
        }))
      },

      deleteTestCase: (problemId, caseId) => {
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId && p.cases.length > 1
              ? { ...p, cases: p.cases.filter((c) => c.id !== caseId) }
              : p,
          ),
        }))
      },

      setActiveBoard: (problemId, boardId) => {
        commit((s) => ({
          problems: s.problems.map((p) => (p.id === problemId ? { ...p, activeBoardId: boardId } : p)),
        }))
      },

      createBoard: (problemId, name) => {
        const id = stampId('b')
        commit((s) => ({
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
                      revision: 0,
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
      },

      duplicateBoard: (problemId, boardId) => {
        const id = stampId('b')
        commit((s) => ({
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
                  revision: 0,
                  historySnapshots: [],
                },
              ],
            }
          }),
        }))
      },

      deleteBoard: (problemId, boardId) => {
        commit((s) => ({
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
      },

      saveBoardSnapshot: (problemId, boardId) => {
        const savedAt = formatClock()
        commit(
          (s) => ({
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
          }),
          { markSaving: true },
        )
      },

      restoreBoardSnapshot: (problemId, boardId, idx) => {
        commit((s) => ({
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
                      updatedAt: '刚刚',
                      revision: (b.revision ?? 0) + 1,
                    }
                  }),
                }
              : p,
          ),
        }))
      },

      updateBoardContent: (problemId, boardId, patch) => {
        commit(
          (s) => ({
            problems: s.problems.map((p) =>
              p.id === problemId
                ? {
                    ...p,
                    updatedAt: '刚刚',
                    boards: p.boards.map((b) => (b.id === boardId ? { ...b, ...patch, updatedAt: '刚刚' } : b)),
                  }
                : p,
            ),
          }),
          { markSaving: true },
        )
      },

      addProblem: (entry) => {
        let created!: ProblemEntry
        commit((s) => {
          const id = nextProblemId(s.problems)
          created = createProblemEntry(id, entry)
          return {
            problems: [created, ...s.problems],
            activeProblemId: created.id,
            activeFileId: created.files[0].id,
            recentIds: [created.id, ...s.recentIds.filter((x) => x !== created.id)].slice(0, 8),
            actionHistory: pushAction(s.actionHistory, `新增题目 #${created.id} ${created.title}`, `/workspace/${created.id}`),
          }
        })
        return created
      },

      updateProblem: (problemId, patch) => {
        commit((s) => ({
          problems: s.problems.map((p) => (p.id === problemId ? { ...p, ...patch, updatedAt: '刚刚' } : p)),
        }))
      },

      deleteProblem: (problemId) => {
        commit((s) => {
          if (s.problems.length <= 1) return null
          const next = s.problems.filter((p) => p.id !== problemId)
          if (next.length === s.problems.length) return null
          const deletedActive = s.activeProblemId === problemId
          const nextActive = deletedActive ? next[0] : next.find((p) => p.id === s.activeProblemId) ?? next[0]
          return {
            problems: next,
            activeProblemId: nextActive.id,
            activeFileId: deletedActive ? (nextActive.files[0]?.id ?? 'main') : s.activeFileId,
            recentIds: s.recentIds.filter((id) => id !== problemId),
          }
        })
      },

      batchDeleteProblems: (problemIds) => {
        const removeSet = new Set(problemIds)
        if (removeSet.size === 0) return
        commit((s) => {
          const kept = s.problems.filter((p) => !removeSet.has(p.id))
          const next = kept.length > 0 ? kept : [s.problems[0]]
          const nextIds = new Set(next.map((p) => p.id))
          const activeChanged = !nextIds.has(s.activeProblemId)
          const nextActive = activeChanged ? next[0] : next.find((p) => p.id === s.activeProblemId) ?? next[0]
          return {
            problems: next,
            activeProblemId: nextActive.id,
            activeFileId: activeChanged ? (nextActive.files[0]?.id ?? 'main') : s.activeFileId,
            recentIds: s.recentIds.filter((id) => nextIds.has(id)),
          }
        })
      },

      toggleProblemStar: (problemId) => {
        commit((s) => ({
          problems: s.problems.map((p) => {
            if (p.id !== problemId) return p
            const nextStar = !p.starred
            const nextCols = nextStar
              ? Array.from(new Set([...p.collections, '收藏夹']))
              : p.collections.filter((c) => c !== '收藏夹')
            return { ...p, starred: nextStar, collections: nextCols }
          }),
        }))
      },

      updateProblemStatus: (problemId, status) => {
        const today = new Date().toLocaleDateString('zh-CN')
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? { ...p, status, completedAt: status === '已完成' ? (p.completedAt ?? today) : p.completedAt, updatedAt: '刚刚' }
              : p,
          ),
        }))
      },

      batchUpdateProblemStatus: (problemIds, status) => {
        const targetSet = new Set(problemIds)
        if (targetSet.size === 0) return
        const today = new Date().toLocaleDateString('zh-CN')
        commit((s) => ({
          problems: s.problems.map((p) =>
            targetSet.has(p.id)
              ? { ...p, status, completedAt: status === '已完成' ? (p.completedAt ?? today) : p.completedAt, updatedAt: '刚刚' }
              : p,
          ),
        }))
      },

      addSolution: (problemId, title, time, space, code) => {
        commit((s) => ({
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
      },

      updateSolution: (problemId, solutionId, patch) => {
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? {
                  ...p,
                  solutions: p.solutions.map((sol) =>
                    sol.id === solutionId
                      ? {
                          ...sol,
                          title: patch.title !== undefined ? patch.title.trim() || sol.title : sol.title,
                          time: patch.time !== undefined ? patch.time.trim() || sol.time : sol.time,
                          space: patch.space !== undefined ? patch.space.trim() || sol.space : sol.space,
                          code: patch.code !== undefined ? patch.code : sol.code,
                          updatedAt: '刚刚',
                        }
                      : sol,
                  ),
                }
              : p,
          ),
        }))
      },

      deleteSolution: (problemId, solutionId) => {
        commit((s) => ({
          problems: s.problems.map((p) =>
            p.id === problemId
              ? { ...p, solutions: p.solutions.filter((sol) => sol.id !== solutionId) }
              : p,
          ),
        }))
      },

      addCollection: (name) => {
        const clean = name.trim()
        if (!clean) return
        commit((s) => ({
          collections: s.collections.includes(clean) ? s.collections : [...s.collections, clean],
        }))
      },

      renameCollection: (oldName, newName) => {
        const clean = newName.trim()
        if (!clean || oldName === '收藏夹' || oldName === clean) return
        commit((s) => {
          if (!s.collections.includes(oldName) || s.collections.includes(clean)) return null
          return {
            collections: s.collections.map((c) => (c === oldName ? clean : c)),
            problems: s.problems.map((p) => ({
              ...p,
              collections: p.collections.map((c) => (c === oldName ? clean : c)),
            })),
          }
        })
      },

      deleteCollection: (name) => {
        if (name === '收藏夹') return
        commit((s) => ({
          collections: s.collections.filter((c) => c !== name),
          problems: s.problems.map((p) => ({
            ...p,
            collections: p.collections.filter((c) => c !== name),
          })),
        }))
      },

      toggleProblemInCollection: (problemId, collectionName) => {
        const clean = collectionName.trim()
        if (!clean) return
        commit((s) => ({
          problems: s.problems.map((p) => {
            if (p.id !== problemId) return p
            const has = p.collections.includes(clean)
            const nextCols = has ? p.collections.filter((c) => c !== clean) : [...p.collections, clean]
            return {
              ...p,
              collections: nextCols,
              starred: clean === '收藏夹' ? !has : p.starred,
            }
          }),
        }))
      },

      addTemplate: (tpl) => {
        const name = tpl.name.trim()
        const snippet = tpl.snippet.trim()
        if (!name || !snippet) return
        commit((s) => ({
          templates: [
            {
              id: stampId('tpl'),
              name,
              description: tpl.description.trim() || '自定义代码模板',
              snippet: tpl.snippet,
            },
            ...s.templates,
          ],
          actionHistory: pushAction(s.actionHistory, `新增代码模板「${name}」`, '/templates'),
        }))
      },

      updateTemplate: (templateId, patch) => {
        commit((s) => ({
          templates: s.templates.map((t) =>
            t.id === templateId
              ? {
                  ...t,
                  name: patch.name !== undefined ? patch.name.trim() || t.name : t.name,
                  description: patch.description !== undefined ? patch.description.trim() : t.description,
                  snippet: patch.snippet !== undefined ? patch.snippet : t.snippet,
                }
              : t,
          ),
        }))
      },

      deleteTemplate: (templateId) => {
        commit((s) => ({
          templates: s.templates.filter((t) => t.id !== templateId),
        }))
      },

      resetDefaultTemplates: () => {
        commit((s) => ({
          templates: codeTemplates.map((t) => ({ ...t })),
          actionHistory: pushAction(s.actionHistory, '恢复内置代码模板', '/templates'),
        }))
      },

      logStudySession: (problemId, minutes, date) => {
        const safeMin = Math.max(1, Math.round(minutes))
        const day = date || new Date().toISOString().slice(0, 10)
        commit((s) => {
          const target = s.problems.find((p) => p.id === problemId)
          return {
            studySessions: [{ id: stampId('ss'), date: day, problemId, minutes: safeMin }, ...s.studySessions].slice(
              0,
              365,
            ),
            actionHistory: pushAction(
              s.actionHistory,
              `记录专注计时 ${safeMin} 分钟${target ? ` (#${target.id})` : ''}`,
              `/workspace/${problemId}`,
            ),
          }
        })
      },

      addNote: (note) => {
        const entry = { ...note, id: stampId('note'), updatedAt: '刚刚' }
        commit((s) => ({
          notes: [entry, ...s.notes],
          actionHistory: pushAction(s.actionHistory, `新增笔记「${entry.title}」`, `/notes/${entry.id}`),
        }))
      },

      updateNote: (noteId, patch) => {
        commit((s) => ({
          notes: s.notes.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: '刚刚' } : n)),
        }))
      },

      deleteNote: (noteId) => {
        commit((s) => ({ notes: s.notes.filter((n) => n.id !== noteId) }))
      },

      toggleNoteStar: (noteId) => {
        commit((s) => ({
          notes: s.notes.map((n) => (n.id === noteId ? { ...n, starred: !n.starred } : n)),
        }))
      },

      addTask: (title, kind, due) => {
        const clean = title.trim()
        if (!clean) return
        commit((s) => ({
          tasks: [{ id: stampId('task'), title: clean, kind, due: due.trim() || '今天', done: false }, ...s.tasks],
        }))
      },

      toggleTask: (taskId) => {
        commit((s) => ({
          tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
        }))
      },

      deleteTask: (taskId) => {
        commit((s) => ({ tasks: s.tasks.filter((t) => t.id !== taskId) }))
      },

      setDailySummary: (dailySummary) => commit(() => ({ dailySummary })),

      updatePrefs: (patch) => {
        commit((s) => ({ prefs: { ...s.prefs, ...patch } }))
      },

      createPlaygroundFile: (name, folder) => {
        const clean = name.trim() || 'scratch.cpp'
        const lang = inferLang(clean)
        commit((s) => ({
          playgroundFiles: [
            ...s.playgroundFiles,
            { id: stampId('pg'), name: clean, folder, lang, content: lang === 'md' ? `# ${clean}\n` : `// ${clean}\n` },
          ],
          playgroundFolders:
            folder && !s.playgroundFolders.includes(folder) ? [...s.playgroundFolders, folder] : s.playgroundFolders,
          actionHistory: pushAction(s.actionHistory, `新建演草文件 ${clean}`, '/playground'),
        }))
      },

      updatePlaygroundFile: (fileId, content) => {
        commit(
          (s) => ({
            playgroundFiles: s.playgroundFiles.map((f) => (f.id === fileId ? { ...f, content } : f)),
          }),
          { markSaving: true },
        )
      },

      renamePlaygroundFile: (fileId, name) => {
        const clean = name.trim()
        if (!clean) return
        commit((s) => ({
          playgroundFiles: s.playgroundFiles.map((f) =>
            f.id === fileId ? { ...f, name: clean, lang: inferLang(clean) } : f,
          ),
        }))
      },

      deletePlaygroundFile: (fileId) => {
        commit((s) => {
          if (s.playgroundFiles.length <= 1) return null
          return { playgroundFiles: s.playgroundFiles.filter((f) => f.id !== fileId) }
        })
      },

      createPlaygroundFolder: (name) => {
        const clean = name.trim()
        if (!clean) return
        commit((s) => ({
          playgroundFolders: s.playgroundFolders.includes(clean)
            ? s.playgroundFolders
            : [...s.playgroundFolders, clean],
        }))
      },

      savePlaygroundVersion: (fileId) => {
        const savedAt = formatClock()
        commit(
          (s) => {
            const file = s.playgroundFiles.find((f) => f.id === fileId)
            if (!file) return null
            return {
              playgroundVersions: [
                { id: stampId('pgv'), fileId, fileName: file.name, savedAt, note: '手动快照', content: file.content },
                ...s.playgroundVersions.slice(0, 19),
              ],
              actionHistory: pushAction(s.actionHistory, `保存演草快照 ${file.name}`, '/playground'),
            }
          },
          { markSaving: true },
        )
      },

      restorePlaygroundVersion: (versionId) => {
        commit((s) => {
          const ver = s.playgroundVersions.find((v) => v.id === versionId)
          if (!ver) return null
          const exists = s.playgroundFiles.some((f) => f.id === ver.fileId)
          if (exists) {
            return {
              playgroundFiles: s.playgroundFiles.map((f) =>
                f.id === ver.fileId ? { ...f, content: ver.content } : f,
              ),
            }
          }
          return {
            playgroundFiles: [
              ...s.playgroundFiles,
              { id: ver.fileId, name: ver.fileName, folder: '', lang: inferLang(ver.fileName), content: ver.content },
            ],
          }
        })
      },

      deletePlaygroundVersion: (versionId) => {
        commit((s) => ({
          playgroundVersions: s.playgroundVersions.filter((v) => v.id !== versionId),
        }))
      },

      exportAllJson: () => JSON.stringify(extractPersistedState(get()), null, 2),

      importAllJson: (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedState>
          if (!Array.isArray(parsed.problems) || !parsed.problems.length) return false
          const repaired = repairPersistedState(parsed, getDefaultState())
          commit(() => repaired)
          return true
        } catch {
          return false
        }
      },

      resetDemo: () => {
        if (typeof localStorage !== 'undefined') {
          try {
            localStorage.removeItem(STORAGE_KEY)
          } catch {
            // Ignore storage errors
          }
        }
        const fresh = getDefaultState()
        set((s) => ({
          ...fresh,
          lastRun: null,
          saving: false,
          persistedRevision: s.persistedRevision + 1,
        }))
      },
    }
  })
}
