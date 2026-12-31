export type LanguageId =
  | 'cpp'
  | 'c'
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'go'
  | 'rust'
  | 'java'
  | 'markdown'
  | 'json'
  | 'shell'
  | 'sql'
  | 'html'
  | 'css'
  | 'plaintext'

export type Difficulty = '简单' | '中等' | '困难'
export type ProblemStatus = '未开始' | '练习中' | '已完成' | '需复习'
export type SidebarView = 'files' | 'problems' | 'notes' | 'stats'

export interface SyntaxDiagnostic {
  line: number
  level: 'error' | 'warn'
  text: string
}

export interface ProjectFile {
  id: string
  name: string
  folder: string
  language: LanguageId
  content: string
  updatedAt: string
}

export interface TestCaseItem {
  id: string
  name: string
  input: string
  expect: string
  actual?: string
  status?: 'pass' | 'fail' | 'skipped' | 'idle'
  ms?: number
}

export interface ProblemItem {
  id: string
  code: string
  title: string
  difficulty: Difficulty
  status: ProblemStatus
  tags: string[]
  source: string
  statement: string
  language: LanguageId
  solutionCode: string
  cases: TestCaseItem[]
  nextReview?: string
  updatedAt: string
}

export interface NoteItem {
  id: string
  title: string
  folder: string
  tags: string[]
  content: string
  updatedAt: string
}

export interface WhiteboardItem {
  id: string
  title: string
  problemId?: string
  sceneData: string
  updatedAt: string
}

export interface CodeTemplate {
  id: string
  title: string
  language: LanguageId
  description: string
  code: string
}

export interface RunRecord {
  id: string
  targetId: string
  targetKind: 'file' | 'problem'
  targetTitle: string
  language: LanguageId
  status: 'pass' | 'fail' | 'compile-error' | 'preview'
  verified: boolean
  passed: number
  total: number
  ms: number
  createdAt: string
}

export type IdeTabKind = 'file' | 'problem' | 'note' | 'whiteboard' | 'stats'

export interface IdeTab {
  id: string
  kind: IdeTabKind
  refId: string
}

export interface WorkspaceSnapshot {
  version: 3
  folders: string[]
  files: ProjectFile[]
  problems: ProblemItem[]
  notes: NoteItem[]
  whiteboards: WhiteboardItem[]
  templates: CodeTemplate[]
  runHistory: RunRecord[]
  openTabs: IdeTab[]
  activeTabId: string | null
  splitTabId: string | null
  sidebarView: SidebarView
}

export const LANGUAGE_META: Record<
  LanguageId,
  { label: string; monaco: string; ext: string; badge: string }
> = {
  cpp: { label: 'C++', monaco: 'cpp', ext: '.cpp', badge: 'C++' },
  c: { label: 'C', monaco: 'cpp', ext: '.c', badge: 'C' },
  python: { label: 'Python', monaco: 'python', ext: '.py', badge: 'PY' },
  javascript: { label: 'JavaScript', monaco: 'javascript', ext: '.js', badge: 'JS' },
  typescript: { label: 'TypeScript', monaco: 'typescript', ext: '.ts', badge: 'TS' },
  go: { label: 'Go', monaco: 'go', ext: '.go', badge: 'GO' },
  rust: { label: 'Rust', monaco: 'rust', ext: '.rs', badge: 'RS' },
  java: { label: 'Java', monaco: 'java', ext: '.java', badge: 'JV' },
  markdown: { label: 'Markdown', monaco: 'markdown', ext: '.md', badge: 'MD' },
  json: { label: 'JSON', monaco: 'json', ext: '.json', badge: 'JSON' },
  shell: { label: 'Shell', monaco: 'shell', ext: '.sh', badge: 'SH' },
  sql: { label: 'SQL', monaco: 'sql', ext: '.sql', badge: 'SQL' },
  html: { label: 'HTML', monaco: 'html', ext: '.html', badge: 'HTML' },
  css: { label: 'CSS', monaco: 'css', ext: '.css', badge: 'CSS' },
  plaintext: { label: 'Plain Text', monaco: 'plaintext', ext: '.txt', badge: 'TXT' },
}

export const RUNNABLE_LANGUAGES: ReadonlySet<LanguageId> = new Set<LanguageId>([
  'cpp',
  'c',
  'python',
  'javascript',
  'typescript',
  'go',
  'rust',
  'java',
  'shell',
])

export function isRunnableLanguage(language: LanguageId | null | undefined): boolean {
  return Boolean(language && RUNNABLE_LANGUAGES.has(language))
}

export function isTabRunnable(
  tab: IdeTab | null | undefined,
  files: ProjectFile[],
  problems: ProblemItem[],
): boolean {
  if (!tab) return false
  if (tab.kind === 'problem') {
    const prob = problems.find((p) => p.id === tab.refId)
    return isRunnableLanguage(prob?.language)
  }
  if (tab.kind === 'file') {
    const file = files.find((f) => f.id === tab.refId)
    return isRunnableLanguage(file?.language)
  }
  return false
}

export function detectLanguageFromFilename(name: string): LanguageId {
  const lower = name.trim().toLowerCase()
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.cxx') || lower.endsWith('.hpp') || lower.endsWith('.h')) return 'cpp'
  if (lower.endsWith('.c')) return 'c'
  if (lower.endsWith('.py')) return 'python'
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript'
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'javascript'
  if (lower.endsWith('.go')) return 'go'
  if (lower.endsWith('.rs')) return 'rust'
  if (lower.endsWith('.java')) return 'java'
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown'
  if (lower.endsWith('.json')) return 'json'
  if (lower.endsWith('.sh') || lower.endsWith('.bash') || lower.endsWith('.zsh')) return 'shell'
  if (lower.endsWith('.sql')) return 'sql'
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html'
  if (lower.endsWith('.css')) return 'css'
  return 'plaintext'
}
