import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Menu, SegmentedControl, Switch, Input } from 'glisse'
import AppShell from '../components/AppShell'
import CodeBlock from '../components/CodeBlock'
import {
  Play,
  Pause,
  Restart,
  StepOver,
  StepIn,
  StepOut,
  Plus,
  X,
  More,
  ChevronDown,
  ChevronRight,
  Sparkle,
  Layers,
  ArrowUpRight,
  Clock,
  Copy,
  Trash,
} from '../components/Icons'
import './debug.css'

const code = [
  '#include <vector>',
  '#include <unordered_map>',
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
  '  vector<int> nums = { 2, 7, 11, 15 };',
  '  auto ans = twoSum(nums, 9);',
  '  return 0;',
  '}',
]

type Var = { name: string; type: string; value: string; changed?: boolean }

type Frame = {
  id: number
  line: number
  label: string
  note: string
  stack: { fn: string; at: string; active?: boolean }[]
  vars: Var[]
  heap: { addr: string; label: string; items: string[]; hot?: number } | null
  ptr: { name: string; addr: string; target: string; deref: string } | null
  events: { label: string; kind: 'call' | 'assign' | 'branch' | 'return' }[]
  elapsed: string
}

const frames: Frame[] = [
  {
    id: 0,
    line: 17,
    label: 'main 准备调用 twoSum',
    note: 'nums 在栈上，容量 4；target = 9。参数按引用传递，函数内修改会影响 main 中的对象。',
    stack: [{ fn: 'main()', at: ':17', active: true }],
    vars: [
      { name: 'nums', type: 'vector<int>', value: '{2, 7, 11, 15}' },
      { name: 'target', type: 'int', value: '9' },
      { name: 'ans', type: 'vector<int>', value: '未初始化' },
    ],
    heap: null,
    ptr: { name: '&nums[0]', addr: '0x7ffd…a20', target: 'nums 首元素', deref: '2' },
    events: [{ label: '进入 main()', kind: 'call' }],
    elapsed: '0.0 ms',
  },
  {
    id: 1,
    line: 6,
    label: '创建空哈希表',
    note: 'seen 构造完成，size = 0。之后每次插入都可能触发重新分配。',
    stack: [
      { fn: 'twoSum()', at: ':6', active: true },
      { fn: 'main()', at: ':18' },
    ],
    vars: [
      { name: 'nums', type: 'vector<int>&', value: '{2, 7, 11, 15}' },
      { name: 'target', type: 'int', value: '9' },
      { name: 'seen', type: 'unordered_map', value: '{}', changed: true },
      { name: 'i', type: 'int', value: '—' },
    ],
    heap: { addr: '0x6020…000', label: 'seen 桶数组', items: ['空', '空', '空', '空'] },
    ptr: { name: '&seen', addr: '0x7ffd…9b8', target: '哈希表对象', deref: 'size 0' },
    events: [
      { label: '进入 main()', kind: 'call' },
      { label: '进入 twoSum()', kind: 'call' },
      { label: '构造 seen', kind: 'assign' },
    ],
    elapsed: '0.1 ms',
  },
  {
    id: 2,
    line: 7,
    label: '第一次循环，i = 0',
    note: 'nums[0] = 2 被读入，循环条件成立。',
    stack: [
      { fn: 'twoSum()', at: ':7', active: true },
      { fn: 'main()', at: ':18' },
    ],
    vars: [
      { name: 'i', type: 'int', value: '0', changed: true },
      { name: 'nums[i]', type: 'int&', value: '2' },
      { name: 'seen', type: 'unordered_map', value: '{}' },
    ],
    heap: { addr: '0x6020…000', label: 'seen 桶数组', items: ['空', '空', '空', '空'] },
    ptr: { name: '&nums[i]', addr: '0x7ffd…a20', target: 'nums[0]', deref: '2' },
    events: [
      { label: '进入 twoSum()', kind: 'call' },
      { label: 'i = 0', kind: 'assign' },
      { label: 'i < size() 成立', kind: 'branch' },
    ],
    elapsed: '0.2 ms',
  },
  {
    id: 3,
    line: 8,
    label: '计算补数 need',
    note: 'need = 9 − 2 = 7。此时 seen 为空，count(7) 返回 0，不进入返回分支。',
    stack: [
      { fn: 'twoSum()', at: ':8', active: true },
      { fn: 'main()', at: ':18' },
    ],
    vars: [
      { name: 'i', type: 'int', value: '0' },
      { name: 'need', type: 'int', value: '7', changed: true },
      { name: 'seen', type: 'unordered_map', value: '{}' },
    ],
    heap: { addr: '0x6020…000', label: 'seen 桶数组', items: ['空', '空', '空', '空'] },
    ptr: { name: '&need', addr: '0x7ffd…9a4', target: '栈上的局部变量', deref: '7' },
    events: [
      { label: 'i = 0', kind: 'assign' },
      { label: 'need = 7', kind: 'assign' },
      { label: 'seen.count(7) → 0', kind: 'branch' },
    ],
    elapsed: '0.2 ms',
  },
  {
    id: 4,
    line: 12,
    label: '写入 seen[nums[0]]',
    note: 'seen[2] = 0。哈希表完成第一次结点分配，结点位于堆上。',
    stack: [
      { fn: 'twoSum()', at: ':12', active: true },
      { fn: 'main()', at: ':18' },
    ],
    vars: [
      { name: 'i', type: 'int', value: '0' },
      { name: 'seen', type: 'unordered_map', value: '{2: 0}', changed: true },
    ],
    heap: { addr: '0x6020…1e0', label: 'seen 桶数组', items: ['2:0', '空', '空', '空', '空'], hot: 0 },
    ptr: { name: '&seen[2]', addr: '0x6020…1e0', target: '堆上的结点', deref: '0' },
    events: [
      { label: 'need = 7', kind: 'assign' },
      { label: 'seen[2] = 0', kind: 'assign' },
      { label: 'i++ → 1', kind: 'assign' },
    ],
    elapsed: '0.4 ms',
  },
  {
    id: 5,
    line: 9,
    label: '命中条件：seen 中存在 7',
    note: 'i = 1 时 need = 7，seen 中已有 7 → 0，因此进入返回分支，返回 {0, 1}。',
    stack: [
      { fn: 'twoSum()', at: ':9', active: true },
      { fn: 'main()', at: ':18' },
    ],
    vars: [
      { name: 'i', type: 'int', value: '1', changed: true },
      { name: 'need', type: 'int', value: '7' },
      { name: 'seen', type: 'unordered_map', value: '{2: 0, 7: 1}', changed: true },
    ],
    heap: { addr: '0x6020…1e0', label: 'seen 桶数组', items: ['2:0', '7:1', '空', '空', '空'], hot: 1 },
    ptr: { name: '&seen[7]', addr: '0x6020…240', target: '堆上的结点', deref: '0' },
    events: [
      { label: 'seen[2] = 0', kind: 'assign' },
      { label: 'i = 1', kind: 'assign' },
      { label: 'seen.count(7) → 1', kind: 'branch' },
    ],
    elapsed: '0.6 ms',
  },
  {
    id: 6,
    line: 10,
    label: '返回下标对',
    note: '构造返回值 {0, 1}，twoSum 栈帧销毁，seen 占用的堆内存被释放。',
    stack: [
      { fn: 'twoSum()', at: ':10', active: true },
      { fn: 'main()', at: ':18' },
    ],
    vars: [
      { name: '返回值', type: 'vector<int>', value: '{0, 1}', changed: true },
      { name: 'seen[7]', type: 'int', value: '0' },
      { name: 'i', type: 'int', value: '1' },
    ],
    heap: null,
    ptr: null,
    events: [
      { label: 'seen.count(7) → 1', kind: 'branch' },
      { label: '构造返回值', kind: 'return' },
      { label: '释放 seen', kind: 'return' },
    ],
    elapsed: '0.7 ms',
  },
]

export default function DebugApp() {
  const [idx, setIdx] = useState(4)
  const [playing, setPlaying] = useState(false)
  const [watch, setWatch] = useState('target - nums[i]')
  const [watches, setWatches] = useState<string[]>(['target - nums[i]', '&nums[0]'])
  const [view, setView] = useState('变量')
  const [expanded, setExpanded] = useState<string[]>(['seen'])
  const [dock, setDock] = useState('执行历史')

  const frame = frames[idx]
  const addr = useMemo(() => (frame.ptr ? frame.ptr.addr : '—'), [frame])

  const step = (d: number) => {
    setIdx((v) => Math.min(frames.length - 1, Math.max(0, v + d)))
  }

  const addWatch = () => {
    const v = watch.trim()
    if (!v || watches.includes(v)) return
    setWatches((w) => [...w, v])
    setWatch('')
  }

  const toggle = (name: string) =>
    setExpanded((e) => (e.includes(name) ? e.filter((x) => x !== name) : [...e, name]))

  const watchValue = (w: string) => {
    if (w === '&nums[0]') return addr
    if (w === 'target - nums[i]') return String(9 - (idx === 0 ? 2 : 2))
    return '—'
  }

  return (
    <AppShell
      title="调试观察"
      subtitle={`会话 #127 · two_sum.cpp`}
      flush
      tools={
        <>
          <span className="dbg-live">
            <i aria-hidden="true" /> {playing ? '运行中' : `已暂停 · 第 ${idx + 1} 步`}
          </span>
          <Button size="sm" icon={<Trash />} onClick={() => setPlaying(false)}>
            结束会话
          </Button>
        </>
      }
    >
      <div className="dbg page">
        {/* --------------------------------------------------- control rail */}
        <div className="dbg-rail">
          <div className="dbg-rail-group" role="group" aria-label="执行控制">
            <button
              className="dbg-ctrl primary"
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? '暂停' : '继续执行'}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button className="dbg-ctrl" type="button" onClick={() => step(-1)} aria-label="上一步" disabled={idx === 0}>
              <Restart style={{ transform: 'scaleX(-1)' }} />
            </button>
            <button className="dbg-ctrl" type="button" onClick={() => step(1)} aria-label="单步跳过" disabled={idx === frames.length - 1}>
              <StepOver />
            </button>
            <button className="dbg-ctrl" type="button" onClick={() => step(1)} aria-label="单步进入" disabled={idx === frames.length - 1}>
              <StepIn />
            </button>
            <button className="dbg-ctrl" type="button" onClick={() => step(1)} aria-label="单步跳出" disabled={idx === frames.length - 1}>
              <StepOut />
            </button>
            <button className="dbg-ctrl" type="button" onClick={() => setIdx(0)} aria-label="重新开始">
              <Restart />
            </button>
          </div>
          <span className="dbg-rail-sep" aria-hidden="true" />
          <SegmentedControl
            aria-label="观察视图"
            size="sm"
            items={[
              { value: '变量', label: '变量' },
              { value: '调用栈', label: '调用栈' },
              { value: '内存', label: '内存' },
            ]}
            value={view}
            onValueChange={setView}
          />
          <span className="dbg-rail-grow" />
          <span className="dbg-rail-meta">
            本地事件记录 · 真实执行后填充
          </span>
        </div>

        {/* ---------------------------------------------------------- source */}
        <section className="dbg-source" aria-label="源码与执行位置">
          <div className="dbg-source-head">
            <span className="mono dbg-file">two_sum.cpp</span>
            <span className="chip chip-accent">暂停于第 {frame.line} 行</span>
            <span className="dbg-source-grow" />
            <span className="dbg-source-meta mono">pc 0x100003f{idx}8</span>
            <Menu
              aria-label="调试选项"
              items={[
                { label: '复制调用栈', onSelect: () => {} },
                { label: '导出执行记录', onSelect: () => {} },
                'separator' as const,
                { label: '结束会话', destructive: true, onSelect: () => setPlaying(false) },
              ]}
              icon={<More size={14} />}
              align="end"
            />
          </div>

          <div className="dbg-code">
            <CodeBlock lines={code} active={frame.line} breakpoints={[8, 9, 12]} />
          </div>

          <div className="dbg-note">
            <span className="dbg-note-ico" aria-hidden="true">
              <Sparkle size={13} />
            </span>
            <div>
              <b>{frame.label}</b>
              <p>{frame.note}</p>
            </div>
            <span className="dbg-note-tag">AI 解释 · 基于当前调试上下文</span>
          </div>
        </section>

        {/* ------------------------------------------------------- inspectors */}
        <aside className="dbg-side">
          {view === '变量' && (
            <>
              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>局部变量</h3>
                  <span className="faint">{frame.vars.length}</span>
                </div>
                <div className="dbg-vars">
                  {frame.vars.map((v) => {
                    const open = expanded.includes(v.name)
                    const complex = v.type.includes('vector') || v.type.includes('map')
                    return (
                      <div className={`dbg-var${v.changed ? ' is-changed' : ''}`} key={v.name}>
                        <button
                          type="button"
                          className="dbg-var-row"
                          onClick={() => complex && toggle(v.name)}
                          aria-expanded={complex ? open : undefined}
                        >
                          <span className="dbg-var-caret">
                            {complex ? open ? <ChevronDown size={11} /> : <ChevronRight size={11} /> : null}
                          </span>
                          <span className="dbg-var-name">{v.name}</span>
                          <code className="dbg-var-val">{v.value}</code>
                          <span className="dbg-var-type">{v.type}</span>
                        </button>
                        {complex && open && (
                          <div className="dbg-var-kids">
                            {(v.value.match(/\d+/g) ?? []).slice(0, 6).map((n, i) => (
                              <div key={i}>
                                <span>[{i}]</span>
                                <code>{n}</code>
                              </div>
                            ))}
                            {!v.value.match(/\d/) && <p className="faint">空容器</p>}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>监视表达式</h3>
                  <span className="faint">{watches.length}</span>
                </div>
                <div className="dbg-watch-add">
                  <Input
                    aria-label="添加监视表达式"
                    size="sm"
                    value={watch}
                    onValueChange={setWatch}
                    placeholder="例如 arr[i] 或 p->value"
                  />
                  <Button size="sm" icon={<Plus />} aria-label="添加监视" onClick={addWatch} />
                </div>
                <div className="dbg-watches">
                  {watches.map((w) => (
                    <div className="dbg-watch" key={w}>
                      <code className="dbg-watch-expr">{w}</code>
                      <span className="dbg-watch-val">{watchValue(w)}</span>
                      <button
                        type="button"
                        aria-label={`移除 ${w}`}
                        onClick={() => setWatches((x) => x.filter((y) => y !== w))}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {view === '调用栈' && (
            <>
              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>函数调用栈</h3>
                  <span className="faint">{frame.stack.length} 帧</span>
                </div>
                <div className="dbg-stack">
                  {frame.stack.map((f, i) => (
                    <div className={`dbg-frame${f.active ? ' is-active' : ''}`} key={f.fn}>
                      <span className="dbg-frame-idx mono">{i}</span>
                      <div>
                        <b className="mono">
                          {f.fn}
                          <em>{f.at}</em>
                        </b>
                        <span>{i === 0 ? '当前帧 · 局部变量在作用域内' : '调用者 · 等待返回'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>调用关系</h3>
                </div>
                <div className="dbg-callgraph">
                  <div className="dbg-call">
                    <b className="mono">main</b>
                    <span>第 18 行调用</span>
                  </div>
                  <span className="dbg-call-arrow" aria-hidden="true">
                    ↓
                  </span>
                  <div className="dbg-call is-active">
                    <b className="mono">twoSum</b>
                    <span>nums, target</span>
                  </div>
                  <span className="dbg-call-arrow" aria-hidden="true">
                    ↓
                  </span>
                  <div className="dbg-call">
                    <b className="mono">map::count</b>
                    <span>库函数 · 已跳过</span>
                  </div>
                </div>
                <p className="dbg-panel-note">递归时会按进入顺序逐层展开，退出时逐层收起。</p>
              </div>
            </>
          )}

          {view === '内存' && (
            <>
              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>指针与引用</h3>
                  <span className="chip chip-outline">栈</span>
                </div>
                {frame.ptr ? (
                  <div className="dbg-ptr">
                    <div className="dbg-ptr-name mono">{frame.ptr.name}</div>
                    <div className="dbg-ptr-flow">
                      <span className="dbg-addr mono">{frame.ptr.addr}</span>
                      <span className="dbg-flow-line" aria-hidden="true" />
                      <span className="dbg-ptr-target">{frame.ptr.target}</span>
                    </div>
                    <div className="dbg-ptr-deref">
                      <span>解引用</span>
                      <code>*ptr = {frame.ptr.deref}</code>
                    </div>
                  </div>
                ) : (
                  <p className="dbg-empty">当前作用域内没有指针。</p>
                )}
              </div>

              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>堆内存</h3>
                  <span className={`chip ${frame.heap ? 'chip-accent' : ''}`}>{frame.heap ? '已分配' : '已释放'}</span>
                </div>
                {frame.heap ? (
                  <>
                    <div className="dbg-heap-addr mono">
                      {frame.heap.addr} · {frame.heap.label}
                    </div>
                    <div className="dbg-heap">
                      {frame.heap.items.map((it, i) => (
                        <div className={`dbg-cell${frame.heap!.hot === i ? ' is-hot' : ''}`} key={i}>
                          <span className="mono">+{i * 16}</span>
                          <code>{it}</code>
                        </div>
                      ))}
                    </div>
                    <p className="dbg-panel-note">
                      <Layers size={11} /> 每个桶 16 字节，结点在插入时分配
                    </p>
                  </>
                ) : (
                  <p className="dbg-empty">seen 已在函数返回时释放。回看上一步可以看到分配状态。</p>
                )}
              </div>

              <div className="dbg-panel">
                <div className="dbg-panel-head">
                  <h3>栈布局</h3>
                  <span className="faint">向下增长</span>
                </div>
                <div className="dbg-stackmap">
                  {[
                    { l: 'nums', v: '{2,7,11,15}', w: 52 },
                    { l: 'target', v: '9', w: 26 },
                    { l: 'i', v: frame.vars.find((x) => x.name === 'i')?.value ?? '—', w: 22 },
                    { l: 'need', v: '7', w: 22 },
                    { l: 'seen', v: '对象头', w: 34 },
                  ].map((b) => (
                    <div className="dbg-stackcell" key={b.l} style={{ flex: b.w }}>
                      <b className="mono">{b.l}</b>
                      <span>{b.v}</span>
                    </div>
                  ))}
                </div>
                <p className="dbg-panel-note">每格宽度按实际字节比例示意，不是真实地址。</p>
              </div>
            </>
          )}
        </aside>

        {/* ---------------------------------------------------------- timeline */}
        <section className="dbg-dock" aria-label="执行历史">
          <div className="dbg-dock-head">
            <div className="dbg-dock-tabs">
              {['执行历史', '调试控制台', '断点'].map((t) => (
                <button key={t} type="button" className={dock === t ? 'is-active' : ''} onClick={() => setDock(t)}>
                  {t}
                </button>
              ))}
            </div>
            <span className="dbg-source-grow" />
            <span className="dbg-dock-meta num">
              <Clock size={11} /> {frame.elapsed} · {frames.length} 个事件
            </span>
            <button className="dbg-dock-btn" type="button">
              <Copy size={11} /> 导出
            </button>
          </div>

          {dock === '执行历史' && (
            <div className="dbg-timeline">
              <div className="dbg-track" role="group" aria-label="执行步进">
                {frames.map((f, i) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`dbg-tick${i === idx ? ' is-active' : ''}${i < idx ? ' is-done' : ''}`}
                    onClick={() => setIdx(i)}
                    aria-label={`第 ${i + 1} 步：${f.label}`}
                    title={f.label}
                  >
                    <i />
                  </button>
                ))}
              </div>
              <div className="dbg-eventlist">
                {frame.events.map((e, i) => (
                  <div className={`dbg-event k-${e.kind}`} key={i}>
                    <span className="dbg-event-dot" aria-hidden="true" />
                    <span className="dbg-event-label">{e.label}</span>
                    <span className="dbg-event-kind">
                      {e.kind === 'call' ? '调用' : e.kind === 'assign' ? '赋值' : e.kind === 'branch' ? '分支' : '返回'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="dbg-scrub">
                <span className="faint num">01</span>
                <input
                  type="range"
                  min={0}
                  max={frames.length - 1}
                  value={idx}
                  onChange={(e) => setIdx(Number(e.target.value))}
                  aria-label="执行时间轴"
                />
                <span className="faint num">{String(frames.length).padStart(2, '0')}</span>
              </div>
            </div>
          )}

          {dock === '调试控制台' && (
            <div className="dbg-console">
              <div>
                <span className="dbg-console-prompt">(lldb)</span>
                <code>frame variable</code>
              </div>
              {frame.vars.map((v) => (
                <div key={v.name}>
                  <span className="dbg-console-out">
                    ({v.type}) {v.name} = {v.value}
                  </span>
                </div>
              ))}
              <div>
                <span className="dbg-console-prompt">(lldb)</span>
                <code>thread backtrace</code>
              </div>
              {frame.stack.map((f, i) => (
                <div key={f.fn}>
                  <span className="dbg-console-out">
                    frame #{i}: {f.fn} at two_sum.cpp{f.at}
                  </span>
                </div>
              ))}
            </div>
          )}

          {dock === '断点' && (
            <div className="dbg-bps">
              {[
                { line: 8, cond: '无条件', hits: 2, enabled: true },
                { line: 9, cond: 'seen.count(need) > 0', hits: 1, enabled: true },
                { line: 12, cond: '无条件', hits: 2, enabled: false },
              ].map((b) => (
                <div className="dbg-bp" key={b.line}>
                  <span className="dbg-bp-dot" aria-hidden="true" />
                  <b className="mono">two_sum.cpp:{b.line}</b>
                  <span className="dbg-bp-cond">{b.cond}</span>
                  <span className="faint num">命中 {b.hits}</span>
                  <Switch aria-label={`启用第 ${b.line} 行断点`} defaultChecked={b.enabled} />
                </div>
              ))}
              <Link className="dbg-bp-more" to="/ide">
                在编辑器中管理断点 <ArrowUpRight size={11} />
              </Link>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  )
}
