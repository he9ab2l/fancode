import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Menu, Modal, SegmentedControl, Select, Input } from 'glisse'
import AppShell from '../components/AppShell'
import LinkButton from '../components/LinkButton'
import {
  Search,
  Plus,
  Library,
  Check,
  Clock,
  More,
  Code,
  Canvas,
  Note,
  Copy,
  ArrowUpRight,
  Layers,
  ChevronRight,
  Download,
  Sparkle,
} from '../components/Icons'
import { problems, type Problem } from '../lib/data'
import './problems.css'

const filters = ['全部', '待练习', '进行中', '已完成', '需复习', '已收藏'] as const

const labelTone: Record<string, string> = { 简单: 'easy', 中等: 'mid', 困难: 'hard' }

const statusTone: Record<string, string> = {
  待练习: 'idle',
  进行中: 'doing',
  已完成: 'done',
  需复习: 'review',
  已收藏: 'star',
}

export default function ProblemsApp() {
  const [filter, setFilter] = useState<string>('全部')
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('全部标签')
  const [selectedId, setSelectedId] = useState('001')
  const [solution, setSolution] = useState(0)
  const [importOpen, setImportOpen] = useState(false)
  const [importTab, setImportTab] = useState('粘贴文本')
  const [dupe, setDupe] = useState(true)

  const list = useMemo(
    () =>
      problems.filter((p) => {
        const okStatus = filter === '全部' || p.status === filter
        const okQuery = !query.trim() || p.name.includes(query.trim()) || p.id.includes(query.trim())
        const okTag = tag === '全部标签' || p.tags.includes(tag)
        return okStatus && okQuery && okTag
      }),
    [filter, query, tag],
  )

  const selected = problems.find((p) => p.id === selectedId) ?? problems[0]
  const tags = ['全部标签', ...Array.from(new Set(problems.flatMap((p) => p.tags)))]

  return (
    <AppShell
      title="题目库"
      subtitle={`${problems.length} 道题 · ${problems.filter((p) => p.status === '已完成').length} 道已完成`}
      flush
      tools={
        <>
          <Select
            aria-label="按难度筛选"
            size="sm"
            items={[
              { value: 'all', label: '全部难度' },
              { value: 'easy', label: '简单' },
              { value: 'mid', label: '中等' },
              { value: 'hard', label: '困难' },
            ]}
          />
          <Button size="sm" icon={<Plus />} onClick={() => setImportOpen(true)}>
            导入题目
          </Button>
          <LinkButton to="/ide" tone="filled" icon={<Code />}>
            写代码
          </LinkButton>
        </>
      }
    >
      <div className="prob page">
        {/* ---------------------------------------------------------- sidebar */}
        <aside className="prob-nav">
          <div className="prob-nav-head">
            <span className="eyebrow">题单</span>
            <Menu
              aria-label="题单操作"
              items={[
                { label: '新建题单', onSelect: () => {} },
                { label: '导入题目', onSelect: () => setImportOpen(true) },
                'separator' as const,
                { label: '导出全部', onSelect: () => {} },
              ]}
              icon={<Plus size={14} />}
              align="end"
            />
          </div>

          <div className="prob-sets">
            {[
              { name: '全部题目', count: problems.length, active: true },
              { name: '算法基础', count: 12 },
              { name: '动态规划', count: 6 },
              { name: '待复习', count: 3 },
              { name: '收藏', count: 2 },
            ].map((s) => (
              <button className={`prob-set${s.active ? ' is-active' : ''}`} key={s.name} type="button">
                <Library size={13} />
                <span>{s.name}</span>
                <em>{s.count}</em>
              </button>
            ))}
          </div>

          <div className="prob-nav-section">
            <span className="eyebrow">算法标签</span>
            <div className="prob-taglist">
              {tags.slice(1).map((t) => (
                <button
                  type="button"
                  key={t}
                  className={`prob-tagchip${tag === t ? ' is-active' : ''}`}
                  onClick={() => setTag(tag === t ? '全部标签' : t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="prob-nav-section">
            <span className="eyebrow">按状态</span>
            {filters.slice(1).map((f) => {
              const n = problems.filter((p) => p.status === f).length
              return (
                <button
                  type="button"
                  key={f}
                  className={`prob-statrow${filter === f ? ' is-active' : ''}`}
                  onClick={() => setFilter(filter === f ? '全部' : f)}
                >
                  <i className={`pdot ${statusTone[f]}`} aria-hidden="true" />
                  <span>{f}</span>
                  <em>{n}</em>
                </button>
              )
            })}
          </div>

          <div className="prob-nav-foot">
            <div className="prob-progress">
              <div className="spread">
                <span className="eyebrow">完成进度</span>
                <span className="num muted">
                  {problems.filter((p) => p.status === '已完成').length}/{problems.length}
                </span>
              </div>
              <span className="meter accent">
                <i
                  style={{
                    width: `${(problems.filter((p) => p.status === '已完成').length / problems.length) * 100}%`,
                  }}
                />
              </span>
            </div>
          </div>
        </aside>

        {/* ------------------------------------------------------------- list */}
        <section className="prob-list" aria-label="题目列表">
          <div className="prob-toolbar">
            <label className="prob-search">
              <Search size={13} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索题号或名称"
                aria-label="搜索题目"
              />
              {query && (
                <button type="button" aria-label="清除搜索" onClick={() => setQuery('')}>
                  ✕
                </button>
              )}
            </label>
            <div className="prob-filters" role="group" aria-label="状态筛选">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`prob-filter${filter === f ? ' is-active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="prob-table">
            <div className="prob-thead">
              <span>题号</span>
              <span>题目</span>
              <span>难度</span>
              <span>标签</span>
              <span>状态</span>
              <span>最近练习</span>
            </div>
            <div className="prob-rows">
              {list.map((p: Problem) => (
                <button
                  key={p.id}
                  type="button"
                  className={`prob-row${selectedId === p.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setSelectedId(p.id)
                    setSolution(0)
                  }}
                >
                  <span className="prob-id mono">{p.id}</span>
                  <span className="prob-name">
                    <b>{p.name}</b>
                    <em>{p.solutions > 0 ? `${p.solutions} 个解法` : '尚无解法'}</em>
                  </span>
                  <span className={`prob-diff ${labelTone[p.difficulty]}`}>
                    <i aria-hidden="true" />
                    {p.difficulty}
                  </span>
                  <span className="prob-tags">{p.tags.join(' · ')}</span>
                  <span className={`prob-status ${statusTone[p.status]}`}>{p.status}</span>
                  <span className="prob-time">{p.time}</span>
                </button>
              ))}
              {list.length === 0 && (
                <div className="empty">
                  <b>没有符合条件的题目</b>
                  <p>试着清除筛选，或导入一道新题。</p>
                  <div className="empty-actions">
                    <Button
                      size="sm"
                      onClick={() => {
                        setFilter('全部')
                        setQuery('')
                        setTag('全部标签')
                      }}
                    >
                      清除筛选
                    </Button>
                    <Button size="sm" variant="filled" icon={<Plus />} onClick={() => setImportOpen(true)}>
                      导入题目
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <div className="prob-foot">
              <span>
                共 {list.length} 道题{tag !== '全部标签' ? ` · 标签「${tag}」` : ''}
              </span>
              <span className="prob-foot-grow" />
              <span className="faint">点击行查看题目详情与解法</span>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------- detail */}
        <aside className="prob-detail">
          <div className="prob-detail-head">
            <div className="prob-detail-top">
              <span className="prob-id mono">#{selected.id}</span>
              <span className={`prob-status ${statusTone[selected.status]}`}>{selected.status}</span>
              <span className="prob-detail-grow" />
              <Menu
                aria-label="题目操作"
                items={[
                  { label: '复制题面', onSelect: () => {} },
                  { label: '导出为 Markdown', onSelect: () => {} },
                  'separator' as const,
                  { label: '删除题目', destructive: true, onSelect: () => {} },
                ]}
                icon={<More size={14} />}
                align="end"
              />
            </div>
            <h2>{selected.name}</h2>
            <div className="prob-detail-chips">
              <span className={`prob-diff ${labelTone[selected.difficulty]}`}>
                <i aria-hidden="true" />
                {selected.difficulty}
              </span>
              {selected.tags.map((t) => (
                <span className="chip" key={t}>
                  {t}
                </span>
              ))}
              <span className="chip chip-outline">LeetCode 来源</span>
            </div>
          </div>

          <div className="prob-detail-body">
            <section>
              <h3>题目描述</h3>
              <p>
                给定一个整数数组 <code>nums</code> 和一个整数目标值 <code>target</code>
                ，请在该数组中找出和为目标值的两个整数，并返回它们的数组下标。
              </p>
              <p className="prob-note">可以假设每种输入只会对应一个答案，且不能重复使用同一个元素。</p>
            </section>

            <section>
              <h3>示例</h3>
              <div className="prob-sample">
                <div>
                  <span>输入</span>
                  <code>nums = [2,7,11,15], target = 9</code>
                </div>
                <div>
                  <span>输出</span>
                  <code>[0,1]</code>
                </div>
                <div>
                  <span>解释</span>
                  <code>nums[0] + nums[1] == 9</code>
                </div>
              </div>
            </section>

            <section>
              <h3>数据范围</h3>
              <ul className="prob-range">
                <li>
                  <code>2 ≤ nums.length ≤ 10⁴</code>
                </li>
                <li>
                  <code>-10⁹ ≤ nums[i] ≤ 10⁹</code>
                </li>
                <li>时间限制 1s · 空间限制 256 MB</li>
              </ul>
            </section>

            <section>
              <div className="prob-sol-head">
                <h3>解法</h3>
                <span className="chip chip-outline">{selected.solutions} 个</span>
                <span className="prob-detail-grow" />
                <button className="card-link" type="button">
                  <Plus size={11} /> 新解法
                </button>
              </div>
              <SegmentedControl
                aria-label="选择解法"
                size="sm"
                items={[
                  { value: '0', label: '哈希表 · O(n)' },
                  { value: '1', label: '暴力枚举 · O(n²)' },
                ]}
                value={String(solution)}
                onValueChange={(v) => setSolution(Number(v))}
              />
              <div className="prob-sol-meta">
                <span>
                  <Clock size={11} /> 时间 O(n)
                </span>
                <span>
                  <Layers size={11} /> 空间 O(n)
                </span>
                <span>
                  <Check size={11} /> 3 个用例通过
                </span>
              </div>
              <pre className="prob-code">
                <code>
                  {solution === 0
                    ? `vector<int> twoSum(vector<int>& nums, int target) {
  unordered_map<int, int> seen;
  for (int i = 0; i < nums.size(); ++i) {
    int need = target - nums[i];
    if (seen.count(need)) return { seen[need], i };
    seen[nums[i]] = i;
  }
  return {};
}`
                    : `vector<int> twoSum(vector<int>& nums, int target) {
  for (int i = 0; i < nums.size(); ++i)
    for (int j = i + 1; j < nums.size(); ++j)
      if (nums[i] + nums[j] == target)
        return { i, j };
  return {};
}`}
                </code>
              </pre>
              <div className="prob-sol-links">
                <LinkButton to="/ide" icon={<Code />}>
                  在工作区打开
                </LinkButton>
                <LinkButton to="/debug" icon={<Sparkle />}>
                  调试解法
                </LinkButton>
              </div>
            </section>

            <section>
              <h3>关联</h3>
              <div className="prob-links">
                <Link to="/canvas" className="prob-link">
                  <span className="prob-link-ico">
                    <Canvas />
                  </span>
                  <span>
                    <b>两数之和 · 思路推演</b>
                    <em>画板 · 12 个元素</em>
                  </span>
                  <ChevronRight size={12} />
                </Link>
                <Link to="/knowledge" className="prob-link">
                  <span className="prob-link-ico">
                    <Note />
                  </span>
                  <span>
                    <b>哈希表补数思路</b>
                    <em>笔记 · 昨天更新</em>
                  </span>
                  <ChevronRight size={12} />
                </Link>
              </div>
            </section>
          </div>

          <div className="prob-detail-foot">
            <Button size="sm" icon={<Copy />} style={{ flex: 1 }}>
              复制题面
            </Button>
            <LinkButton to="/ide" tone="filled" icon={<Code />}>
              开始练习
            </LinkButton>
          </div>
        </aside>
      </div>

      {/* --------------------------------------------------------- import */}
      <Modal
        open={importOpen}
        onOpenChange={setImportOpen}
        title="导入题目"
        size="sm"
        action={<span className="prob-import-mode">支持批量</span>}
        footer={
          <>
            <label className="prob-dupe">
              <input type="checkbox" checked={dupe} onChange={(e) => setDupe(e.target.checked)} />
              <span>识别重复题目</span>
            </label>
            <Button onClick={() => setImportOpen(false)}>取消</Button>
            <Button variant="filled" onClick={() => setImportOpen(false)}>
              导入 1 道题
            </Button>
          </>
        }
      >
        <div className="prob-import">
          <SegmentedControl
            aria-label="导入方式"
            items={[
              { value: '粘贴文本', label: '粘贴文本' },
              { value: 'Markdown', label: 'Markdown' },
              { value: '文件与链接', label: '文件与链接' },
            ]}
            value={importTab}
            onValueChange={setImportTab}
          />

          {importTab === '粘贴文本' && (
            <>
              <Input aria-label="题目名称" placeholder="题目名称，例如：两数之和" defaultValue="两数之和" />
              <textarea
                className="prob-import-area"
                aria-label="题目正文"
                rows={7}
                defaultValue={
                  '给定一个整数数组 nums 和一个整数目标值 target，请在该数组中找出和为目标值的两个整数，并返回它们的数组下标。\n\n示例：\n输入：nums = [2,7,11,15], target = 9\n输出：[0,1]'
                }
              />
              <p className="prob-import-hint">会自动识别样例、数据范围与数学公式；导入后可以逐项修正。</p>
            </>
          )}

          {importTab === 'Markdown' && (
            <>
              <textarea
                className="prob-import-area is-mono"
                aria-label="Markdown 内容"
                rows={9}
                defaultValue={
                  '# 两数之和\n\n## 题目描述\n\n给定一个整数数组 `nums`…\n\n## 示例\n\n```\n输入：nums = [2,7,11,15], target = 9\n输出：[0,1]\n```'
                }
              />
              <p className="prob-import-hint">支持代码块、数学公式与表格，标题层级会被转换为字段。</p>
            </>
          )}

          {importTab === '文件与链接' && (
            <>
              <div className="prob-drop">
                <Download size={17} />
                <b>拖入 PDF 或文本文件</b>
                <span>PDF 会先做文字识别，识别结果需要你确认</span>
              </div>
              <Input aria-label="题目链接" placeholder="https://…" icon={<ArrowUpRight />} />
              <p className="prob-import-hint">网页导入只保留正文、代码块与样例，不抓取无关内容。</p>
            </>
          )}
        </div>
      </Modal>
    </AppShell>
  )
}
