import { create } from 'zustand'
import {
  indexedDbWorkspaceRepository,
  type WorkspaceSyncMeta,
} from '../lib/idb-storage'
import { createInitialWorkspace } from '../lib/seed-ide'
import { getDisplayTitle, UNTITLED_NOTE_TITLE, UNTITLED_WHITEBOARD_TITLE } from '../lib/utils'
import {
  clearStoredWorkspaceEtag,
  fetchCloudWorkspace,
  isCloudSyncReady,
  pushCloudWorkspace,
} from '../services/cloud-sync'
import { executeCode, resolveCompilerCommand } from '../services/execution'
import type { ExecuteResponse, ExecuteRunMode } from '../services/types'
import {
  detectLanguageFromFilename,
  isRunnableLanguage,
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

export type PendingUndo =
  | {
      kind: 'file'
      label: string
      item: ProjectFile
      index: number
      tab?: IdeTab
      wasActive: boolean
      wasSplit: boolean
      lastRunEntry?: { refId: string; response: ExecuteResponse }
    }
  | {
      kind: 'problem'
      label: string
      item: ProblemItem
      index: number
      tab?: IdeTab
      wasActive: boolean
      wasSplit: boolean
      lastRunEntry?: { refId: string; response: ExecuteResponse }
    }
  | {
      kind: 'note'
      label: string
      item: NoteItem
      index: number
      tab?: IdeTab
      wasActive: boolean
      wasSplit: boolean
    }
  | {
      kind: 'whiteboard'
      label: string
      item: WhiteboardItem
      index: number
      tab?: IdeTab
      wasActive: boolean
      wasSplit: boolean
    }
  | {
      kind: 'folder'
      label: string
      folderName: string
      folderIndex: number
      files: { item: ProjectFile; index: number }[]
      tabs: IdeTab[]
      prevActiveTabId: string | null
      prevSplitTabId: string | null
      lastRunEntries: { refId: string; response: ExecuteResponse }[]
    }

export type CloudSyncState = 'local' | 'unverified' | 'syncing' | 'synced' | 'conflict' | 'error'

export interface CloudConflictInfo {
  remoteSnapshot: WorkspaceSnapshot
  remoteUpdatedAt: string | null
}

export interface IdeStoreState extends WorkspaceSnapshot {
  saving: boolean
  lastSavedAt: string | null
  cloudSyncState: CloudSyncState
  cloudSyncMessage: string
  cloudSyncAuthError: boolean
  pendingCloudConflict: CloudConflictInfo | null
  pendingUndo: PendingUndo | null
  // Transient UI panels (default collapsed for Winc restraint)
  runnerOpen: boolean
  runnerTabId: string | null
  aiOpen: boolean
  settingsOpen: boolean
  paletteOpen: boolean
  running: boolean
  stdinDraft: string
  lastRunByRefId: Record<string, ExecuteResponse>
  diagnosticsByTarget: Record<string, SyntaxDiagnostic[]>
  cursorLine: number

  // Lifecycle & persistence
  hydrate: () => Promise<void>
  flushPersistNow: () => Promise<void>
  syncFromCloud: (options?: { forcePull?: boolean }) => Promise<{ ok: boolean; message: string }>
  resolveCloudConflict: (choice: 'keep-local' | 'use-cloud') => Promise<{ ok: boolean; message: string }>
  retryCloudSync: () => Promise<{ ok: boolean; message: string }>
  exportWorkspaceJson: () => string
  importWorkspaceJson: (raw: string) => { ok: boolean; error?: string }
  resetWorkspace: () => Promise<void>

  // Undo transient delete
  undoLastDelete: () => void
  dismissUndo: () => void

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
  quickSplitWhiteboard: () => void

  // Files & folders
  createFolder: (name: string) => void
  renameFolder: (oldName: string, nextName: string) => void
  deleteFolder: (folderName: string) => void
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
  renameWhiteboard: (boardId: string, nextTitle: string) => void
  updateWhiteboardScene: (boardId: string, sceneData: string) => void
  deleteWhiteboard: (boardId: string) => void
  insertTemplateIntoActive: (templateId: string) => boolean

  // Execution
  runActiveCode: (options?: {
    tabId?: string
    singleCaseId?: string
    stdin?: string
    mode?: ExecuteRunMode
  }) => Promise<ExecuteResponse | null>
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

function reconcileSplitOnActivate(
  openTabs: IdeTab[],
  prevActiveTabId: string | null,
  prevSplitTabId: string | null,
  nextActiveTabId: string,
): string | null {
  if (!prevSplitTabId) return null
  if (prevSplitTabId !== nextActiveTabId) {
    return openTabs.some((t) => t.id === prevSplitTabId) ? prevSplitTabId : null
  }
  // Clicking/opening the pinned split tab swaps it with the previous active tab when valid
  if (
    prevActiveTabId &&
    prevActiveTabId !== nextActiveTabId &&
    openTabs.some((t) => t.id === prevActiveTabId)
  ) {
    return prevActiveTabId
  }
  return null
}

function buildRunErrorResponse(
  err: unknown,
  compileCommand: string,
  targetCases: TestCaseItem[],
): ExecuteResponse {
  const isAbort = err instanceof DOMException && err.name === 'AbortError'
  const rawMessage = isAbort
    ? '执行请求超时（>15s），请检查代码是否存在死循环或服务端负载'
    : err instanceof Error
      ? err.message
      : '网络请求失败，无法连接到运行后端'

  let notice = '运行后端请求失败，请检查网络连接或后端状态。'
  if (rawMessage.includes('401') || rawMessage.includes('鉴权')) {
    notice = '后端访问令牌无效或缺失（HTTP 401），请点击右下角「设置」更新 Bearer Token。'
  } else if (isAbort || rawMessage.includes('超时')) {
    notice = '运行请求超时，请检查是否存在死循环或稍后重试。'
  } else if (rawMessage.includes('HTTP 5')) {
    notice = '运行后端内部异常（HTTP 5xx），请稍后重试或查看服务端日志。'
  }

  return {
    mode: 'api-server',
    verified: true,
    compileOk: false,
    runOk: false,
    timedOut: isAbort,
    compileCommand,
    diagnostics: [],
    stdout: '',
    stderr: rawMessage,
    passed: 0,
    total: targetCases.length,
    ms: 0,
    mem: '—',
    caseResults: targetCases.map((c) => ({
      caseId: c.id,
      status: 'fail',
      actual: '请求失败',
      ms: 0,
      mem: '—',
    })),
    notice,
  }
}

const VALID_SIDEBAR_VIEWS = new Set<SidebarView>(['files', 'problems', 'notes', 'stats'])
const VALID_TAB_KINDS = new Set<IdeTabKind>(['file', 'problem', 'note', 'whiteboard', 'stats'])

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v))
}

function sanitizeFiles(raw: unknown): ProjectFile[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (x): x is ProjectFile =>
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.name === 'string' &&
      typeof x.folder === 'string' &&
      typeof x.language === 'string' &&
      typeof x.content === 'string',
  )
}

function sanitizeProblems(raw: unknown): ProblemItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (x): x is ProblemItem =>
        isRecord(x) &&
        typeof x.id === 'string' &&
        typeof x.title === 'string' &&
        typeof x.language === 'string' &&
        typeof x.solutionCode === 'string',
    )
    .map((p) => ({
      ...p,
      code: typeof p.code === 'string' ? p.code : '',
      tags: Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === 'string') : [],
      statement: typeof p.statement === 'string' ? p.statement : '',
      cases: Array.isArray(p.cases)
        ? p.cases.filter(
            (c): c is TestCaseItem =>
              isRecord(c) &&
              typeof c.id === 'string' &&
              typeof c.input === 'string' &&
              typeof c.expect === 'string',
          )
        : [],
    }))
}

function sanitizeNotes(raw: unknown, fallback: NoteItem[]): NoteItem[] {
  if (!Array.isArray(raw)) return fallback
  return raw.filter(
    (x): x is NoteItem =>
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.title === 'string' &&
      typeof x.content === 'string',
  )
}

function sanitizeWhiteboards(raw: unknown, fallback: WhiteboardItem[]): WhiteboardItem[] {
  if (!Array.isArray(raw)) return fallback
  return raw.filter(
    (x): x is WhiteboardItem =>
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.title === 'string' &&
      typeof x.sceneData === 'string',
  )
}

function sanitizeTemplates(raw: unknown, fallback: CodeTemplate[]): CodeTemplate[] {
  if (!Array.isArray(raw)) return fallback
  return raw.filter(
    (x): x is CodeTemplate =>
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.title === 'string' &&
      typeof x.language === 'string' &&
      typeof x.code === 'string',
  )
}

function sanitizeOpenTabs(raw: unknown, fallback: IdeTab[]): IdeTab[] {
  if (!Array.isArray(raw)) return fallback
  return raw.filter(
    (x): x is IdeTab =>
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.refId === 'string' &&
      typeof x.kind === 'string' &&
      VALID_TAB_KINDS.has(x.kind as IdeTabKind),
  )
}

function sanitizeRunHistory(raw: unknown, fallback: RunRecord[]): RunRecord[] {
  if (!Array.isArray(raw)) return fallback
  return raw.filter(
    (x): x is RunRecord =>
      isRecord(x) &&
      typeof x.id === 'string' &&
      typeof x.targetId === 'string' &&
      typeof x.targetTitle === 'string' &&
      typeof x.createdAt === 'string',
  )
}

/** 严格白名单清洗外部/云端快照，防止恶意或损坏 JSON 覆盖 Zustand Store 方法或导致渲染崩溃 */
export function sanitizeWorkspaceSnapshot(raw: unknown): WorkspaceSnapshot | null {
  if (!isRecord(raw)) return null
  if (raw.version !== 3 || !Array.isArray(raw.files) || !Array.isArray(raw.problems)) {
    return null
  }
  const defaults = createInitialWorkspace()
  const openTabs = sanitizeOpenTabs(raw.openTabs, defaults.openTabs)
  const activeTabId =
    typeof raw.activeTabId === 'string' && openTabs.some((t) => t.id === raw.activeTabId)
      ? raw.activeTabId
      : (openTabs[0]?.id ?? null)
  const rawSplit = typeof raw.splitTabId === 'string' ? raw.splitTabId : null
  const splitTabId =
    rawSplit && rawSplit !== activeTabId && openTabs.some((t) => t.id === rawSplit)
      ? rawSplit
      : null
  const sidebarView =
    typeof raw.sidebarView === 'string' && VALID_SIDEBAR_VIEWS.has(raw.sidebarView as SidebarView)
      ? (raw.sidebarView as SidebarView)
      : defaults.sidebarView

  return {
    version: 3,
    folders: Array.isArray(raw.folders)
      ? raw.folders.filter((x): x is string => typeof x === 'string')
      : defaults.folders,
    files: sanitizeFiles(raw.files),
    problems: sanitizeProblems(raw.problems),
    notes: sanitizeNotes(raw.notes, defaults.notes),
    whiteboards: sanitizeWhiteboards(raw.whiteboards, defaults.whiteboards),
    templates: sanitizeTemplates(raw.templates, defaults.templates),
    runHistory: sanitizeRunHistory(raw.runHistory, defaults.runHistory),
    openTabs,
    activeTabId,
    splitTabId,
    sidebarView,
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null
let undoTimer: ReturnType<typeof setTimeout> | null = null
let pendingSnapshot: WorkspaceSnapshot | null = null
let pendingCloudSnapshot: WorkspaceSnapshot | null = null
let cloudPushInFlight = false
let queuedCloudSnap: WorkspaceSnapshot | null = null
let syncSeq = 0
let localSyncMeta: WorkspaceSyncMeta = {
  localUpdatedAt: null,
  lastSyncedRemoteAt: null,
  hasUnsyncedChanges: false,
}

function isAuthErrorMessage(msg?: string): boolean {
  return Boolean(msg && (msg.includes('401') || msg.includes('令牌无效')))
}

function pushCloudWithSequence(snap: WorkspaceSnapshot): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  const backend = useConfigStore.getState().config.backend
  if (!isCloudSyncReady(backend)) return Promise.resolve({ ok: false, error: '未配置云端令牌' })

  // Coalesce overlapping PUTs: at most one cloud PUT in flight at a time
  if (cloudPushInFlight) {
    queuedCloudSnap = snap
    useIdeStore.setState({ cloudSyncState: 'syncing', cloudSyncMessage: '云端同步中…', cloudSyncAuthError: false })
    return Promise.resolve({ ok: true })
  }

  cloudPushInFlight = true
  const seq = ++syncSeq
  useIdeStore.setState({ cloudSyncState: 'syncing', cloudSyncMessage: '云端同步中…', cloudSyncAuthError: false })
  return pushCloudWorkspace(snap, backend)
    .then((res) => {
      if (seq === syncSeq) {
        if (res.ok) {
          localSyncMeta = {
            localUpdatedAt: localSyncMeta.localUpdatedAt ?? new Date().toISOString(),
            lastSyncedRemoteAt: res.updatedAt ?? new Date().toISOString(),
            hasUnsyncedChanges: false,
          }
          void indexedDbWorkspaceRepository.saveSyncMeta(localSyncMeta)
          useIdeStore.setState({
            cloudSyncState: 'synced',
            cloudSyncMessage: '云端已同步',
            cloudSyncAuthError: false,
            pendingCloudConflict: null,
          })
        } else {
          const authErr = isAuthErrorMessage(res.error)
          useIdeStore.setState({
            cloudSyncState: 'error',
            cloudSyncMessage: res.error ?? '同步失败',
            cloudSyncAuthError: authErr,
          })
        }
      }
      return res
    })
    .finally(() => {
      cloudPushInFlight = false
      const next = queuedCloudSnap
      queuedCloudSnap = null
      if (next && isCloudSyncReady(useConfigStore.getState().config.backend)) {
        void pushCloudWithSequence(next)
      }
    })
}

function schedulePersist(state: IdeStoreState) {
  const snap = extractSnapshot(state)
  // Immediately invalidate any in-flight startup/pull sync so local edits always win
  syncSeq += 1
  localSyncMeta = {
    ...localSyncMeta,
    localUpdatedAt: new Date().toISOString(),
    hasUnsyncedChanges: true,
  }
  pendingSnapshot = snap
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    const localSnap = pendingSnapshot
    pendingSnapshot = null
    persistTimer = null
    if (!localSnap) return
    void Promise.all([
      indexedDbWorkspaceRepository.save(localSnap),
      indexedDbWorkspaceRepository.saveSyncMeta(localSyncMeta),
    ]).finally(() => {
      useIdeStore.setState({ saving: false, lastSavedAt: new Date().toISOString() })
    })

    const backend = useConfigStore.getState().config.backend
    if (isCloudSyncReady(backend)) {
      pendingCloudSnapshot = localSnap
      if (cloudSyncTimer) clearTimeout(cloudSyncTimer)
      useIdeStore.setState({ cloudSyncState: 'syncing', cloudSyncMessage: '云端同步中…', cloudSyncAuthError: false })
      cloudSyncTimer = setTimeout(() => {
        const cloudSnap = pendingCloudSnapshot
        pendingCloudSnapshot = null
        cloudSyncTimer = null
        if (!cloudSnap) return
        void pushCloudWithSequence(cloudSnap)
      }, 650)
    }
  }, 280)
}

function clearPendingTimers() {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  if (cloudSyncTimer) {
    clearTimeout(cloudSyncTimer)
    cloudSyncTimer = null
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    const snapToSave = pendingSnapshot ?? pendingCloudSnapshot
    const hadPendingCloud = Boolean(pendingCloudSnapshot || (pendingSnapshot && isCloudSyncReady(useConfigStore.getState().config.backend)))
    clearPendingTimers()
    if (pendingSnapshot) {
      void indexedDbWorkspaceRepository.save(pendingSnapshot)
      pendingSnapshot = null
    }
    pendingCloudSnapshot = null
    if (hadPendingCloud && snapToSave) {
      const backend = useConfigStore.getState().config.backend
      if (isCloudSyncReady(backend)) {
        void pushCloudWorkspace(snapToSave, backend, { keepalive: true })
      }
    }
  })
}

const DEFAULT_PROBLEM_CODE: Partial<Record<LanguageId, string>> = {
  cpp: `#include <iostream>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    return 0;
}
`,
  c: `#include <stdio.h>

int main(void) {
    return 0;
}
`,
  python: `import sys


def solve() -> None:
    data = sys.stdin.read().strip()
    if data:
        print(data)


if __name__ == "__main__":
    solve()
`,
  typescript: `import * as fs from 'node:fs'

function solve(input: string): void {
  const trimmed = input.trim()
  if (trimmed) console.log(trimmed)
}

solve(fs.readFileSync(0, 'utf8'))
`,
  javascript: `const fs = require('node:fs')

function solve(input) {
  const trimmed = input.trim()
  if (trimmed) console.log(trimmed)
}

solve(fs.readFileSync(0, 'utf8'))
`,
  go: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	in := bufio.NewReader(os.Stdin)
	_ = in
	fmt.Println()
}
`,
  rust: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    let _ = io::stdin().read_to_string(&mut input);
    let trimmed = input.trim();
    if !trimmed.is_empty() {
        println!("{trimmed}");
    }
}
`,
  java: `import java.io.*;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        String line = br.readLine();
        if (line != null) {
            System.out.println(line);
        }
    }
}
`,
  shell: `#!/usr/bin/env bash
set -euo pipefail

cat
`,
}

export function getDefaultProblemCode(lang: LanguageId): string {
  return DEFAULT_PROBLEM_CODE[lang] ?? DEFAULT_PROBLEM_CODE.cpp!
}

function removeTabsForIds(
  s: IdeStoreState,
  removedTabIds: Set<string>,
): Pick<IdeStoreState, 'openTabs' | 'activeTabId' | 'splitTabId'> {
  const openTabs = s.openTabs.filter((t) => !removedTabIds.has(t.id))
  const activeTabId =
    s.activeTabId && removedTabIds.has(s.activeTabId) ? (openTabs[0]?.id ?? null) : s.activeTabId
  let splitTabId = s.splitTabId && removedTabIds.has(s.splitTabId) ? null : s.splitTabId
  if (splitTabId && splitTabId === activeTabId) splitTabId = null
  return { openTabs, activeTabId, splitTabId }
}

function resetCloudSyncStateInternal() {
  if (cloudSyncTimer) {
    clearTimeout(cloudSyncTimer)
    cloudSyncTimer = null
  }
  pendingCloudSnapshot = null
  queuedCloudSnap = null
  syncSeq += 1
  clearStoredWorkspaceEtag()
  const ready = isCloudSyncReady(useConfigStore.getState().config.backend)
  useIdeStore.setState({
    cloudSyncState: ready ? 'unverified' : 'local',
    cloudSyncMessage: '',
    cloudSyncAuthError: false,
    pendingCloudConflict: null,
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

  const scheduleUndoExpiry = () => {
    if (undoTimer) clearTimeout(undoTimer)
    undoTimer = setTimeout(() => {
      undoTimer = null
      useIdeStore.setState({ pendingUndo: null })
    }, 5000)
  }

  const deleteSingleEntity = (
    kind: 'file' | 'problem' | 'note' | 'whiteboard',
    entityId: string,
  ) => {
    const cur = get()
    const tabId = makeTabId(kind, entityId)
    const prevTab = cur.openTabs.find((t) => t.id === tabId)

    const collectionKey =
      kind === 'file'
        ? 'files'
        : kind === 'problem'
          ? 'problems'
          : kind === 'note'
            ? 'notes'
            : 'whiteboards'

    const list = cur[collectionKey] as { id: string }[]
    const idx = list.findIndex((item) => item.id === entityId)
    if (idx === -1) return

    const hasRunState = kind === 'file' || kind === 'problem'
    const prevRun = hasRunState ? cur.lastRunByRefId[entityId] : undefined

    const buildPendingUndo = (s: IdeStoreState): PendingUndo => {
      const common = {
        index: idx,
        tab: prevTab,
        wasActive: s.activeTabId === tabId,
        wasSplit: s.splitTabId === tabId,
      }
      if (kind === 'file') {
        const item = cur.files[idx]
        return {
          ...common,
          kind: 'file',
          label: `已删除文件「${item.name}」`,
          item,
          lastRunEntry: prevRun ? { refId: entityId, response: prevRun } : undefined,
        }
      }
      if (kind === 'problem') {
        const item = cur.problems[idx]
        return {
          ...common,
          kind: 'problem',
          label: `已删除题目「${item.title}」`,
          item,
          lastRunEntry: prevRun ? { refId: entityId, response: prevRun } : undefined,
        }
      }
      if (kind === 'note') {
        const item = cur.notes[idx]
        return {
          ...common,
          kind: 'note',
          label: `已删除笔记「${getDisplayTitle(item.title, UNTITLED_NOTE_TITLE)}」`,
          item,
        }
      }
      const item = cur.whiteboards[idx]
      return {
        ...common,
        kind: 'whiteboard',
        label: `已删除白板「${getDisplayTitle(item.title, UNTITLED_WHITEBOARD_TITLE)}」`,
        item,
      }
    }

    scheduleUndoExpiry()
    commit((s) => {
      const tabPatch = removeTabsForIds(s, new Set([tabId]))
      const patch: Partial<IdeStoreState> = {
        ...tabPatch,
        [collectionKey]: (s[collectionKey] as { id: string }[]).filter((x) => x.id !== entityId),
        pendingUndo: buildPendingUndo(s),
      }
      if (hasRunState) {
        const nextRuns = { ...s.lastRunByRefId }
        delete nextRuns[entityId]
        patch.lastRunByRefId = nextRuns
      }
      return patch
    })
  }

  return {
    ...initial,
    saving: false,
    lastSavedAt: null,
    cloudSyncState: isCloudSyncReady(useConfigStore.getState().config.backend) ? 'unverified' : 'local',
    cloudSyncMessage: '',
    cloudSyncAuthError: false,
    pendingCloudConflict: null,
    pendingUndo: null,
    runnerOpen: false,
    runnerTabId: null,
    aiOpen: false,
    settingsOpen: false,
    paletteOpen: false,
    running: false,
    stdinDraft: '',
    lastRunByRefId: {},
    diagnosticsByTarget: {},
    cursorLine: 1,

    hydrate: async () => {
      const [loadedSnap, loadedMeta] = await Promise.all([
        indexedDbWorkspaceRepository.load(),
        indexedDbWorkspaceRepository.loadSyncMeta(),
      ])
      localSyncMeta = loadedMeta
      const saved = sanitizeWorkspaceSnapshot(loadedSnap)
      const backend = useConfigStore.getState().config.backend
      if (saved) {
        set({
          ...saved,
          cloudSyncState: isCloudSyncReady(backend) ? 'unverified' : 'local',
        })
      } else {
        clearStoredWorkspaceEtag()
        set({
          cloudSyncState: isCloudSyncReady(backend) ? 'unverified' : 'local',
        })
      }
      if (isCloudSyncReady(backend)) {
        void get().syncFromCloud()
      }
    },

    flushPersistNow: async () => {
      clearPendingTimers()
      pendingSnapshot = null
      pendingCloudSnapshot = null
      const snap = extractSnapshot(get())
      set({ saving: true })
      await Promise.all([
        indexedDbWorkspaceRepository.save(snap),
        indexedDbWorkspaceRepository.saveSyncMeta(localSyncMeta),
      ])
      set({ saving: false, lastSavedAt: new Date().toISOString() })
      const backend = useConfigStore.getState().config.backend
      if (isCloudSyncReady(backend)) {
        await pushCloudWithSequence(snap)
      }
    },

    retryCloudSync: async () => {
      const backend = useConfigStore.getState().config.backend
      if (!isCloudSyncReady(backend)) {
        resetCloudSyncStateInternal()
        return { ok: false, message: '请先填写访问令牌' }
      }
      if (cloudSyncTimer) {
        clearTimeout(cloudSyncTimer)
        cloudSyncTimer = null
      }
      pendingCloudSnapshot = null
      const res = await pushCloudWithSequence(extractSnapshot(get()))
      return {
        ok: res.ok,
        message: res.ok ? '云端已同步' : res.error ?? '同步失败',
      }
    },

    resolveCloudConflict: async (choice) => {
      const conflict = get().pendingCloudConflict
      if (choice === 'keep-local') {
        set({ pendingCloudConflict: null })
        return get().retryCloudSync()
      }
      if (!conflict) {
        return get().syncFromCloud({ forcePull: true })
      }
      if (undoTimer) {
        clearTimeout(undoTimer)
        undoTimer = null
      }
      const nowIso = new Date().toISOString()
      localSyncMeta = {
        localUpdatedAt: nowIso,
        lastSyncedRemoteAt: conflict.remoteUpdatedAt ?? nowIso,
        hasUnsyncedChanges: false,
      }
      set({
        ...conflict.remoteSnapshot,
        pendingUndo: null,
        pendingCloudConflict: null,
        cloudSyncState: 'synced',
        cloudSyncMessage: '云端已同步',
        cloudSyncAuthError: false,
        lastSavedAt: nowIso,
      })
      await Promise.all([
        indexedDbWorkspaceRepository.save(conflict.remoteSnapshot),
        indexedDbWorkspaceRepository.saveSyncMeta(localSyncMeta),
      ])
      return { ok: true, message: '已采用云端工作区版本' }
    },

    syncFromCloud: async (options) => {
      const backend = useConfigStore.getState().config.backend
      if (!isCloudSyncReady(backend)) {
        resetCloudSyncStateInternal()
        return { ok: false, message: '请先填写访问令牌' }
      }
      const seq = ++syncSeq
      set({ cloudSyncState: 'syncing', cloudSyncMessage: '正在拉取云端数据…', cloudSyncAuthError: false })
      const res = await fetchCloudWorkspace(backend, options?.forcePull ? { etag: null } : undefined)
      if (seq !== syncSeq) return { ok: false, message: '同步已过期' }
      if (!res.ok) {
        const authErr = isAuthErrorMessage(res.error)
        set({
          cloudSyncState: 'error',
          cloudSyncMessage: res.error ?? '云端同步失败',
          cloudSyncAuthError: authErr,
        })
        return { ok: false, message: res.error ?? '云端同步失败' }
      }
      if (res.notModified) {
        if (localSyncMeta.hasUnsyncedChanges) {
          const pushed = await pushCloudWithSequence(extractSnapshot(get()))
          return {
            ok: pushed.ok,
            message: pushed.ok ? '已将本地未同步修改推送至云端' : pushed.error ?? '同步失败',
          }
        }
        set({
          cloudSyncState: 'synced',
          cloudSyncMessage: '云端已同步',
          cloudSyncAuthError: false,
          pendingCloudConflict: null,
        })
        return { ok: true, message: '云端工作区无变更' }
      }
      const cleanSnap = sanitizeWorkspaceSnapshot(res.snapshot)
      if (cleanSnap) {
        if (!options?.forcePull && localSyncMeta.hasUnsyncedChanges) {
          const remoteUnchanged =
            Boolean(localSyncMeta.lastSyncedRemoteAt) &&
            res.updatedAt === localSyncMeta.lastSyncedRemoteAt
          if (remoteUnchanged) {
            const pushed = await pushCloudWithSequence(extractSnapshot(get()))
            return {
              ok: pushed.ok,
              message: pushed.ok ? '检测到本地较新修改，已自动同步至云端' : pushed.error ?? '同步失败',
            }
          }
          set({
            cloudSyncState: 'conflict',
            cloudSyncMessage: '本地与云端均有修改',
            cloudSyncAuthError: false,
            pendingCloudConflict: {
              remoteSnapshot: cleanSnap,
              remoteUpdatedAt: res.updatedAt ?? null,
            },
          })
          return { ok: false, message: '检测到本地与云端均有改动，请在设置中选择保留本地或采用云端' }
        }

        if (undoTimer) {
          clearTimeout(undoTimer)
          undoTimer = null
        }
        const nowIso = new Date().toISOString()
        localSyncMeta = {
          localUpdatedAt: nowIso,
          lastSyncedRemoteAt: res.updatedAt ?? nowIso,
          hasUnsyncedChanges: false,
        }
        set({
          ...cleanSnap,
          pendingUndo: null,
          pendingCloudConflict: null,
          cloudSyncState: 'synced',
          cloudSyncMessage: '云端已同步',
          cloudSyncAuthError: false,
          lastSavedAt: nowIso,
        })
        await Promise.all([
          indexedDbWorkspaceRepository.save(cleanSnap),
          indexedDbWorkspaceRepository.saveSyncMeta(localSyncMeta),
        ])
        return { ok: true, message: '已从云端恢复最新工作区' }
      }
      // Server empty: initialize server with local snapshot
      const pushed = await pushCloudWorkspace(extractSnapshot(get()), backend)
      if (seq !== syncSeq) return { ok: false, message: '同步已过期' }
      if (pushed.ok) {
        localSyncMeta = {
          localUpdatedAt: localSyncMeta.localUpdatedAt ?? new Date().toISOString(),
          lastSyncedRemoteAt: pushed.updatedAt ?? new Date().toISOString(),
          hasUnsyncedChanges: false,
        }
        void indexedDbWorkspaceRepository.saveSyncMeta(localSyncMeta)
      }
      set({
        cloudSyncState: pushed.ok ? 'synced' : 'error',
        cloudSyncMessage: pushed.ok ? '云端已同步' : pushed.error ?? '同步失败',
        cloudSyncAuthError: !pushed.ok && isAuthErrorMessage(pushed.error),
      })
      return {
        ok: pushed.ok,
        message: pushed.ok ? '已将当前工作区初始化至云端' : pushed.error ?? '同步失败',
      }
    },

    exportWorkspaceJson: () => JSON.stringify(extractSnapshot(get()), null, 2),

    importWorkspaceJson: (raw) => {
      try {
        const parsed: unknown = JSON.parse(raw)
        const sanitized = sanitizeWorkspaceSnapshot(parsed)
        if (!sanitized) {
          return { ok: false, error: '无效的 FanCode v3 备份文件格式' }
        }
        set({ ...sanitized, saving: true, pendingUndo: null })
        schedulePersist(get())
        return { ok: true }
      } catch {
        return { ok: false, error: 'JSON 解析失败' }
      }
    },

    resetWorkspace: async () => {
      clearPendingTimers()
      pendingSnapshot = null
      pendingCloudSnapshot = null
      queuedCloudSnap = null
      localSyncMeta = {
        localUpdatedAt: null,
        lastSyncedRemoteAt: null,
        hasUnsyncedChanges: false,
      }
      syncSeq += 1
      if (undoTimer) {
        clearTimeout(undoTimer)
        undoTimer = null
      }
      await indexedDbWorkspaceRepository.clear()
      clearStoredWorkspaceEtag()
      const fresh = createInitialWorkspace()
      const ready = isCloudSyncReady(useConfigStore.getState().config.backend)
      set({
        ...fresh,
        lastRunByRefId: {},
        diagnosticsByTarget: {},
        runnerOpen: false,
        runnerTabId: null,
        aiOpen: false,
        settingsOpen: false,
        paletteOpen: false,
        saving: false,
        lastSavedAt: null,
        cloudSyncState: ready ? 'unverified' : 'local',
        cloudSyncMessage: '',
        cloudSyncAuthError: false,
        pendingCloudConflict: null,
        pendingUndo: null,
      })
    },

    undoLastDelete: () => {
      const pending = get().pendingUndo
      if (!pending) return
      if (undoTimer) {
        clearTimeout(undoTimer)
        undoTimer = null
      }
      commit((s) => {
        const insertAt = <T,>(arr: T[], idx: number, val: T): T[] => {
          const copy = arr.slice()
          copy.splice(Math.max(0, Math.min(idx, copy.length)), 0, val)
          return copy
        }

        if (pending.kind === 'folder') {
          const folders = s.folders.includes(pending.folderName)
            ? s.folders
            : insertAt(s.folders, pending.folderIndex, pending.folderName)
          let files = s.files
          for (const entry of pending.files) {
            if (!files.some((f) => f.id === entry.item.id)) {
              files = insertAt(files, entry.index, entry.item)
            }
          }
          const openTabs = [...s.openTabs]
          for (const tab of pending.tabs) {
            if (!openTabs.some((t) => t.id === tab.id)) {
              openTabs.push(tab)
            }
          }
          const activeTabId =
            pending.prevActiveTabId && openTabs.some((t) => t.id === pending.prevActiveTabId)
              ? pending.prevActiveTabId
              : s.activeTabId
          let splitTabId =
            pending.prevSplitTabId && openTabs.some((t) => t.id === pending.prevSplitTabId)
              ? pending.prevSplitTabId
              : s.splitTabId
          if (splitTabId && splitTabId === activeTabId) splitTabId = null
          const lastRunByRefId = pending.lastRunEntries.length
            ? {
                ...s.lastRunByRefId,
                ...Object.fromEntries(pending.lastRunEntries.map((e) => [e.refId, e.response])),
              }
            : s.lastRunByRefId
          return {
            folders,
            files,
            openTabs,
            activeTabId,
            splitTabId,
            lastRunByRefId,
            pendingUndo: null,
          }
        }

        const openTabs =
          pending.tab && !s.openTabs.some((t) => t.id === pending.tab!.id)
            ? [...s.openTabs, pending.tab]
            : s.openTabs
        const activeTabId = pending.wasActive && pending.tab ? pending.tab.id : s.activeTabId
        let splitTabId = pending.wasSplit && pending.tab ? pending.tab.id : s.splitTabId
        if (splitTabId && splitTabId === activeTabId) splitTabId = null

        const basePatch: Partial<IdeStoreState> = {
          openTabs,
          activeTabId,
          splitTabId,
          pendingUndo: null,
        }

        if (pending.kind === 'file') {
          const files = s.files.some((f) => f.id === pending.item.id)
            ? s.files
            : insertAt(s.files, pending.index, pending.item)
          const lastRunByRefId = pending.lastRunEntry
            ? { ...s.lastRunByRefId, [pending.lastRunEntry.refId]: pending.lastRunEntry.response }
            : s.lastRunByRefId
          return { ...basePatch, files, lastRunByRefId }
        }
        if (pending.kind === 'problem') {
          const problems = s.problems.some((p) => p.id === pending.item.id)
            ? s.problems
            : insertAt(s.problems, pending.index, pending.item)
          const lastRunByRefId = pending.lastRunEntry
            ? { ...s.lastRunByRefId, [pending.lastRunEntry.refId]: pending.lastRunEntry.response }
            : s.lastRunByRefId
          return { ...basePatch, problems, lastRunByRefId }
        }
        if (pending.kind === 'note') {
          const notes = s.notes.some((n) => n.id === pending.item.id)
            ? s.notes
            : insertAt(s.notes, pending.index, pending.item)
          return { ...basePatch, notes }
        }
        const whiteboards = s.whiteboards.some((w) => w.id === pending.item.id)
          ? s.whiteboards
          : insertAt(s.whiteboards, pending.index, pending.item)
        return { ...basePatch, whiteboards }
      })
    },

    dismissUndo: () => {
      if (undoTimer) {
        clearTimeout(undoTimer)
        undoTimer = null
      }
      set({ pendingUndo: null })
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
        const splitTabId = reconcileSplitOnActivate(openTabs, s.activeTabId, s.splitTabId, id)
        return { openTabs, activeTabId: id, splitTabId, runnerTabId: null }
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
        let splitTabId = s.splitTabId === tabId ? null : s.splitTabId
        if (splitTabId && splitTabId === activeTabId) {
          splitTabId = null
        }
        const runnerTabId = s.runnerTabId === tabId ? null : s.runnerTabId
        return { openTabs, activeTabId, splitTabId, runnerTabId }
      }),

    setActiveTab: (tabId) =>
      commit((s) => {
        if (!s.openTabs.some((t) => t.id === tabId)) return {}
        const splitTabId = reconcileSplitOnActivate(s.openTabs, s.activeTabId, s.splitTabId, tabId)
        return { activeTabId: tabId, splitTabId, runnerTabId: null }
      }),

    toggleSplitTab: (tabId) =>
      commit((s) => {
        if (!tabId) return { splitTabId: null }
        if (s.splitTabId === tabId) return { splitTabId: null }
        if (tabId === s.activeTabId) return {}
        if (!s.openTabs.some((t) => t.id === tabId)) return {}
        return { splitTabId: tabId }
      }),

    quickSplitWhiteboard: () =>
      commit((s) => {
        const wb = s.whiteboards[0]
        if (!wb) return {}
        const wbTabId = makeTabId('whiteboard', wb.id)
        const exists = s.openTabs.some((t) => t.id === wbTabId)
        const openTabs: IdeTab[] = exists
          ? s.openTabs
          : [...s.openTabs, { id: wbTabId, kind: 'whiteboard', refId: wb.id }]

        // If whiteboard is already the active tab, split it against another open tab when one exists
        if (s.activeTabId === wbTabId) {
          if (s.splitTabId && s.splitTabId !== wbTabId) {
            return { openTabs, splitTabId: null }
          }
          const other = openTabs.find((t) => t.id !== wbTabId)
          return other ? { openTabs, splitTabId: other.id } : { openTabs }
        }

        // If no active tab at all, just activate whiteboard
        if (!s.activeTabId) {
          return { openTabs, activeTabId: wbTabId, splitTabId: null }
        }

        // Otherwise toggle whiteboard as the right split pane in one atomic commit
        const nextSplit = s.splitTabId === wbTabId ? null : wbTabId
        return { openTabs, splitTabId: nextSplit }
      }),

    createFolder: (name) => {
      const clean = name.trim().replace(/^\/+|\/+$/g, '')
      if (!clean) return
      commit((s) => (s.folders.includes(clean) ? {} : { folders: [...s.folders, clean] }))
    },

    renameFolder: (oldName, nextName) => {
      const clean = nextName.trim().replace(/^\/+|\/+$/g, '')
      if (!clean || clean === oldName) return
      commit((s) => {
        const hasFolder = s.folders.includes(oldName) || s.files.some((f) => f.folder === oldName)
        if (!hasFolder || s.folders.includes(clean)) return {}
        const folders = s.folders.includes(oldName)
          ? s.folders.map((d) => (d === oldName ? clean : d))
          : [...s.folders, clean]
        const files = s.files.map((f) =>
          f.folder === oldName ? { ...f, folder: clean, updatedAt: todayStr() } : f,
        )
        return { folders, files }
      })
    },

    deleteFolder: (folderName) => {
      const cur = get()
      const folderIndex = cur.folders.findIndex((d) => d === folderName)
      const removedFiles = cur.files
        .map((item, index) => ({ item, index }))
        .filter((entry) => entry.item.folder === folderName)
      if (folderIndex === -1 && removedFiles.length === 0) return
      const removedFileIds = new Set(removedFiles.map((e) => e.item.id))
      const removedTabIds = new Set(removedFiles.map((e) => makeTabId('file', e.item.id)))
      const removedTabs = cur.openTabs.filter((t) => removedTabIds.has(t.id))
      const lastRunEntries = removedFiles
        .map((e) => {
          const response = cur.lastRunByRefId[e.item.id]
          return response ? { refId: e.item.id, response } : null
        })
        .filter((e): e is { refId: string; response: ExecuteResponse } => e !== null)
      const label =
        removedFiles.length > 0
          ? `已删除文件夹「${folderName}」（含 ${removedFiles.length} 个文件）`
          : `已删除文件夹「${folderName}」`
      scheduleUndoExpiry()
      commit((s) => {
        const openTabs = s.openTabs.filter((t) => !removedTabIds.has(t.id))
        const activeTabId =
          s.activeTabId && removedTabIds.has(s.activeTabId) ? (openTabs[0]?.id ?? null) : s.activeTabId
        let splitTabId = s.splitTabId && removedTabIds.has(s.splitTabId) ? null : s.splitTabId
        if (splitTabId && splitTabId === activeTabId) splitTabId = null
        const nextRuns = { ...s.lastRunByRefId }
        for (const id of removedFileIds) {
          delete nextRuns[id]
        }
        return {
          folders: s.folders.filter((d) => d !== folderName),
          files: s.files.filter((f) => !removedFileIds.has(f.id)),
          openTabs,
          activeTabId,
          splitTabId,
          lastRunByRefId: nextRuns,
          pendingUndo: {
            kind: 'folder',
            label,
            folderName,
            folderIndex: folderIndex === -1 ? s.folders.length : folderIndex,
            files: removedFiles,
            tabs: removedTabs,
            prevActiveTabId: s.activeTabId && removedTabIds.has(s.activeTabId) ? s.activeTabId : null,
            prevSplitTabId: s.splitTabId && removedTabIds.has(s.splitTabId) ? s.splitTabId : null,
            lastRunEntries,
          },
        }
      })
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

    deleteFile: (fileId) => deleteSingleEntity('file', fileId),

    createProblem: (input) => {
      const nextCode = String(get().problems.length + 1)
      const lang = input.language ?? 'cpp'
      const defaultCode = getDefaultProblemCode(lang)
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

    deleteProblem: (problemId) => deleteSingleEntity('problem', problemId),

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

    deleteNote: (noteId) => deleteSingleEntity('note', noteId),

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

    renameWhiteboard: (boardId, nextTitle) =>
      commit((s) => ({
        whiteboards: s.whiteboards.map((w) =>
          w.id === boardId ? { ...w, title: nextTitle, updatedAt: todayStr() } : w,
        ),
      })),

    updateWhiteboardScene: (boardId, sceneData) =>
      commit((s) => ({
        whiteboards: s.whiteboards.map((w) =>
          w.id === boardId ? { ...w, sceneData, updatedAt: todayStr() } : w,
        ),
      })),

    deleteWhiteboard: (boardId) => deleteSingleEntity('whiteboard', boardId),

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
      if (s.running) return null
      const targetTabId = options?.tabId ?? s.activeTabId
      const targetTab = s.openTabs.find((t) => t.id === targetTabId)
      if (!targetTab || (targetTab.kind !== 'file' && targetTab.kind !== 'problem')) return null

      const prob =
        targetTab.kind === 'problem' ? s.problems.find((p) => p.id === targetTab.refId) : null
      const file =
        targetTab.kind === 'file' ? s.files.find((f) => f.id === targetTab.refId) : null

      const isProblem = targetTab.kind === 'problem'
      const rawLanguage = isProblem ? prob?.language : file?.language
      if (!rawLanguage || !isRunnableLanguage(rawLanguage)) return null

      const targetId = isProblem ? prob!.id : file!.id
      const runMode: ExecuteRunMode = isProblem ? (options?.mode ?? 'cases') : 'stdin'
      const entryFile = isProblem
        ? rawLanguage === 'cpp'
          ? 'main.cpp'
          : `main.${rawLanguage}`
        : file!.name
      const normalizedLang = rawLanguage === 'cpp' ? 'c++20' : rawLanguage
      const allCases = isProblem ? prob!.cases : []
      const targetCases =
        runMode === 'stdin'
          ? []
          : options?.singleCaseId
            ? allCases.filter((c) => c.id === options.singleCaseId)
            : allCases
      const targetTitle = isProblem
        ? `#${prob!.code} ${prob!.title}`
        : file!.folder
          ? `${file!.folder}/${file!.name}`
          : file!.name
      // For C/C++ standalone files, attach only the entry file plus same-folder headers so sibling
      // .cpp/.c files with their own main() don't cause duplicate symbol link errors.
      const isCppLikeFile = !isProblem && (rawLanguage === 'cpp' || rawLanguage === 'c')
      const workspaceFiles = isProblem
        ? undefined
        : s.files
            .filter((f) => {
              if (f.folder !== file!.folder) return false
              if (!isCppLikeFile) return true
              return f.id === file!.id || /\.(?:h|hpp|hh|hxx)$/i.test(f.name)
            })
            .map((f) => ({ path: f.name, content: f.content }))

      const backend = useConfigStore.getState().config.backend
      set({ running: true, runnerOpen: true, runnerTabId: targetTab.id })

      try {
        let res: ExecuteResponse
        try {
          res = await executeCode(
            {
              problemId: targetId,
              code: isProblem ? prob!.solutionCode : file!.content,
              entryFile,
              files: workspaceFiles,
              language: normalizedLang,
              compiler: 'g++',
              flags: '-O2 -Wall',
              timeLimitMs: 2000,
              memLimitMb: 256,
              stdin: options?.stdin ?? s.stdinDraft,
              cases: allCases,
              singleCaseId: runMode === 'stdin' ? undefined : options?.singleCaseId,
              runMode,
            },
            backend,
          )
        } catch (err) {
          res = buildRunErrorResponse(
            err,
            resolveCompilerCommand('g++', normalizedLang, '-O2 -Wall', entryFile),
            targetCases,
          )
          set((cur) => ({
            runnerOpen: true,
            lastRunByRefId: { ...cur.lastRunByRefId, [targetId]: res },
          }))
          return res
        }

        const record: RunRecord = {
          id: makeId('run'),
          targetId,
          targetKind: isProblem ? 'problem' : 'file',
          targetTitle,
          language: rawLanguage,
          status: !res.compileOk
            ? 'compile-error'
            : !res.verified
              ? 'preview'
              : runMode === 'stdin'
                ? res.runOk === false
                  ? 'fail'
                  : 'pass'
                : res.passed === res.total
                  ? 'pass'
                  : 'fail',
          verified: res.verified,
          passed: res.passed,
          total: res.total,
          ms: res.ms,
          createdAt: new Date().toISOString(),
        }

        if (isProblem && runMode !== 'stdin') {
          const caseMap = new Map(res.caseResults.map((r) => [r.caseId, r]))
          commit((cur) => ({
            problems: cur.problems.map((p) => {
              if (p.id !== targetId) return p
              const nextCases = p.cases.map((c) => {
                const matched = caseMap.get(c.id)
                return matched
                  ? { ...c, status: matched.status, actual: matched.actual, ms: matched.ms }
                  : c
              })
              let nextStatus: ProblemStatus = p.status
              if (res.verified && res.compileOk && res.total > 0 && res.passed === res.total) {
                nextStatus = '已完成'
              } else if (p.status === '未开始') {
                nextStatus = '练习中'
              }
              return { ...p, cases: nextCases, status: nextStatus, updatedAt: todayStr() }
            }),
            runHistory: [record, ...cur.runHistory].slice(0, 200),
          }))
        } else {
          commit((cur) => ({
            runHistory: [record, ...cur.runHistory].slice(0, 200),
          }))
        }

        set((cur) => ({
          lastRunByRefId: { ...cur.lastRunByRefId, [targetId]: res },
          diagnosticsByTarget: { ...cur.diagnosticsByTarget, [targetId]: res.diagnostics },
        }))
        return res
      } finally {
        set({ running: false })
      }
    },
  }
})

// Immediately clear stale cloud sync state whenever backend connection settings change
let prevBackendKey = JSON.stringify(useConfigStore.getState().config.backend)
useConfigStore.subscribe((state) => {
  const nextKey = JSON.stringify(state.config.backend)
  if (nextKey !== prevBackendKey) {
    prevBackendKey = nextKey
    resetCloudSyncStateInternal()
  }
})
