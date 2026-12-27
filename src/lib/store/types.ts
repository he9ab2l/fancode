import type { BackendConfig } from '../../core/config'
import type {
  ActionHistoryItem,
  CanvasBoard,
  CanvasEdge,
  CanvasNode,
  CanvasStroke,
  CodeTemplate,
  CodeVersion,
  Difficulty,
  NoteEntry,
  ProblemEntry,
  ProblemStatus,
  StudySession,
  StudyTask,
  WorkspaceFile,
} from '../../types/domain'
import type { ThemeMode } from '../theme'

export interface WorkspacePreferences {
  themeMode: ThemeMode
  editorFontSize: 12 | 13 | 14 | 15
  dailyGoalMinutes: number
  weeklyGoalMinutes: number
  dailyProblemGoal: number
}

export interface PersistedState {
  problems: ProblemEntry[]
  notes: NoteEntry[]
  tasks: StudyTask[]
  collections: string[]
  templates: CodeTemplate[]
  studySessions: StudySession[]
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

export interface RunResult {
  problemId: string
  timestamp: string
  mode?: 'api-server' | 'local-preview'
  notice?: string
  stdout?: string
  stderr?: string
  logs: { tag: string; text: string; tone: 'cmd' | 'ok' | 'out' | 'err' | 'meta' }[]
}

export interface NewProblemInput {
  title: string
  difficulty: Difficulty
  tags: string[]
  source?: string
  statement: string
  sampleInput: string
  sampleOutput: string
}

export interface StoreActions {
  selectProblem: (problemId: string) => void
  setActiveFileId: (fileId: string) => void
  setShowCanvas: (v: boolean) => void
  setShowDebug: (v: boolean) => void
  setShowAi: (v: boolean) => void
  updateFileContent: (problemId: string, fileId: string, content: string) => void
  createFile: (problemId: string, name: string, folder: string) => void
  renameFile: (problemId: string, fileId: string, name: string) => void
  moveFile: (problemId: string, fileId: string, folder: string) => void
  reorderOrMoveFile: (
    problemId: string,
    fileId: string,
    targetFolder: string,
    targetFileId?: string,
    position?: 'before' | 'after',
  ) => void
  deleteFile: (problemId: string, fileId: string) => void
  createFolder: (problemId: string, folderName: string) => void
  saveVersionSnapshot: (problemId: string, fileId: string, note: string) => void
  restoreVersion: (problemId: string, versionId: string) => void
  toggleBreakpoint: (problemId: string, line: number) => void
  toggleBreakpointEnabled: (problemId: string, line: number) => void
  updateBreakpointCondition: (problemId: string, line: number, condition: string) => void
  updateCompilerConfig: (
    problemId: string,
    patch: Partial<
      Pick<
        ProblemEntry,
        'standard' | 'compiler' | 'flags' | 'timeLimitMs' | 'memLimitMb' | 'readStdin' | 'killOnTimeout'
      >
    >,
  ) => void
  updateStdin: (problemId: string, stdin: string) => void
  runProblemWithBackend: (backend: BackendConfig, singleCaseId?: string) => Promise<void>
  addTestCase: (problemId: string, label: string, input: string, expect: string) => void
  updateTestCase: (
    problemId: string,
    caseId: string,
    patch: Partial<{ label: string; input: string; expect: string }>,
  ) => void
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
  addProblem: (entry: NewProblemInput) => ProblemEntry
  updateProblem: (problemId: string, patch: Partial<ProblemEntry>) => void
  deleteProblem: (problemId: string) => void
  batchDeleteProblems: (problemIds: string[]) => void
  toggleProblemStar: (problemId: string) => void
  updateProblemStatus: (problemId: string, status: ProblemStatus) => void
  batchUpdateProblemStatus: (problemIds: string[], status: ProblemStatus) => void
  addSolution: (problemId: string, title: string, time: string, space: string, code: string) => void
  updateSolution: (
    problemId: string,
    solutionId: string,
    patch: Partial<{ title: string; time: string; space: string; code: string }>,
  ) => void
  deleteSolution: (problemId: string, solutionId: string) => void
  addCollection: (name: string) => void
  renameCollection: (oldName: string, newName: string) => void
  deleteCollection: (name: string) => void
  toggleProblemInCollection: (problemId: string, collectionName: string) => void
  addTemplate: (tpl: Omit<CodeTemplate, 'id'>) => void
  updateTemplate: (templateId: string, patch: Partial<Omit<CodeTemplate, 'id'>>) => void
  deleteTemplate: (templateId: string) => void
  resetDefaultTemplates: () => void
  logStudySession: (problemId: string, minutes: number, date?: string) => void
  addNote: (note: Omit<NoteEntry, 'id' | 'updatedAt'>) => void
  updateNote: (
    noteId: string,
    patch: Partial<Pick<NoteEntry, 'title' | 'body' | 'category' | 'tags' | 'problemId'>>,
  ) => void
  deleteNote: (noteId: string) => void
  toggleNoteStar: (noteId: string) => void
  addTask: (title: string, kind: StudyTask['kind'], due: string) => void
  toggleTask: (taskId: string) => void
  deleteTask: (taskId: string) => void
  setDailySummary: (summary: string) => void
  updatePrefs: (patch: Partial<WorkspacePreferences>) => void
  createPlaygroundFile: (name: string, folder: string) => void
  updatePlaygroundFile: (fileId: string, content: string) => void
  renamePlaygroundFile: (fileId: string, name: string) => void
  deletePlaygroundFile: (fileId: string) => void
  createPlaygroundFolder: (name: string) => void
  savePlaygroundVersion: (fileId: string) => void
  restorePlaygroundVersion: (versionId: string) => void
  deletePlaygroundVersion: (versionId: string) => void
  exportAllJson: () => string
  importAllJson: (raw: string) => boolean
  resetDemo: () => void
}

export interface WorkspaceStoreState extends PersistedState, StoreActions {
  lastRun: RunResult | null
  saving: boolean
  /** 仅在持久化字段变更时自增，用于跳过无关瞬态更新的落盘调度 */
  persistedRevision: number
  setSaving: (saving: boolean) => void
}

export interface StoreValue extends PersistedState, StoreActions {
  activeProblem: ProblemEntry
  activeBoard: CanvasBoard
  lastRun: RunResult | null
  saving: boolean
}
