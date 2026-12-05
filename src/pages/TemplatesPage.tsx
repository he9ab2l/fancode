import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import PageHeader from '../components/PageHeader'
import { Button, SearchField } from '../components/ui'
import CodeBlock from '../components/CodeBlock'
import { CopyIcon, PlayIcon } from '../components/Icons'
import { codeTemplates } from '../lib/data'
import './templates.css'

export default function TemplatesPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const rows = codeTemplates.filter((template) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return template.name.toLowerCase().includes(q) || template.snippet.toLowerCase().includes(q)
  })

  const copy = async (id: string, snippet: string) => {
    try {
      await navigator.clipboard?.writeText(snippet)
    } catch {
      // 剪贴板不可用时仍给出视觉确认
    }
    setCopied(id)
    window.setTimeout(() => setCopied((prev) => (prev === id ? null : prev)), 1400)
  }

  return (
    <AppShell>
      <PageHeader
        title="代码模板"
        description="常用竞赛与算法片段，复制到工作空间或演草室"
        actions={
          <SearchField
            placeholder="搜索模板"
            aria-label="搜索代码模板"
            value={query}
            onValueChange={setQuery}
          />
        }
      />

      <div className="tpl-grid">
        {rows.map((template) => (
          <article className="tpl-card" key={template.id}>
            <header className="tpl-head">
              <h2>{template.name}</h2>
              <div className="tpl-actions">
                <Button
                  size="sm"
                  icon={<CopyIcon size={13} />}
                  onClick={() => copy(template.id, template.snippet)}
                >
                  {copied === template.id ? '已复制' : '复制'}
                </Button>
                <Button
                  size="sm"
                  icon={<PlayIcon size={13} />}
                  onClick={() => navigate('/playground')}
                  aria-label={`在演草室打开 ${template.name}`}
                />
              </div>
            </header>
            <CodeBlock lines={template.snippet.split('\n')} compact />
          </article>
        ))}
        {rows.length === 0 && <p className="tpl-empty">没有匹配的模板。</p>}
      </div>
    </AppShell>
  )
}
