const KEYWORDS = new Set([
  'include', 'using', 'namespace', 'return', 'for', 'while', 'if', 'else', 'const',
  'auto', 'struct', 'class', 'public', 'private', 'new', 'delete', 'void', 'true',
  'false', 'nullptr', 'break', 'continue', 'template', 'typename', 'inline', 'unsigned',
])

const TYPES = new Set([
  'int', 'long', 'double', 'float', 'char', 'bool', 'size_t', 'string', 'vector',
  'unordered_map', 'map', 'set', 'queue', 'stack', 'pair', 'cout', 'cin', 'endl',
  'bits', 'std', 'unordered_set', 'priority_queue', 'deque',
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
  onToggleBreakpoint,
  compact,
}: {
  lines: string[]
  start?: number
  active?: number
  breakpoints?: number[]
  onToggleBreakpoint?: (line: number) => void
  compact?: boolean
}) {
  return (
    <div className={`cblock${compact ? ' is-compact' : ''}`}>
      {lines.map((line, i) => {
        const n = start + i
        const isActive = n === active
        const isBp = breakpoints.includes(n)
        return (
          <div className={`cl${isActive ? ' is-active' : ''}`} key={n}>
            {onToggleBreakpoint ? (
              <button
                type="button"
                className={`cbp-btn${isBp ? ' is-on' : ''}`}
                aria-label={`切换第 ${n} 行断点`}
                aria-pressed={isBp}
                onClick={() => onToggleBreakpoint(n)}
              />
            ) : (
              <span className={`cbp-btn${isBp ? ' is-on' : ''}`} aria-hidden="true" />
            )}
            <span className="cn">{n}</span>
            <code>
              {line.length === 0 ? '\u00a0' : tokenize(line).map((t, k) => (
                <span key={k} className={t.cls ? `tk-${t.cls}` : undefined}>
                  {t.text}
                </span>
              ))}
            </code>
          </div>
        )
      })}
    </div>
  )
}
