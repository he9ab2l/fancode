import { useMemo, useState } from 'react'
import { ChevronDownIcon, ChevronRightIcon } from './Icons'

const KEYWORDS = new Set([
  'include',
  'using',
  'namespace',
  'return',
  'for',
  'while',
  'if',
  'else',
  'const',
  'auto',
  'struct',
  'class',
  'public',
  'private',
  'new',
  'delete',
  'void',
  'true',
  'false',
  'nullptr',
  'break',
  'continue',
  'template',
  'typename',
  'inline',
  'unsigned',
])

const TYPES = new Set([
  'int',
  'long',
  'double',
  'float',
  'char',
  'bool',
  'size_t',
  'string',
  'vector',
  'unordered_map',
  'map',
  'set',
  'queue',
  'stack',
  'pair',
  'cout',
  'cin',
  'endl',
  'bits',
  'std',
  'unordered_set',
  'priority_queue',
  'deque',
])

type Tok = { text: string; cls?: string }

export function tokenize(line: string): Tok[] {
  const out: Tok[] = []
  const re = /(\/\/.*$|#\w+|[A-Za-z_]\w*|\d+(?:\.\d+)?|"[^"]*"|'(?:[^'\\]|\\.)*'|\s+|.)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line))) {
    const text = m[0]
    let cls: string | undefined
    if (text.startsWith('//')) cls = 'c'
    else if (text.startsWith('#')) cls = 'p'
    else if (/^[A-Za-z_]/.test(text)) {
      if (KEYWORDS.has(text)) cls = 'k'
      else if (TYPES.has(text)) cls = 't'
      else if (/^[A-Z]/.test(text)) cls = 'ty'
      else cls = 'id'
    } else if (/^\d/.test(text)) cls = 'n2'
    else if (text.startsWith('"') || text.startsWith("'")) cls = 's'
    else if (/^[{}()[\];,.<>=+\-*/%!&|:?~^]$/.test(text)) cls = 'o'
    out.push({ text, cls })
  }
  return out
}

export default function CodeBlock({
  lines,
  start = 1,
  active,
  breakpoints = [],
  disabledBreakpoints = [],
  diagnosticLines = [],
  onToggleBreakpoint,
  onSelectLine,
  foldable,
  compact,
}: {
  lines: string[]
  start?: number
  active?: number
  breakpoints?: number[]
  disabledBreakpoints?: number[]
  diagnosticLines?: number[]
  onToggleBreakpoint?: (line: number) => void
  onSelectLine?: (line: number) => void
  foldable?: boolean
  compact?: boolean
}) {
  const [folded, setFolded] = useState<Record<number, number>>({})

  const foldRanges = useMemo(() => {
    const map = new Map<number, number>()
    if (!foldable) return map
    const stack: number[] = []
    lines.forEach((line, i) => {
      const lineNo = start + i
      const trimmed = line.trim()
      if (trimmed.endsWith('{') && !trimmed.startsWith('//')) {
        stack.push(lineNo)
      } else if (trimmed.startsWith('}') && stack.length > 0) {
        const openLine = stack.pop()!
        if (lineNo - openLine >= 2) {
          map.set(openLine, lineNo)
        }
      }
    })
    return map
  }, [lines, start, foldable])

  const hiddenLines = useMemo(() => {
    const hidden = new Set<number>()
    for (const [startStr, endLine] of Object.entries(folded)) {
      const sLine = Number(startStr)
      for (let ln = sLine + 1; ln <= endLine; ln++) hidden.add(ln)
    }
    return hidden
  }, [folded])

  const toggleFold = (openLine: number) => {
    const endLine = foldRanges.get(openLine)
    if (!endLine) return
    setFolded((prev) => {
      const next = { ...prev }
      if (next[openLine]) delete next[openLine]
      else next[openLine] = endLine
      return next
    })
  }

  return (
    <div className={`cblock${compact ? ' is-compact' : ''}`}>
      {lines.map((line, i) => {
        const n = start + i
        if (hiddenLines.has(n)) return null
        const isActive = n === active
        const isBp = breakpoints.includes(n)
        const isBpDisabled = disabledBreakpoints.includes(n)
        const hasDiag = diagnosticLines.includes(n)
        const foldEnd = foldRanges.get(n)
        const isFolded = Boolean(folded[n])
        return (
          <div
            className={`cl${isActive ? ' is-active' : ''}${hasDiag ? ' is-diag' : ''}`}
            key={n}
            onClick={() => onSelectLine?.(n)}
          >
            {onToggleBreakpoint ? (
              <button
                type="button"
                className={`cbp-btn${isBp ? ' is-on' : ''}${isBpDisabled ? ' is-muted' : ''}`}
                aria-label={`切换第 ${n} 行断点`}
                aria-pressed={isBp}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleBreakpoint(n)
                }}
              />
            ) : (
              <span className={`cbp-btn${isBp ? ' is-on' : ''}`} aria-hidden="true" />
            )}

            <span className="cn">{n}</span>

            {foldable ? (
              foldEnd ? (
                <button
                  type="button"
                  className="cfold-btn"
                  aria-label={isFolded ? `展开第 ${n} 行代码块` : `折叠第 ${n} 行代码块`}
                  aria-expanded={!isFolded}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleFold(n)
                  }}
                >
                  {isFolded ? <ChevronRightIcon size={11} /> : <ChevronDownIcon size={11} />}
                </button>
              ) : (
                <span className="cfold-empty" aria-hidden="true" />
              )
            ) : null}

            <code>
              {line.length === 0
                ? '\u00a0'
                : tokenize(line).map((t, k) => (
                    <span key={k} className={t.cls ? `tk-${t.cls}` : undefined}>
                      {t.text}
                    </span>
                  ))}
              {isFolded && foldEnd && (
                <button
                  type="button"
                  className="cfold-pill"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleFold(n)
                  }}
                >
                  … {foldEnd - n} 行
                </button>
              )}
            </code>
          </div>
        )
      })}
    </div>
  )
}
