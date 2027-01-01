import { isValidElement, memo, useEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import 'katex/dist/katex.min.css'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { cn } from '../lib/utils'

const REMARK_PLUGINS = [remarkGfm, remarkMath]
const REHYPE_PLUGINS = [rehypeKatex]

function extractTextContent(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractTextContent).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextContent(node.props.children)
  }
  return ''
}

function CodeBlockPre({ children, ...rest }: ComponentPropsWithoutRef<'pre'>) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    const codeText = extractTextContent(children).replace(/\n$/, '')
    if (!codeText) return
    try {
      await navigator.clipboard?.writeText(codeText)
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
        timerRef.current = null
      }, 1500)
    } catch {
      // Clipboard API unavailable in restricted context
    }
  }

  return (
    <div className="group relative my-[0.65em]">
      <pre {...rest} className={cn('!my-0 pr-10', rest.className)}>
        {children}
      </pre>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={copied ? '已复制代码' : '复制代码'}
        title={copied ? '已复制' : '复制代码块'}
        className="absolute right-1.5 top-1.5 flex h-6 w-6 min-h-[24px] min-w-[24px] items-center justify-center rounded-[5px] border border-[var(--control-border)] bg-[var(--card)] text-[var(--muted)] opacity-80 transition-opacity hover:text-[var(--ink)] hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
      >
        {copied ? (
          <Check className="h-3 w-3 text-[var(--ok)]" aria-hidden="true" />
        ) : (
          <Copy className="h-3 w-3" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

const MARKDOWN_COMPONENTS = {
  pre: CodeBlockPre,
}

const MarkdownView = memo(function MarkdownView({
  content,
  className,
}: {
  content: string
  className?: string
}) {
  return (
    <div className={cn('fc-prose', className)}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={MARKDOWN_COMPONENTS}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
})

export default MarkdownView
