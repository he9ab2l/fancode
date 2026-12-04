import { useState } from 'react'
import { Select } from 'glisse'
import type { VizSnapshot } from '../lib/data'

const modeOptions = [
  { value: 'auto', label: '自动随帧' },
  { value: 'array', label: '数组' },
  { value: 'matrix', label: '二维数组' },
  { value: 'string', label: '字符串' },
  { value: 'list', label: '链表' },
  { value: 'stack_queue', label: '栈与队列' },
  { value: 'tree', label: '二叉树' },
  { value: 'graph', label: '图结构' },
  { value: 'stl', label: 'STL 容器' },
  { value: 'struct', label: '结构体' },
]

export default function DataStructViz({ viz }: { viz: VizSnapshot }) {
  const [override, setOverride] = useState('auto')
  const mode = override === 'auto' ? viz.kind : (override as VizSnapshot['kind'])

  const arrayItems = viz.arrayItems ?? [
    { index: 0, val: '2', pointers: ['i'], active: true },
    { index: 1, val: '7' },
    { index: 2, val: '11' },
    { index: 3, val: '15' },
  ]
  const matrixRows = viz.matrixRows ?? [
    ['0', '0', '0', '0'],
    ['0', '1', '1', '1'],
    ['0', '1', '2', '2'],
  ]
  const listNodes = viz.listNodes ?? [
    { id: '1', val: '1', next: '2', pointers: ['prev'] },
    { id: '2', val: '2', next: '3', pointers: ['curr'] },
    { id: '3', val: '3', next: null, pointers: ['next'] },
  ]
  const stackItems = viz.stackItems ?? ['Node(1)', 'Node(2)', 'Node(3)']
  const treeNodes = viz.treeNodes ?? [
    { id: '1', val: '1', left: '2', right: '3', active: true },
    { id: '2', val: '2' },
    { id: '3', val: '3' },
  ]
  const graphEdges = viz.graphEdges ?? [
    { from: '0', to: '1' },
    { from: '0', to: '2' },
    { from: '1', to: '3' },
  ]
  const stlPairs = viz.stlPairs ?? [
    { key: '2', val: 'idx 0', active: true },
    { key: '7', val: 'idx 1' },
  ]
  const structFields = viz.structFields ?? [
    { name: 'val', type: 'int', val: '1' },
    { name: 'next', type: 'ListNode*', val: '0x6010…040' },
  ]

  return (
    <div className="viz-wrap">
      <div className="viz-head">
        <b>{override === 'auto' ? viz.title : modeOptions.find((m) => m.value === override)?.label}</b>
        <Select
          aria-label="切换数据结构可视化类型"
          size="sm"
          value={override}
          onValueChange={setOverride}
          items={modeOptions}
        />
      </div>

      {(mode === 'array' || mode === 'string') && (
        <div className="viz-array">
          {arrayItems.map((cell) => (
            <div className={`viz-cell${cell.active ? ' is-active' : ''}`} key={cell.index}>
              <span className="viz-idx mono">[{cell.index}]</span>
              <b className="mono">{cell.val}</b>
              <div className="viz-ptrs">
                {(cell.pointers ?? []).map((p) => (
                  <span className="viz-ptr" key={p}>
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'matrix' && (
        <div className="viz-matrix">
          {matrixRows.map((row, r) => (
            <div className="viz-mrow" key={r}>
              {row.map((cell, c) => (
                <span className={`viz-mcell mono${cell !== '0' ? ' is-hot' : ''}`} key={c}>
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>
      )}

      {mode === 'list' && (
        <div className="viz-list">
          {listNodes.map((node, idx) => (
            <div className="viz-lnode-wrap" key={node.id}>
              <div className={`viz-lnode${node.flipped ? ' is-flipped' : ''}`}>
                <b className="mono">{node.val}</b>
                <span className="mono">{node.next ? `-> ${node.next}` : '-> null'}</span>
                {(node.pointers ?? []).length > 0 && (
                  <span className="viz-ptr">{node.pointers?.join('/')}</span>
                )}
              </div>
              {idx < listNodes.length - 1 && <span className="viz-arrow" aria-hidden="true">{node.flipped ? '←' : '→'}</span>}
            </div>
          ))}
        </div>
      )}

      {mode === 'stack_queue' && (
        <div className="viz-sq">
          <div className="viz-sq-col">
            <span className="muted">栈 (LIFO)</span>
            <div className="viz-stack">
              {stackItems.map((it, idx) => (
                <div className={`viz-sq-item mono${idx === 0 ? ' is-top' : ''}`} key={it + idx}>
                  {it}
                </div>
              ))}
            </div>
          </div>
          <div className="viz-sq-col">
            <span className="muted">队列 (FIFO)</span>
            <div className="viz-queue">
              {stackItems.map((it, idx) => (
                <div className={`viz-sq-item mono${idx === 0 ? ' is-top' : ''}`} key={it + idx}>
                  {it}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'tree' && (
        <div className="viz-tree">
          <svg viewBox="0 0 260 130" className="viz-tree-svg" role="img" aria-label="二叉树可视化">
            <line x1="130" y1="24" x2="72" y2="72" className="viz-edge" />
            <line x1="130" y1="24" x2="188" y2="72" className="viz-edge" />
            <line x1="188" y1="72" x2="152" y2="112" className="viz-edge" />
            {treeNodes.map((n, idx) => {
              const coords = [
                [130, 24],
                [188, 72],
                [152, 112],
              ]
              const [cx, cy] = coords[idx] ?? [72, 72]
              return (
                <g key={n.id}>
                  <circle cx={cx} cy={cy} r="15" className={n.active ? 'viz-tnode is-active' : 'viz-tnode'} />
                  <text x={cx} y={cy + 4} textAnchor="middle" className="viz-ttext">
                    {n.val}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      )}

      {mode === 'graph' && (
        <div className="viz-graph">
          {graphEdges.map((e, idx) => (
            <div className="viz-gedge mono" key={idx}>
              <span>{e.from}</span>
              <span aria-hidden="true">──</span>
              <span>{e.to}</span>
            </div>
          ))}
        </div>
      )}

      {mode === 'stl' && (
        <div className="viz-stl">
          {stlPairs.map((pair) => (
            <div className={`viz-stl-row${pair.active ? ' is-active' : ''}`} key={pair.key}>
              <span className="mono">{pair.key}</span>
              <code className="mono">{pair.val}</code>
            </div>
          ))}
        </div>
      )}

      {mode === 'struct' && (
        <div className="viz-struct">
          {structFields.map((f) => (
            <div className="viz-struct-row" key={f.name}>
              <span className="mono">{f.name}</span>
              <span className="muted mono">{f.type}</span>
              <code className="mono">{f.val}</code>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
