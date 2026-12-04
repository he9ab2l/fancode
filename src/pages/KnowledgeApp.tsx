import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Menu, SegmentedControl, Select, Sheet, Switch } from 'glisse'
import AppShell from '../components/AppShell'
import LinkButton from '../components/LinkButton'
import { WeekBars, ActivityHeatmap, TagBars, Spark } from '../components/Charts'
import {
  Search,
  Plus,
  Note,
  Code,
  Layers,
  Check,
  More,
  Copy,
  ChevronRight,
  Download,
  Target,
  Flame,
  Settings,
  Canvas,
  ArrowRight,
  Insight,
} from '../components/Icons'
import { notes, categories, reviewQueue, week } from '../lib/data'
import './knowledge.css'

const sections = [
  { id: 'notes', label: '知识笔记', icon: <Note />, count: 12 },
  { id: 'snippets', label: '代码片段', icon: <Code />, count: 24 },
  { id: 'templates', label: '算法模板', icon: <Layers />, count: 9 },
  { id: 'wrong', label: '错题本', icon: <Target />, count: 3 },
]

const statsTabs = [
  { id: 'overview', label: '概览' },
  { id: 'time', label: '时间' },
  { id: 'topics', label: '分类' },
  { id: 'trend', label: '趋势' },
]

export default function KnowledgeApp() {
  const [section, setSection] = useState('notes')
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState('overview')
  const [settings, setSettings] = useState(false)
  const [density, setDensity] = useState('comfortable')
  const [statsOpen, setStatsOpen] = useState(false)

  const filtered = useMemo(
    () => notes.filter((n) => !query.trim() || n.title.includes(query.trim()) || n.body.includes(query.trim())),
    [query],
  )

  return (
    <AppShell
      title="知识与统计"
      subtitle="由真实学习事件聚合，只显示已记录的行为"
      tools={
        <>
          <Select
            aria-label="时间范围"
            size="sm"
            items={[
              { value: '7', label: '最近 7 天' },
              { value: '30', label: '最近 30 天' },
              { value: 'all', label: '全部时间' },
            ]}
          />
          <Button size="sm" icon={<Download />}>
            导出
          </Button>
          <LinkButton to="/knowledge" tone="filled" icon={<Plus />}>
            新建笔记
          </LinkButton>
        </>
      }
    >
      <div className="kn page">
        {/* ---------------------------------------------------------- sidebar */}
        <aside className="kn-nav">
          <div className="kn-nav-head">
            <span className="eyebrow">知识库</span>
            <Menu
              aria-label="知识库操作"
              items={[
                { label: '新建笔记', onSelect: () => setSection('notes') },
                { label: '导入 Markdown', onSelect: () => {} },
                'separator' as const,
                { label: '全部导出', onSelect: () => {} },
              ]}
              icon={<Plus size={14} />}
              align="end"
            />
          </div>

          <div className="kn-sections">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`kn-section${section === s.id ? ' is-active' : ''}`}
                onClick={() => setSection(s.id)}
              >
                {s.icon}
                <span>{s.label}</span>
                <em>{s.count}</em>
              </button>
            ))}
            <button type="button" className="kn-section kn-section-stats" onClick={() => setStatsOpen(true)}>
              <Insight />
              <span>学习统计</span>
              <em aria-hidden="true">
                <ChevronRight size={12} />
              </em>
            </button>
          </div>

          <div className="kn-nav-block">
            <span className="eyebrow">标签</span>
            <div className="kn-tags">
              {['数组', '哈希表', '双指针', '树', '图', '动态规划', '模板', '易错'].map((t) => (
                <button type="button" key={t} className="kn-tag">
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="kn-nav-foot">
            <button
              className="kn-setting"
              type="button"
              onClick={() => setSettings((s) => !s)}
              aria-expanded={settings}
            >
              <Settings size={13} />
              <span>偏好设置</span>
              <ChevronRight size={12} className={settings ? 'rot' : ''} />
            </button>
            {settings && (
              <div className="kn-settings">
                <label className="kn-switch">
                  <span>自动保存间隔 2 秒</span>
                  <Switch aria-label="自动保存" defaultChecked />
                </label>
                <label className="kn-switch">
                  <span>挂起超过 5 分钟不计时</span>
                  <Switch aria-label="挂起不计时" defaultChecked />
                </label>
                <label className="kn-switch">
                  <span>外观跟随系统</span>
                  <Switch aria-label="外观跟随系统" defaultChecked />
                </label>
                <div className="kn-density">
                  <span className="eyebrow">界面密度</span>
                  <SegmentedControl
                    aria-label="界面密度"
                    size="sm"
                    items={[
                      { value: 'comfortable', label: '舒适' },
                      { value: 'compact', label: '紧凑' },
                    ]}
                    value={density}
                    onValueChange={setDensity}
                  />
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* ------------------------------------------------------------- main */}
        <section className="kn-main" aria-label="知识内容">
          <div className="kn-toolbar">
            <h1>{sections.find((s) => s.id === section)?.label}</h1>
            <span className="kn-count">{filtered.length} 条</span>
            <span className="kn-grow" />
            <label className="kn-search">
              <Search size={13} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题或正文"
                aria-label="搜索知识条目"
              />
            </label>
            <Menu
              aria-label="排序方式"
              items={[
                { label: '最近更新', onSelect: () => {} },
                { label: '最多使用', onSelect: () => {} },
                { label: '按标签分组', onSelect: () => {} },
              ]}
              icon={<More size={14} />}
              align="end"
            />
          </div>

          <div className="kn-body">
            <div className="kn-grid">
              {filtered.map((n) => {
                const isCode = n.kind === '代码片段' || n.kind === '模板'
                return (
                <article
                  className={`kn-card${isCode ? ' is-code' : ''}${n.kind === '错题' ? ' is-wrong' : ''}`}
                  key={n.title}
                >
                  <div className="kn-card-top">
                    <span className={`kn-kind k-${n.kind}`}>{n.kind}</span>
                    <span className="kn-grow" />
                    <button className="kn-copy" type="button" aria-label={`复制 ${n.title}`}>
                      <Copy size={12} />
                    </button>
                  </div>
                  <h2>{n.title}</h2>
                  {isCode ? <pre className="kn-card-code">{n.body}</pre> : <p>{n.body}</p>}
                  <div className="kn-card-foot">
                    <div className="kn-card-tags">
                      {n.tags.map((t) => (
                        <span className="chip" key={t}>
                          {t}
                        </span>
                      ))}
                    </div>
                    <span className="kn-card-meta">{n.meta}</span>
                  </div>
                </article>
                )
              })}
              {filtered.length === 0 && (
                <div className="empty kn-empty">
                  <b>没有匹配的内容</b>
                  <p>换个关键词，或从一条新笔记开始。</p>
                  <Button size="sm" variant="filled" icon={<Plus />} style={{ marginTop: 8 }}>
                    新建笔记
                  </Button>
                </div>
              )}
            </div>

            <section className="kn-review" aria-labelledby="kn-review-title">
              <div className="kn-block-head">
                <h2 id="kn-review-title">复习记录</h2>
                <span className="kn-block-note">按遗忘曲线安排，每次复习都会记录</span>
                <span className="kn-grow" />
                <Link className="card-link" to="/problems">
                  全部错题 <ArrowRight />
                </Link>
              </div>
              <div className="kn-reviewlist">
                {reviewQueue.map((r) => (
                  <div className="kn-review-item" key={r.name}>
                    <span className="kn-review-num">
                      <Flame size={12} />
                    </span>
                    <div className="kn-review-txt">
                      <b>{r.name}</b>
                      <span>{r.reason}</span>
                    </div>
                    <span className="kn-review-times">已复习 {r.times} 次</span>
                    <span className={`chip ${r.due === '今天' ? 'chip-warn' : ''}`}>{r.due}</span>
                    <Link className="kn-review-go" to="/problems">
                      去复习 <ChevronRight size={12} />
                    </Link>
                  </div>
                ))}
              </div>
            </section>

            <section className="kn-notes-cta" aria-labelledby="kn-capture">
              <div>
                <h2 id="kn-capture">随手记下的东西，也值得留下来</h2>
                <p>按 ⌘J 可以在任何页面写下一条想法，稍后整理进这里。</p>
              </div>
              <div className="kn-cta-actions">
                <LinkButton to="/canvas" icon={<Canvas />}>
                  打开画板
                </LinkButton>
                <LinkButton to="/ide" tone="filled" icon={<Code />}>
                  写代码
                </LinkButton>
              </div>
            </section>
          </div>
        </section>

      </div>

      <Sheet open={statsOpen} onOpenChange={setStatsOpen} title="学习统计">
        <div className="kn-stats">
          <div className="kn-stats-head">
            <SegmentedControl
              aria-label="统计视图"
              size="sm"
              items={statsTabs.map((t) => ({ value: t.id, label: t.label }))}
              value={tab}
              onValueChange={setTab}
            />
            <span className="chip chip-outline">演示数据</span>
          </div>

          {tab === 'overview' && (
            <>
              <div className="kn-statgrid">
                {[
                  { l: '累计时长', v: '86.4', u: '小时', s: '+1.2h 本周' },
                  { l: '连续学习', v: '11', u: '天', s: '最长 21 天' },
                  { l: '已完成', v: '16', u: '/ 24', s: '67% 完成率' },
                  { l: '代码运行', v: '187', u: '次', s: '成功率 94%' },
                ].map((s) => (
                  <div className="kn-stat" key={s.l}>
                    <span>{s.l}</span>
                    <b className="num">
                      {s.v}
                      <em>{s.u}</em>
                    </b>
                    <i>{s.s}</i>
                  </div>
                ))}
              </div>

              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>本周节奏</h3>
                  <span className="kn-block-note">日均 69 分钟</span>
                </div>
                <WeekBars data={week} height={112} />
              </div>

              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>活跃日历</h3>
                  <span className="kn-block-note">15 周</span>
                </div>
                <ActivityHeatmap />
              </div>
            </>
          )}

          {tab === 'time' && (
            <>
              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>时间构成</h3>
                  <span className="kn-block-note">近 7 天</span>
                </div>
                <div className="kn-timelist">
                  {[
                    { l: 'IDE 活跃', v: '3h 46m', pct: 62 },
                    { l: '题目练习', v: '1h 12m', pct: 20 },
                    { l: '画板与笔记', v: '48m', pct: 13 },
                    { l: '复习', v: '19m', pct: 5 },
                  ].map((t) => (
                    <div className="kn-timerow" key={t.l}>
                      <div className="kn-timetop">
                        <span>{t.l}</span>
                        <b className="num">{t.v}</b>
                      </div>
                      <span className="meter accent">
                        <i style={{ width: `${t.pct}%` }} />
                      </span>
                      <em>{t.pct}%</em>
                    </div>
                  ))}
                </div>
                <p className="kn-footnote">挂起超过 5 分钟的页面不计入有效学习时间。</p>
              </div>

              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>会话分布</h3>
                </div>
                <div className="kn-sessions">
                  {[
                    { t: '19:40 – 20:41', d: '61m', k: 'two-sum' },
                    { t: '15:10 – 15:52', d: '42m', k: '二分查找' },
                    { t: '10:04 – 10:28', d: '24m', k: '笔记整理' },
                  ].map((s) => (
                    <div className="kn-session" key={s.t}>
                      <span className="kn-session-dot" aria-hidden="true" />
                      <div>
                        <b className="num">{s.t}</b>
                        <em>{s.k}</em>
                      </div>
                      <span className="num muted">{s.d}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'topics' && (
            <>
              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>分类掌握</h3>
                  <span className="kn-block-note">已完成 / 总数</span>
                </div>
                <TagBars rows={categories} />
              </div>
              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>最需要复习</h3>
                </div>
                <div className="kn-weak">
                  {[
                    { l: '动态规划', v: '2 / 7', note: '状态转移定义不清' },
                    { l: '图', v: '1 / 4', note: '邻接表实现生疏' },
                    { l: '树', v: '3 / 6', note: '迭代遍历易错' },
                  ].map((w) => (
                    <div className="kn-weakrow" key={w.l}>
                      <b>{w.l}</b>
                      <span className="num">{w.v}</span>
                      <em>{w.note}</em>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'trend' && (
            <>
              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>学习时长</h3>
                  <span className="kn-block-note">最近 7 天</span>
                </div>
                <WeekBars data={week} height={124} goal={120} />
              </div>
              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>题目完成</h3>
                  <span className="kn-block-note">本周 5 道</span>
                </div>
                <div className="kn-trendrows">
                  {[
                    { l: '两数之和', t: '今天', c: 'ok' },
                    { l: '岛屿数量', t: '周三', c: 'ok' },
                    { l: '二分查找', t: '周二', c: 'ok' },
                    { l: '反转链表', t: '周一', c: 'ok' },
                    { l: '最长无重复子串', t: '进行中', c: 'doing' },
                  ].map((r) => (
                    <div className="kn-trendrow" key={r.l}>
                      <span className={`kn-trenddot ${r.c}`} aria-hidden="true" />
                      <span>{r.l}</span>
                      <em>{r.t}</em>
                    </div>
                  ))}
                </div>
              </div>
              <div className="kn-block">
                <div className="kn-block-head">
                  <h3>运行成功率</h3>
                  <span className="kn-block-note">187 次运行</span>
                </div>
                <div className="kn-sparkbig">
                  <Spark data={[12, 18, 9, 24, 16, 31, 22]} tone="ok" />
                  <div>
                    <b className="num">94%</b>
                    <span>近 30 天</span>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="kn-stats-foot">
            <div className="kn-backup">
              <span>
                <Check size={11} /> 最近备份 今天 20:00
              </span>
              <button type="button">
                <Download size={11} /> 导出全部
              </button>
            </div>
          </div>
        </div>
      </Sheet>
    </AppShell>
  )
}
