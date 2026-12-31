import type { AiConfig } from '../core/config'
import type { Difficulty } from '../types/ide'
import { checkCppSyntax } from './syntax'
import type { AiAssistRequest, AiAssistResponse } from './types'

const AI_TIMEOUT_MS = 30000

export interface ParsedProblemDraft {
  title: string
  difficulty: Difficulty
  tags: string[]
  source: string
  statement: string
  sampleInput: string
  sampleOutput: string
}

/**
 * 将粘贴的题面文本拆解为结构化题目草稿（离线规则兜底，也可配合在线 AI 解析）。
 */
export function parseRawProblemText(raw: string): ParsedProblemDraft {
  const clean = raw.replace(/\r\n/g, '\n').trim()
  const lines = clean
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const firstLine = (lines[0] ?? '未命名题目')
    .replace(/^#+\s*/, '')
    .replace(/^\d+[.)、]\s*/, '')
    .trim()

  let difficulty: Difficulty = '中等'
  if (/简单|Easy/i.test(clean)) difficulty = '简单'
  else if (/困难|Hard/i.test(clean)) difficulty = '困难'

  const inputMatch = clean.match(/(?:示例\s*输入|输入|Input)\s*[：:]\s*([^\n]+)/i)
  const outputMatch = clean.match(/(?:示例\s*输出|输出|Output)\s*[：:]\s*([^\n]+)/i)

  const tagRules: [RegExp, string][] = [
    [/哈希|map|hash/i, '哈希表'],
    [/滑动窗口|子串|window/i, '滑动窗口'],
    [/链表|ListNode/i, '链表'],
    [/二叉树|TreeNode|中序|先序|后序/i, '二叉树'],
    [/动态规划|dp|状态转移|最长公共/i, '动态规划'],
    [/网格|岛屿|DFS|BFS|图/i, '图论'],
    [/二分|有序数组/i, '二分查找'],
    [/栈|括号|单调栈/i, '栈'],
    [/双指针/i, '双指针'],
  ]
  const tags = tagRules.filter(([re]) => re.test(clean)).map(([, label]) => label)

  let source = '自定义'
  if (/leetcode|力扣/i.test(clean)) source = 'LeetCode'
  else if (/codeforces/i.test(clean)) source = 'Codeforces'
  else if (/atcoder/i.test(clean)) source = 'AtCoder'
  else if (/洛谷|luogu/i.test(clean)) source = '洛谷'

  const bodyLines = lines
    .slice(1)
    .filter((line) => !/^(?:示例\s*)?(?:输入|输出|Input|Output)\s*[：:]/i.test(line))
  const statement = bodyLines.join('\n').trim() || clean || '暂无题目描述。'

  return {
    title: firstLine || '未命名题目',
    difficulty,
    tags: tags.length > 0 ? tags.slice(0, 4) : ['算法'],
    source,
    statement,
    sampleInput: inputMatch?.[1]?.trim() || '',
    sampleOutput: outputMatch?.[1]?.trim() || '',
  }
}

function buildPrompt(req: AiAssistRequest): string {
  const { task, title, language, statement, code, selectedLine, lastStderr, failedCase, rawProblemText, question } =
    req
  if (task === 'parse-problem') {
    return [
      '请把下面粘贴的算法题目文本解析为严格 JSON（不要 markdown 代码块包裹，直接输出 JSON）：',
      '字段：{ "title": string, "difficulty": "简单"|"中等"|"困难", "source": string, "tags": string[], "statement": string (清晰 Markdown), "sampleInput": string, "sampleOutput": string }',
      '',
      rawProblemText ?? '',
    ].join('\n')
  }

  const lang = language || 'cpp'
  const context = [
    title ? `当前对象：${title}` : '',
    statement ? `题面/说明：\n${statement}` : '',
    code ? `当前代码 (${lang})：\n\`\`\`${lang}\n${code}\n\`\`\`` : '',
    selectedLine ? `当前光标行：第 ${selectedLine} 行` : '',
    lastStderr ? `最近报错输出：\n${lastStderr}` : '',
    failedCase
      ? `失败样例：输入=${failedCase.input}，期望=${failedCase.expect}，实际=${failedCase.actual ?? '—'}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  if (task === 'ask' && question) {
    return `${context}\n\n用户问题：${question}`
  }
  if (task === 'walkthrough') {
    return `${context}\n\n请用简明分步清单解释这段代码的执行流程与关键状态变化，指出核心不变量或容易踩坑的分支。`
  }
  if (task === 'diagnose') {
    return `${context}\n\n请直接定位可能的语法/运行时错误、越界、空值、边界遗漏或死循环，并给出最小修改建议。`
  }
  return `${context}\n\n请分析当前代码的时间与空间复杂度，并给出更清晰或更高效的写法建议。`
}

function buildHeuristicResponse(req: AiAssistRequest): AiAssistResponse {
  const { task, code = '', language = 'cpp', selectedLine, lastStderr, rawProblemText, question } = req

  if (task === 'parse-problem') {
    const draft = parseRawProblemText(rawProblemText ?? '')
    return {
      mode: 'offline-heuristic',
      title: '题面拆解（本地规则）',
      markdown: JSON.stringify(draft),
    }
  }

  const lines = code.split('\n')
  const lineText = selectedLine ? (lines[Math.max(0, selectedLine - 1)] ?? '').trim() : ''

  if (task === 'walkthrough') {
    const loops = lines.filter((l) => /\b(for|while)\b/.test(l)).length
    const branches = lines.filter((l) => /\bif\b/.test(l)).length
    return {
      mode: 'offline-heuristic',
      title: '代码走查（离线预览）',
      markdown: [
        '> 未配置在线模型 Key，以下为本地结构摘要。在左下角「设置」填入 OpenAI 兼容接口即可启用实时 AI 助手。',
        '',
        `- **语言**：\`${language}\` · 共 **${lines.length}** 行`,
        `- **控制流**：检测到 **${loops}** 处循环、**${branches}** 处条件分支`,
        lineText ? `- **光标第 ${selectedLine} 行**：\`${lineText}\`` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }

  if (task === 'diagnose') {
    const isCpp = language === 'cpp' || language === 'c'
    const syntaxDiags = isCpp ? checkCppSyntax(code) : []
    const issues = syntaxDiags.map((d) => `第 ${d.line} 行（${d.level === 'error' ? '错误' : '提醒'}）：${d.text}`)
    if (lastStderr) issues.push(`最近报错：\`${lastStderr.split('\n')[0]}\``)
    return {
      mode: 'offline-heuristic',
      title: '错误诊断（离线预览）',
      markdown:
        issues.length > 0
          ? issues.map((x) => `- ${x}`).join('\n')
          : '- 本地静态检查未发现明显括号或语法隐患，建议检查空输入、单元素及极值边界。',
    }
  }

  if (task === 'ask') {
    return {
      mode: 'offline-heuristic',
      title: '离线模式提示',
      markdown: `收到问题「${question ?? ''}」。当前未配置在线 AI 接口，请在左下角「设置 → AI 助手」填写 API Base URL、Model 与 Key 后重试。`,
    }
  }

  return {
    mode: 'offline-heuristic',
    title: '复杂度与优化（离线预览）',
    markdown: [
      `- 当前源码共 **${lines.length}** 行（语言：\`${language}\`）。`,
      '- 配置在线模型后，可自动分析渐进时间/空间复杂度并给出更精炼的实现建议。',
    ].join('\n'),
  }
}

export async function runAiAssist(
  req: AiAssistRequest,
  aiConfig: AiConfig,
  options?: { signal?: AbortSignal; localApiBaseUrl?: string; localApiToken?: string },
): Promise<AiAssistResponse> {
  const canUseProxy =
    aiConfig.provider === 'openai-compatible' &&
    Boolean(aiConfig.useLocalProxy) &&
    (options?.localApiBaseUrl !== undefined || Boolean(options?.localApiToken?.trim()))
  const canCallDirect = aiConfig.provider === 'openai-compatible' && Boolean(aiConfig.apiKey.trim())

  if (canUseProxy || canCallDirect) {
    const base = aiConfig.baseUrl.trim().replace(/\/+$/, '')
    const controller = new AbortController()
    const timer = globalThis.setTimeout(() => controller.abort(), AI_TIMEOUT_MS)
    const onExternalAbort = () => controller.abort()
    options?.signal?.addEventListener('abort', onExternalAbort, { once: true })

    const messages = [
      {
        role: 'system',
        content: '你是一位克制精准的多语言编程与算法导师。直接输出清晰结论与最小改动建议，不寒暄，不编造运行结果。',
      },
      { role: 'user', content: buildPrompt(req) },
    ]
    const model = aiConfig.model.trim() || 'gpt-4o-mini'

    try {
      const proxyBase = (options?.localApiBaseUrl ?? '').trim().replace(/\/+$/, '')
      const endpoint = canUseProxy ? `${proxyBase}/api/ai/chat` : `${base}/chat/completions`

      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (canUseProxy) {
        const localToken = options?.localApiToken?.trim()
        if (localToken) headers.Authorization = `Bearer ${localToken}`
      } else {
        headers.Authorization = `Bearer ${aiConfig.apiKey.trim()}`
      }

      const payload = canUseProxy
        ? { baseUrl: base, model, temperature: 0.2, messages, apiKey: aiConfig.apiKey.trim() || undefined }
        : { model, temperature: 0.2, messages }

      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        throw new Error(`模型接口返回异常（HTTP ${res.status}）`)
      }
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] }
      const content = json.choices?.[0]?.message?.content?.trim()
      if (content) {
        return {
          mode: 'openai-compatible',
          title: `${model}${canUseProxy ? '（本地转发）' : ''}`,
          markdown: content,
        }
      }
    } finally {
      globalThis.clearTimeout(timer)
      options?.signal?.removeEventListener('abort', onExternalAbort)
    }
  }

  return buildHeuristicResponse(req)
}

export async function parseProblemWithAi(
  rawText: string,
  aiConfig: AiConfig,
  options?: { localApiBaseUrl?: string; localApiToken?: string },
): Promise<ParsedProblemDraft> {
  const fallback = parseRawProblemText(rawText)
  if (aiConfig.provider !== 'openai-compatible' || (!aiConfig.apiKey.trim() && !aiConfig.useLocalProxy)) {
    return fallback
  }
  try {
    const res = await runAiAssist({ task: 'parse-problem', rawProblemText: rawText }, aiConfig, options)
    const stripped = res.markdown.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
    const parsed = JSON.parse(stripped) as Partial<ParsedProblemDraft>
    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : fallback.title,
      difficulty:
        parsed.difficulty === '简单' || parsed.difficulty === '中等' || parsed.difficulty === '困难'
          ? parsed.difficulty
          : fallback.difficulty,
      source: typeof parsed.source === 'string' && parsed.source.trim() ? parsed.source.trim() : fallback.source,
      tags: Array.isArray(parsed.tags) && parsed.tags.length > 0 ? parsed.tags.map(String) : fallback.tags,
      statement:
        typeof parsed.statement === 'string' && parsed.statement.trim()
          ? parsed.statement.trim()
          : fallback.statement,
      sampleInput: typeof parsed.sampleInput === 'string' ? parsed.sampleInput : fallback.sampleInput,
      sampleOutput: typeof parsed.sampleOutput === 'string' ? parsed.sampleOutput : fallback.sampleOutput,
    }
  } catch {
    return fallback
  }
}
