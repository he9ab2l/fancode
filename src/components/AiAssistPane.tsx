import { useState } from 'react'
import { SegmentedControl } from 'glisse'
import type { DebugFrame, ProblemEntry } from '../lib/data'
import { ExpandIcon, SparkleIcon } from './Icons'

export default function AiAssistPane({
  problem,
  activeCode,
  selectedLine,
  frame,
  expanded,
  onToggleExpand,
}: {
  problem: ProblemEntry
  activeCode: string
  selectedLine: number
  frame?: DebugFrame
  expanded?: boolean
  onToggleExpand?: () => void
}) {
  const [mode, setMode] = useState('explain')
  const [hintLevel, setHintLevel] = useState(0)
  const lines = activeCode.split('\n')
  const lineText = lines[Math.max(0, selectedLine - 1)] ?? ''
  const refSolution = problem.solutions[0]
  const hints = [
    `先从约束估算可行复杂度：${problem.aiSummary.complexity}`,
    `优先检查这些坑点：${problem.aiSummary.pitfall}`,
    `整体方向：${problem.aiSummary.approach}${refSolution ? ` 可对照「${refSolution.title}」。` : ''}`,
  ]

  const explainLine = () => {
    const t = lineText.trim()
    if (!t) return '空行，用于分隔代码块。'
    if (t.includes('unordered_map')) return '定义哈希映射表，提供均摊 O(1) 的键值查找与写入。'
    if (t.includes('for (')) return '线性遍历输入数组，每次迭代处理一个当前元素。'
    if (t.includes('if (')) return '条件分支检查：验证目标补数或边界条件是否满足。'
    if (t.includes('return')) return '结束当前函数并将计算结果返回给调用方。'
    return `执行语句：${t}`
  }

  return (
    <section className="ai-pane panel" aria-label="AI 代码辅助">
      <div className="ai-bar">
        <span className="ai-title">
          <SparkleIcon size={13} />
          <b>代码辅助</b>
        </span>

        <SegmentedControl
          aria-label="辅助模式"
          size="sm"
          value={mode}
          onValueChange={setMode}
          items={[
            { value: 'explain', label: '行解释' },
            { value: 'diag', label: '错误分析' },
            { value: 'idea', label: '思路' },
            { value: 'diff', label: '对比' },
          ]}
        />

        {onToggleExpand && (
          <button
            type="button"
            className={`dbg-ctrl${expanded ? ' is-active' : ''}`}
            aria-label={expanded ? '还原代码辅助' : '放大代码辅助'}
            onClick={onToggleExpand}
          >
            <ExpandIcon size={13} />
          </button>
        )}
      </div>

      <div className="ai-body">
        {mode === 'explain' && (
          <div className="ai-sections">
            <div className="ai-block">
              <div className="ai-label">当前第 {selectedLine} 行解释</div>
              <code className="ai-code mono">{lineText.trim() || '// 空行'}</code>
              <p>{explainLine()}</p>
            </div>

            <div className="ai-block">
              <div className="ai-label">函数功能与表达式拆解</div>
              <p>{problem.aiSummary.approach}</p>
            </div>

            {frame && (
              <div className="ai-block">
                <div className="ai-label">当前调试帧变量与指针</div>
                <ul className="ai-kvlist">
                  {frame.vars.slice(0, 4).map((v) => (
                    <li key={v.name}>
                      <code className="mono">{v.name}</code>
                      <span>{v.type} = {v.value}</span>
                    </li>
                  ))}
                  {frame.ptr && (
                    <li>
                      <code className="mono">{frame.ptr.name}</code>
                      <span>指向 {frame.ptr.addr} ({frame.ptr.target})</span>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
        )}

        {mode === 'diag' && (
          <div className="ai-sections">
            <div className="ai-block">
              <div className="ai-label">常见编译与运行错因</div>
              <p>{problem.aiSummary.pitfall}</p>
            </div>
            <div className="ai-block">
              <div className="ai-label">边界检查结果</div>
              <p>
                {activeCode.includes('SYNTAX_ERROR')
                  ? '检测到语法占位错误标记，请移除 SYNTAX_ERROR 后重新编译。'
                  : '当前源码语法完整，建议重点核对空输入与同值下标复用样例。'}
              </p>
            </div>
          </div>
        )}

        {mode === 'idea' && (
          <div className="ai-sections">
            <div className="ai-block">
              <div className="ai-label">三级渐进提示</div>
              {hints.slice(0, hintLevel).map((hint, i) => (
                <p className="ai-hint" key={i}>
                  <b>提示 {i + 1}</b>
                  {hint}
                </p>
              ))}
              {hintLevel < hints.length ? (
                <button type="button" className="lnkbtn is-sm" onClick={() => setHintLevel((v) => v + 1)}>
                  看下一层提示
                </button>
              ) : (
                <button type="button" className="lnkbtn is-sm" onClick={() => setHintLevel(0)}>
                  收起提示
                </button>
              )}
            </div>
            <div className="ai-block">
              <div className="ai-label">复杂度分析</div>
              <p>{problem.aiSummary.complexity}</p>
            </div>
            <div className="ai-block">
              <div className="ai-label">识别知识点</div>
              <div className="ai-tags">
                {problem.aiSummary.knowledgeTags.map((t) => (
                  <span className="chip chip-accent" key={t}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {mode === 'diff' && (
          <div className="ai-sections">
            <div className="ai-block">
              <div className="ai-label">优化与重构建议</div>
              <p>{problem.aiSummary.refactorTip}</p>
            </div>
            {refSolution && (
              <div className="ai-block">
                <div className="ai-label">参考解法对比 ({refSolution.title} · {refSolution.time})</div>
                <pre className="ai-diff mono">{refSolution.code}</pre>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
