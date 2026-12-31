import { memo, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FileCode, Folder, MoreHorizontal, Plus } from 'lucide-react'
import { cn } from '../../lib/utils'
import type { CodeTemplate, ProblemEntry, WorkspaceFile } from '../../types/domain'
import MarkdownView from '../MarkdownView'
import {
  Badge,
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Input,
  SearchInput,
  Textarea,
} from '../ui'

interface WorkspaceLeftRailProps {
  problem: ProblemEntry
  activeFile: WorkspaceFile | undefined
  openFileIds: string[]
  templates: CodeTemplate[]
  templatesEnabled: boolean
  widthPx?: number
  onSelectFile: (fileId: string) => void
  onCreateFile: (name: string, folder: string) => void
  onRenameFile: (fileId: string, name: string) => void
  onMoveFile: (fileId: string, folder: string) => void
  onDeleteFile: (fileId: string) => void
  onCreateFolder: (folderName: string) => void
  onRequestImportCode: () => void
  onInsertSnippet: (snippet: string) => void
  onUpdateIdeaNote: (note: string) => void
  onFillStdin: (input: string) => void
  onSaveSnapshot: (note: string) => void
  onRestoreVersion: (versionId: string) => void
  onOpenDiff: (payload: { title: string; code: string }) => void
  className?: string
}

const WorkspaceLeftRail = memo(function WorkspaceLeftRail({
  problem,
  activeFile,
  templates,
  templatesEnabled,
  widthPx,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onMoveFile,
  onDeleteFile,
  onCreateFolder,
  onRequestImportCode,
  onInsertSnippet,
  onUpdateIdeaNote,
  onFillStdin,
  onSaveSnapshot,
  onRestoreVersion,
  onOpenDiff,
  className,
}: WorkspaceLeftRailProps) {
  const [railTab, setRailTab] = useState<'problem' | 'files' | 'history'>('problem')
  const [treeQuery, setTreeQuery] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState<string[]>([])
  const [addingFile, setAddingFile] = useState(false)
  const [newFileName, setNewFileName] = useState('')
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [snapNote, setSnapNote] = useState('')
  const [pendingDeleteFile, setPendingDeleteFile] = useState<WorkspaceFile | null>(null)

  const filteredFiles = useMemo(() => {
    const q = treeQuery.trim().toLowerCase()
    return problem.files.filter((f) => !q || f.name.toLowerCase().includes(q))
  }, [problem.files, treeQuery])

  const rootFiles = useMemo(
    () => filteredFiles.filter((f) => !f.folder || !problem.folders.includes(f.folder)),
    [filteredFiles, problem.folders],
  )

  const renderFileRow = (file: WorkspaceFile, indented: boolean) => {
    const moveTargets = ['', ...problem.folders].filter((folder) => folder !== file.folder)
    return (
      <div
        key={file.id}
        className={cn(
          'group flex items-center justify-between rounded-[var(--radius-sm)] px-2 py-1 text-[length:var(--text-xs)] transition-colors duration-[var(--m-in)]',
          indented && 'ml-3',
          file.id === activeFile?.id
            ? 'bg-[var(--surface-2)] font-medium text-[var(--ink)]'
            : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)]/60',
        )}
      >
        {renamingFileId === file.id ? (
          <Input
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            onBlur={() => {
              onRenameFile(file.id, renameDraft)
              setRenamingFileId(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onRenameFile(file.id, renameDraft)
                setRenamingFileId(null)
              }
              if (e.key === 'Escape') setRenamingFileId(null)
            }}
            autoFocus
            className="h-6 text-[length:var(--text-xs)]"
          />
        ) : (
          <>
            <button
              type="button"
              onClick={() => onSelectFile(file.id)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
            >
              <FileCode className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
              <span className="truncate">{file.name}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`${file.name} 操作`}
                  className="flex h-5 w-5 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] opacity-100 transition-opacity duration-[var(--m-in)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)] focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => {
                    setRenamingFileId(file.id)
                    setRenameDraft(file.name)
                  }}
                >
                  重命名
                </DropdownMenuItem>
                {moveTargets.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    {moveTargets.map((target) => (
                      <DropdownMenuItem key={target || '__root__'} onSelect={() => onMoveFile(file.id, target)}>
                        移动到「{target || '根目录'}」
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  destructive
                  disabled={problem.files.length <= 1}
                  onSelect={() => setPendingDeleteFile(file)}
                >
                  删除文件
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    )
  }

  return (
    <aside
      aria-label="题面与文件栏"
      style={widthPx ? ({ '--ws-rail-w': `${widthPx}px` } as React.CSSProperties) : undefined}
      className={cn(
        'w-full shrink-0 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--surface)] lg:w-[var(--ws-rail-w,280px)]',
        className,
      )}
    >
      <div
        role="tablist"
        aria-label="左侧栏切换"
        className="flex h-10 shrink-0 items-center border-b border-[var(--line)] px-2 text-[length:var(--text-xs)]"
      >
        {(
          [
            ['problem', '题面'],
            ['files', '文件'],
            ['history', '版本'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={railTab === key}
            onClick={() => setRailTab(key)}
            className={cn(
              'relative flex h-10 items-center px-3 font-medium transition-colors duration-[var(--m-in)] cursor-pointer',
              railTab === key
                ? 'text-[var(--ink)] after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-[var(--accent)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 text-[length:var(--text-sm)]">
        {railTab === 'problem' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[length:var(--text-xs)] text-[var(--muted)] num">
                  #{problem.id} · {problem.source}
                </span>
                <Badge tone={problem.difficulty === '简单' ? 'ok' : problem.difficulty === '中等' ? 'warn' : 'bad'}>
                  {problem.difficulty}
                </Badge>
              </div>
              <h1 className="text-[length:var(--text-md)] font-semibold leading-6 tracking-[-0.02em] text-[var(--ink)]">
                {problem.title}
              </h1>
              {problem.tags.length > 0 && (
                <p className="text-[length:var(--text-xs)] text-[var(--muted)]">{problem.tags.join(' · ')}</p>
              )}
            </div>

            <div className="space-y-2">
              <h2 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">题目描述</h2>
              <MarkdownView content={problem.statement} className="text-[length:var(--text-sm)]" />
            </div>

            {(problem.ioSpec || problem.constraintNote) && (
              <div className="space-y-1">
                <h2 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">输入与约定</h2>
                {problem.ioSpec && <p className="text-[length:var(--text-xs)] leading-5 text-[var(--ink-2)]">{problem.ioSpec}</p>}
                {problem.constraintNote && (
                  <p className="text-[length:var(--text-xs)] leading-5 text-[var(--muted)]">{problem.constraintNote}</p>
                )}
              </div>
            )}

            {problem.samples.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">样例</h2>
                {problem.samples.map((s, idx) => (
                  <div key={idx} className="space-y-1 border-l-2 border-[var(--line-2)] pl-3 text-[length:var(--text-xs)]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">样例 {idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => onFillStdin(s.input)}
                        className="text-[length:var(--text-xs)] text-[var(--accent-ink)] transition-colors duration-[var(--m-in)] hover:underline cursor-pointer"
                      >
                        填入输入
                      </button>
                    </div>
                    <div className="space-y-0.5 font-mono text-[length:var(--text-xs)]">
                      <div className="text-[var(--muted)]">
                        输入：<span className="text-[var(--ink)]">{s.input}</span>
                      </div>
                      <div className="text-[var(--muted)]">
                        输出：<span className="text-[var(--ink)]">{s.output}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="ws-idea-note" className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                  个人思路
                </label>
                <span className="font-mono text-[length:var(--text-micro)] text-[var(--faint)]">
                  {problem.timeComplexity} · {problem.spaceComplexity}
                </span>
              </div>
              <Textarea
                id="ws-idea-note"
                rows={3}
                value={problem.ideaNote}
                onChange={(e) => onUpdateIdeaNote(e.target.value)}
                placeholder="记录解题思路与易错边界…"
                className="bg-transparent text-[length:var(--text-xs)]"
              />
            </div>
          </div>
        )}

        {railTab === 'files' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5">
              <SearchInput value={treeQuery} onValueChange={setTreeQuery} placeholder="筛选文件…" className="flex-1" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="outline" aria-label="新建或导入文件">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setAddingFile(true)}>新建文件</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onCreateFolder(`dir_${problem.folders.length + 1}`)}>
                    新建目录
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={onRequestImportCode}>导入本地源码</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {addingFile && (
              <div className="flex gap-1.5">
                <Input
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="helper.h / helper.cpp"
                  aria-label="新文件名"
                  className="h-7 text-[length:var(--text-xs)]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onCreateFile(newFileName, problem.folders[0] ?? 'src')
                      setNewFileName('')
                      setAddingFile(false)
                    }
                    if (e.key === 'Escape') setAddingFile(false)
                  }}
                />
                <Button
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    onCreateFile(newFileName, problem.folders[0] ?? 'src')
                    setNewFileName('')
                    setAddingFile(false)
                  }}
                >
                  创建
                </Button>
              </div>
            )}

            <div className="space-y-1.5">
              {rootFiles.length > 0 && <div className="space-y-0.5">{rootFiles.map((f) => renderFileRow(f, false))}</div>}

              {problem.folders.map((folder) => {
                const collapsed = collapsedFolders.includes(folder)
                const files = filteredFiles.filter((f) => f.folder === folder)
                return (
                  <div key={folder}>
                    <button
                      type="button"
                      aria-expanded={!collapsed}
                      onClick={() =>
                        setCollapsedFolders((prev) =>
                          prev.includes(folder) ? prev.filter((x) => x !== folder) : [...prev, folder],
                        )
                      }
                      className="flex w-full items-center gap-1.5 rounded-[var(--radius-sm)] px-1.5 py-1 text-[length:var(--text-xs)] font-medium text-[var(--muted)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      <Folder className="h-3.5 w-3.5" />
                      <span>{folder}</span>
                      <span className="ml-auto font-mono text-[length:var(--text-micro)] text-[var(--faint)] num">
                        {files.length}
                      </span>
                    </button>
                    {!collapsed && files.map((file) => renderFileRow(file, true))}
                  </div>
                )
              })}

              {filteredFiles.length === 0 && (
                <EmptyState
                  title="没有匹配的文件"
                  action={
                    treeQuery ? (
                      <Button size="xs" variant="outline" onClick={() => setTreeQuery('')}>
                        清空筛选
                      </Button>
                    ) : undefined
                  }
                  className="py-6"
                />
              )}
            </div>

            {templatesEnabled && activeFile && templates.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">插入常用模板</div>
                <div className="space-y-1">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onInsertSnippet(tpl.snippet)}
                      className="flex w-full items-center justify-between rounded-[var(--radius-sm)] bg-[var(--bg)] px-3 py-1.5 text-[length:var(--text-xs)] text-[var(--ink-2)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <span className="truncate">{tpl.name}</span>
                      <Plus className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {railTab === 'history' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="ws-snap-note" className="block text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                保存当前代码快照
              </label>
              <div className="flex gap-1.5">
                <Input
                  id="ws-snap-note"
                  value={snapNote}
                  onChange={(e) => setSnapNote(e.target.value)}
                  placeholder="快照说明…"
                  className="h-7 text-[length:var(--text-xs)]"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onSaveSnapshot(snapNote)
                      setSnapNote('')
                    }
                  }}
                />
                <Button
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    onSaveSnapshot(snapNote)
                    setSnapNote('')
                  }}
                >
                  保存
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                代码快照（<span className="num">{problem.versions.length}</span>）
              </div>
              {problem.versions.length === 0 ? (
                <p className="text-[length:var(--text-xs)] text-[var(--faint)]">暂无历史快照，可按 ⌘S 快速保存。</p>
              ) : (
                <div className="space-y-1.5">
                  {problem.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--bg)] px-3 py-2 text-[length:var(--text-xs)]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono font-medium text-[var(--ink)]">{ver.fileName}</div>
                        <div className="truncate text-[length:var(--text-micro)] text-[var(--muted)] num">
                          {ver.note} · {ver.savedAt}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => onOpenDiff({ title: `${ver.fileName} (${ver.savedAt})`, code: ver.content })}
                        >
                          对比
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => onRestoreVersion(ver.id)}>
                          恢复
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
                运行记录（<span className="num">{problem.runHistory.length}</span>）
              </div>
              {problem.runHistory.length === 0 ? (
                <p className="text-[length:var(--text-xs)] text-[var(--faint)]">暂无运行记录。</p>
              ) : (
                <div className="space-y-1">
                  {problem.runHistory.map((rh) => (
                    <div
                      key={rh.id}
                      className="flex items-center justify-between rounded-[var(--radius-sm)] bg-[var(--bg)] px-3 py-1.5 text-[length:var(--text-xs)]"
                    >
                      <span
                        className={
                          rh.status === 'pass'
                            ? 'font-medium text-[var(--ok)]'
                            : rh.status === 'fail' || rh.status === 'compile_error'
                              ? 'font-medium text-[var(--bad)]'
                              : 'font-medium text-[var(--muted)]'
                        }
                      >
                        {rh.status === 'compile_error'
                          ? '编译失败'
                          : rh.status === 'skipped'
                            ? `未执行 · ${rh.total} 条用例`
                            : `${rh.passed}/${rh.total} 通过`}
                      </span>
                      <span className="font-mono text-[length:var(--text-micro)] text-[var(--muted)] num">
                        {rh.at}
                        {rh.ms > 0 ? ` · ${rh.ms} ms` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteFile)}
        onOpenChange={(open) => !open && setPendingDeleteFile(null)}
        title="删除源码文件"
        description={`确定删除文件「${pendingDeleteFile?.name ?? ''}」？此操作无法撤销。`}
        onConfirm={() => {
          if (pendingDeleteFile) onDeleteFile(pendingDeleteFile.id)
          setPendingDeleteFile(null)
        }}
      />
    </aside>
  )
})

export default WorkspaceLeftRail
