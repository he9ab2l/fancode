import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Menu, Select, Switch } from 'glisse'
import AppShell from '../components/AppShell'
import LinkButton from '../components/LinkButton'
import CodeBlock from '../components/CodeBlock'
import {
  Play,
  Bug,
  Plus,
  Folder,
  FileCode,
  ChevronDown,
  ChevronRight,
  Check,
  X,
  Copy,
  Trash,
  More,
  Save,
  CloudCheck,
  Clock,
  Search,
  CheckCircle,
  ArrowUpRight,
} from '../components/Icons'
import { workspaces } from '../lib/data'
import './ide.css'

type FileNode = { id: string; name: string; kind: 'cpp' | 'h' | 'txt' | 'md'; lines: string[] }

const files: FileNode[] = [
  {
    id: 'main',
    name: 'main.cpp',
    kind: 'cpp',
    lines: [
      '#include <bits/stdc++.h>',
      'using namespace std;',
      '',
      'vector<int> twoSum(vector<int>& nums, int target) {',
      '  unordered_map<int, int> seen;',
      '  for (int i = 0; i < (int)nums.size(); ++i) {',
      '    int need = target - nums[i];',
      '    if (seen.count(need)) {',
      '      return { seen[need], i };',
      '    }',
      '    seen[nums[i]] = i;',
      '  }',
      '  return {};',
      '}',
      '',
      'int main() {',
      '  ios::sync_with_stdio(false);',
      '  cin.tie(nullptr);',
      '',
      '  vector<int> nums = { 2, 7, 11, 15 };',
      '  auto ans = twoSum(nums, 9);',
      '  cout << ans[0] << " " << ans[1] << "\\n";',
      '  return 0;',
      '}',
    ],
  },
  {
    id: 'solution',
    name: 'solution.h',
    kind: 'h',
    lines: [
      '#pragma once',
      '#include <vector>',
      '',
      '// 两数之和：返回下标对，保证有解。',
      'std::vector<int> twoSum(std::vector<int>& nums, int target);',
    ],
  },
  {
    id: 'tests',
    name: 'tests.txt',
    kind: 'txt',
    lines: ['case_01  2 7 11 15  /  9   -> 0 1', 'case_02  3 2 4       /  6   -> 1 2', 'case_03  3 3         /  6   -> 0 1'],
  },
  {
    id: 'notes',
    name: 'notes.md',
    kind: 'md',
    lines: ['# 两数之和 · 思路', '', '哈希表一次遍历：先查补数，再存当前值。', '', '- 时间 O(n)', '- 空间 O(n)', '- 易错：先存后查会把同一个下标用两次'],
  },
]

const cases = [
  { id: 'case_01', name: '样例一', expect: '0 1', got: '0 1', ms: 0.8, mem: '1.4 MB', state: 'pass' },
  { id: 'case_02', name: '重复值', expect: '1 2', got: '1 2', ms: 0.7, mem: '1.4 MB', state: 'pass' },
  { id: 'case_03', name: '同值两次', expect: '0 1', got: '0 1', ms: 0.6, mem: '1.4 MB', state: 'pass' },
  { id: 'case_04', name: '大数组', expect: '—', got: '—', ms: 0, mem: '—', state: 'idle' },
] as const

const runLog = [
  { t: '编译', text: 'clang++ -std=c++20 -O2 -Wall main.cpp -o main', tone: 'cmd' },
  { t: '', text: '编译成功 · 0.42s · 无警告', tone: 'ok' },
  { t: '运行', text: './main < case_01.in', tone: 'cmd' },
  { t: '', text: '0 1', tone: 'out' },
  { t: '', text: '进程退出码 0 · 0.8 ms · 1.4 MB', tone: 'meta' },
]

export default function IdeApp() {
  const [activeId, setActiveId] = useState('main')
  const [openIds, setOpenIds] = useState(['main', 'solution', 'tests'])
  const [breakpoints] = useState<number[]>([8, 9])
  const cursor = 8
  const [running, setRunning] = useState(false)
  const [termTab, setTermTab] = useState('输出')
  const [stdin, setStdin] = useState('4\n2 7 11 15\n9')
  const [treeQuery, setTreeQuery] = useState('')
  const [panel, setPanel] = useState('cases')
  const [ws, setWs] = useState('two-sum')
  const [dirty, setDirty] = useState(false)
  const editorRef = useRef<HTMLDivElement>(null)

  const active = files.find((f) => f.id === activeId)!

  useEffect(() => {
    if (!dirty) return
    const t = setTimeout(() => setDirty(false), 1200)
    return () => clearTimeout(t)
  }, [dirty])

  const run = () => {
    setRunning(true)
    setTermTab('输出')
    setTimeout(() => setRunning(false), 820)
  }

  const openFile = (id: string) => {
    setActiveId(id)
    setOpenIds((ids) => (ids.includes(id) ? ids : [...ids, id]))
  }

  const closeTab = (id: string) => {
    setOpenIds((ids) => {
      const next = ids.filter((x) => x !== id)
      if (id === activeId && next.length) setActiveId(next[next.length - 1])
      return next.length ? next : ['main']
    })
  }

  const filteredFiles = useMemo(
    () => files.filter((f) => f.name.toLowerCase().includes(treeQuery.toLowerCase())),
    [treeQuery],
  )

  const newFileMenu = [
    { label: '新建源文件', onSelect: () => setDirty(true) },
    { label: '新建文件夹', onSelect: () => setDirty(true) },
    'separator' as const,
    { label: '导入题目模板', onSelect: () => setDirty(true) },
  ]

  return (
    <AppShell
      title="代码实验室"
      subtitle={`${ws} · ${active.name}`}
      flush
      tools={
        <>
          <Select
            aria-label="切换工作区"
            size="sm"
            items={workspaces.map((w) => ({ value: w.id, label: w.name }))}
            value={workspaces.find((w) => w.name === ws)?.id ?? 'ws-1'}
            onValueChange={(v) => setWs(workspaces.find((w) => w.id === v)?.name ?? ws)}
          />
          <LinkButton to="/debug" icon={<Bug />}>
            调试
          </LinkButton>
          <Button size="sm" variant="filled" icon={<Play />} onClick={run} loading={running}>
            运行
          </Button>
        </>
      }
    >
      <div className="ide page">
        {/* ------------------------------------------------------- explorer */}
        <aside className="ide-nav">
          <div className="ide-nav-head">
            <span className="eyebrow">工作区</span>
            <Menu aria-label="文件操作" items={newFileMenu} icon={<Plus size={14} />} align="end" />
          </div>

          <label className="ide-nav-search">
            <Search size={12} />
            <input
              value={treeQuery}
              onChange={(e) => setTreeQuery(e.target.value)}
              placeholder="筛选文件"
              aria-label="筛选文件"
            />
          </label>

          <div className="ide-tree">
            <button className="ide-folder" type="button">
              <ChevronDown size={12} />
              <Folder size={13} />
              <span>two-sum</span>
              <i>4</i>
            </button>
            {filteredFiles.map((f) => (
              <button
                className={`ide-file${activeId === f.id ? ' is-open' : ''}`}
                key={f.id}
                type="button"
                onClick={() => openFile(f.id)}
              >
                <FileCode size={13} className={`ftype ${f.kind}`} />
                <span>{f.name}</span>
                <em>{f.lines.length}</em>
              </button>
            ))}

            <button className="ide-folder is-collapsed" type="button">
              <ChevronRight size={12} />
              <Folder size={13} />
              <span>测试用例</span>
              <i>{cases.length}</i>
            </button>
            <button className="ide-folder is-collapsed" type="button">
              <ChevronRight size={12} />
              <Folder size={13} />
              <span>运行历史</span>
              <i>12</i>
            </button>
          </div>

          <div className="ide-nav-list">
            <span className="eyebrow">其他工作区</span>
            {workspaces.slice(1).map((w) => (
              <button className="ide-ws" key={w.id} type="button" onClick={() => setWs(w.name)}>
                <span className={`ide-ws-dot${w.name === ws ? ' is-on' : ''}`} aria-hidden="true" />
                <span className="truncate">{w.name}</span>
                <em>{w.runs}</em>
              </button>
            ))}
          </div>

          <div className="ide-nav-foot">
            <div className={`ide-save${dirty ? ' is-saving' : ''}`}>
              {dirty ? (
                <>
                  <Save size={12} />
                  <span>保存中…</span>
                </>
              ) : (
                <>
                  <CloudCheck size={12} />
                  <span>已保存 · 20:41</span>
                </>
              )}
            </div>
            <button className="ide-version" type="button">
              <Clock size={12} /> 12 个历史版本
            </button>
          </div>
        </aside>

        {/* --------------------------------------------------------- editor */}
        <section className="ide-editor" aria-label="代码编辑器">
          <div className="ide-tabs">
            {openIds.map((id) => {
              const f = files.find((x) => x.id === id)
              if (!f) return null
              return (
                <div key={id} className={`ide-tab${id === activeId ? ' is-active' : ''}`}>
                  <button type="button" className="ide-tab-main" onClick={() => setActiveId(id)}>
                    <FileCode size={12} className={`ftype ${f.kind}`} />
                    <span>{f.name}</span>
                  </button>
                  <button
                    type="button"
                    className="ide-tab-x"
                    aria-label={`关闭 ${f.name}`}
                    onClick={() => closeTab(id)}
                  >
                    <X size={10} />
                  </button>
                </div>
              )
            })}
            <div className="ide-tabs-grow" />
            <button className="ide-tab-action" type="button" aria-label="新建文件" onClick={() => setDirty(true)}>
              <Plus size={13} />
            </button>
            <Menu
              aria-label="编辑器选项"
              items={[
                { label: '格式化文档', onSelect: () => setDirty(true) },
                { label: '复制全部代码', onSelect: () => setDirty(true) },
                { label: '导出为 .cpp', onSelect: () => setDirty(true) },
                'separator' as const,
                { label: '保存为模板', onSelect: () => setDirty(true) },
              ]}
              icon={<More size={14} />}
              align="end"
            />
          </div>

          <div className="ide-editor-bar">
            <div className="ide-crumbs">
              <span>two-sum</span>
              <ChevronRight size={11} />
              <span className="mono">{active.name}</span>
              <ChevronRight size={11} />
              <span className="muted mono">twoSum()</span>
            </div>
            <span className="ide-editor-grow" />
            <span className="chip chip-outline">C++20</span>
            <span className="chip chip-outline">Clang 18</span>
            <span className="chip chip-outline">-O2 -Wall</span>
          </div>

          <div className="ide-code" ref={editorRef}>
            <CodeBlock lines={active.lines} active={cursor} breakpoints={breakpoints} />
          </div>

          <div className="ide-status">
            <span className="ide-status-item mono">Ln {cursor}, Col 5</span>
            <span className="ide-status-item">UTF-8</span>
            <span className="ide-status-item">Spaces: 2</span>
            <span className="ide-status-grow" />
            <span className="ide-status-item ok">
              <CheckCircle size={11} /> 编译通过
            </span>
            <span className="ide-status-item">{breakpoints.length} 个断点</span>
          </div>

          {/* ------------------------------------------------------- terminal */}
          <div className="ide-term">
            <div className="ide-term-tabs">
              {['输出', '问题', '测试', '调试控制台'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={termTab === t ? 'is-active' : ''}
                  onClick={() => setTermTab(t)}
                >
                  {t}
                </button>
              ))}
              <div className="ide-term-grow" />
              <span className="ide-term-meta num">退出码 0 · 0.8 ms</span>
              <button className="ide-term-btn" type="button">
                <Copy size={12} /> 复制
              </button>
              <button className="ide-term-btn" type="button">
                <Trash size={12} /> 清空
              </button>
            </div>

            <div className="ide-term-body">
              {running && (
                <div className="ide-term-running">
                  <span className="pulse" aria-hidden="true" /> 正在编译并运行…
                </div>
              )}
              {!running && termTab === '输出' && (
                <div className="ide-log">
                  {runLog.map((l, i) => (
                    <div className={`ide-log-line t-${l.tone}`} key={i}>
                      {l.t && <span className="ide-log-tag">{l.t}</span>}
                      <code>{l.text}</code>
                    </div>
                  ))}
                </div>
              )}
              {!running && termTab === '问题' && (
                <div className="ide-empty-ok">
                  <CheckCircle size={15} />
                  <b>没有发现问题</b>
                  <span>clang-tidy 与 -Wall 均未报告警告。</span>
                </div>
              )}
              {!running && termTab === '测试' && (
                <div className="ide-term-tests">
                  {cases.map((c) => (
                    <div className="ide-term-test" key={c.id}>
                      <span className={`tstat ${c.state}`}>
                        {c.state === 'pass' ? <Check size={11} /> : <Clock size={11} />}
                      </span>
                      <b>{c.id}</b>
                      <code>{c.got}</code>
                      <span className="faint num">{c.ms} ms</span>
                    </div>
                  ))}
                </div>
              )}
              {!running && termTab === '调试控制台' && (
                <div className="ide-log">
                  <div className="ide-log-line t-cmd">
                    <span className="ide-log-tag">lldb</span>
                    <code>breakpoint set --line 8</code>
                  </div>
                  <div className="ide-log-line t-meta">
                    <code>Breakpoint 1: where = main, address = 0x0000000100003f20</code>
                  </div>
                  <div className="ide-log-line t-meta">
                    <code>提示：连接真实执行环境后，这里显示变量与调用栈。</code>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------ inspector */}
        <aside className="ide-side">
          <div className="ide-side-tabs" role="tablist" aria-label="侧栏面板">
            {[
              { id: 'cases', label: '用例' },
              { id: 'input', label: '输入' },
              { id: 'config', label: '配置' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={panel === t.id}
                className={panel === t.id ? 'is-active' : ''}
                onClick={() => setPanel(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {panel === 'cases' && (
            <div className="ide-side-body">
              <div className="ide-side-head">
                <span className="eyebrow">测试用例</span>
                <span className="chip chip-ok">
                  {cases.filter((c) => c.state === 'pass').length} / {cases.length}
                </span>
              </div>
              <div className="ide-cases">
                {cases.map((c) => (
                  <div className={`ide-case${c.state === 'pass' ? ' is-pass' : ''}`} key={c.id}>
                    <div className="ide-case-top">
                      <span className={`tstat ${c.state}`}>
                        {c.state === 'pass' ? <Check size={11} /> : <Clock size={11} />}
                      </span>
                      <b>{c.id}</b>
                      <em>{c.name}</em>
                      <More size={12} className="ide-case-more" />
                    </div>
                    <div className="ide-case-io">
                      <div>
                        <span>期望</span>
                        <code>{c.expect}</code>
                      </div>
                      <div>
                        <span>实际</span>
                        <code>{c.got}</code>
                      </div>
                      <div>
                        <span>耗时</span>
                        <code>{c.ms ? `${c.ms} ms` : '—'}</code>
                      </div>
                      <div>
                        <span>内存</span>
                        <code>{c.mem}</code>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Button size="sm" icon={<Plus />} style={{ width: '100%', marginTop: 8 }}>
                新建用例
              </Button>
              <Button size="sm" variant="filled" icon={<Play />} style={{ width: '100%', marginTop: 6 }} onClick={run}>
                运行全部用例
              </Button>
            </div>
          )}

          {panel === 'input' && (
            <div className="ide-side-body">
              <div className="ide-side-head">
                <span className="eyebrow">标准输入</span>
                <span className="faint">case_01.in</span>
              </div>
              <textarea
                className="ide-stdin"
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                aria-label="标准输入"
                rows={9}
                spellCheck={false}
              />
              <div className="ide-side-actions">
                <Button size="sm" icon={<Save />}>
                  保存为用例
                </Button>
                <Button size="sm" icon={<Copy />}>
                  复制
                </Button>
              </div>
              <div className="ide-side-head" style={{ marginTop: 14 }}>
                <span className="eyebrow">运行参数</span>
              </div>
              <label className="ide-switch">
                <span>运行时读取标准输入</span>
                <Switch aria-label="运行时读取标准输入" defaultChecked />
              </label>
              <label className="ide-switch">
                <span>超时后终止进程</span>
                <Switch aria-label="超时后终止进程" defaultChecked />
              </label>
            </div>
          )}

          {panel === 'config' && (
            <div className="ide-side-body">
              <div className="ide-side-head">
                <span className="eyebrow">编译配置</span>
              </div>
              <div className="ide-form">
                <label>
                  <span>语言标准</span>
                  <Select
                    aria-label="语言标准"
                    size="sm"
                    items={[
                      { value: '17', label: 'C++17' },
                      { value: '20', label: 'C++20' },
                      { value: '23', label: 'C++23' },
                      { value: 'c11', label: 'C11' },
                    ]}
                    defaultValue="20"
                  />
                </label>
                <label>
                  <span>编译器</span>
                  <Select
                    aria-label="编译器"
                    size="sm"
                    items={[
                      { value: 'clang', label: 'Clang 18' },
                      { value: 'gcc', label: 'GCC 13' },
                    ]}
                    defaultValue="clang"
                  />
                </label>
                <label>
                  <span>编译参数</span>
                  <input className="ide-input mono" defaultValue="-O2 -Wall -Wextra" aria-label="编译参数" />
                </label>
                <div className="ide-form-grid">
                  <label>
                    <span>时间限制</span>
                    <input className="ide-input num" defaultValue="2000" aria-label="时间限制（毫秒）" />
                  </label>
                  <label>
                    <span>内存限制</span>
                    <input className="ide-input num" defaultValue="256" aria-label="内存限制（MB）" />
                  </label>
                </div>
              </div>
              <div className="ide-side-head" style={{ marginTop: 16 }}>
                <span className="eyebrow">关联</span>
              </div>
              <div className="ide-kv">
                <span>题目</span>
                <Link to="/problems" className="ide-kv-link">
                  #001 两数之和 <ArrowUpRight size={11} />
                </Link>
              </div>
              <div className="ide-kv">
                <span>画板</span>
                <Link to="/canvas" className="ide-kv-link">
                  思路推演 <ArrowUpRight size={11} />
                </Link>
              </div>
              <div className="ide-kv">
                <span>创建</span>
                <b>11 月 28 日</b>
              </div>
              <div className="ide-kv">
                <span>最近运行</span>
                <b>12 分钟前</b>
              </div>
            </div>
          )}
        </aside>
      </div>
    </AppShell>
  )
}
