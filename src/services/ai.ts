import type { AiConfig } from '../core/config'
import type { Difficulty } from '../types/domain'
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
 * 将粘贴的题面文本拆解为结构化题目草稿（供离线模式与导入弹窗复用）。
 */
export function parseRawProblemText(raw: string): ParsedProblemDraft {
  const clean = raw.replace(/\r\n/g, '\n').trim()
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean)
  const firstLine = (lines[0] ?? '未命名题目').replace(/^#+\s*/, '').replace(/^\d+[.)、]\s*/, '').trim()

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

  let source = '文本解析'
  if (/leetcode|力扣/i.test(clean)) source = 'LeetCode'
  else if (/codeforces/i.test(clean)) source = 'Codeforces'
  else if (/atcoder/i.test(clean)) source = 'AtCoder'
  else if (/洛谷|luogu/i.test(clean)) source = '洛谷'

  const bodyLines = lines.slice(1).filter((line) => !/^(?:示例\s*)?(?:输入|输出|Input|Output)\s*[：:]/i.test(line))
  const statement = bodyLines.join('\n').trim() || clean || '暂无题目描述。'

  return {
    title: firstLine || '未命名题目',
    difficulty,
    tags: tags.length > 0 ? tags.slice(0, 4) : ['算法'],
    source,
    statement,
    sampleInput: inputMatch?.[1]?.trim() || 'nums = [1, 2, 3]',
    sampleOutput: outputMatch?.[1]?.trim() || '6',
  }
}

function buildPrompt(req: AiAssistRequest): string {
  const { task, problem, code, selectedLine, lastStderr, failedCase, rawProblemText } = req
  if (task === 'parse-problem') {
    return [
      '请把下面的算法题目文本整理为清晰 Markdown 摘要（包含标题、核心题意、输入输出约定、示例与建议标签）：',
      rawProblemText ?? '',
    ].join('\n\n')
  }

  const context = [
    `题目：#${problem.id} ${problem.title} (${problem.difficulty})`,
    `题面：${problem.statement}`,
    `当前代码 (${problem.standard})：\n\`\`\`cpp\n${code}\n\`\`\``,
    selectedLine ? `当前光标行：第 ${selectedLine} 行` : '',
    lastStderr ? `最近错误输出：\n${lastStderr}` : '',
    failedCase ? `失败样例：输入=${failedCase.input}，期望=${failedCase.expect}，实际=${failedCase.actual}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  if (task === 'walkthrough') {
    return `${context}\n\n请结合第一组样例，用分步清单模拟关键变量变化，简明说明每段代码的作用与控制流转折。`
  }
  if (task === 'diagnose') {
    return `${context}\n\n请聚焦具体缺陷：定位编译错误、数组越界、空指针、边界遗漏或死循环条件，给出最小修改方案。`
  }
  return `${context}\n\n请分析当前解法的时间与空间复杂度，并给出更简洁的 STL 或算法改进建议。`
}

function buildHeuristicResponse(req: AiAssistRequest): AiAssistResponse {
  const { task, problem, code, selectedLine, lastStderr, rawProblemText } = req

  if (task === 'parse-problem') {
    const draft = parseRawProblemText(rawProblemText ?? problem.statement)
    return {
      mode: 'offline-heuristic',
      title: '题面拆解（本地规则）',
      markdown: [
        `### ${draft.title}`,
        '',
        `- **来源**：${draft.source} · **难度**：${draft.difficulty}`,
        `- **建议标签**：${draft.tags.join(' / ')}`,
        `- **示例输入**：\`${draft.sampleInput}\``,
        `- **示例输出**：\`${draft.sampleOutput}\``,
        '',
        draft.statement,
      ].join('\n'),
    }
  }

  const lines = code.split('\n')
  const lineText = selectedLine ? (lines[Math.max(0, selectedLine - 1)] ?? '').trim() : ''

  if (task === 'walkthrough') {
    const sample = problem.samples[0]
    const loops = lines.filter((l) => /\b(for|while)\b/.test(l)).length
    const branches = lines.filter((l) => /\bif\b/.test(l)).length
    return {
      mode: 'offline-heuristic',
      title: '逻辑走查（本地分析）',
      markdown: [
        '> 未配置模型 API Key，当前基于源码结构与题目要点生成本地摘要。前往「设置 → 后端执行与 AI 接口」配置后可启用在线分析。',
        '',
        `- **核心思路**：${problem.aiSummary.approach}`,
        `- **代码结构**：共 ${lines.length} 行，包含 **${loops}** 处循环与 **${branches}** 处条件分支。`,
        lineText ? `- **光标第 ${selectedLine} 行**：\`${lineText}\`` : '',
        sample ? `- **手算样例**：输入 \`${sample.input}\` → 期望 \`${sample.output}\`` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }

  if (task === 'diagnose') {
    const syntaxDiags = checkCppSyntax(code)
    const issues = syntaxDiags.map((d) => `第 ${d.line} 行（${d.level === 'error' ? '错误' : '提醒'}）：${d.text}`)
    if (lastStderr) {
      issues.push(`最近一次错误输出：\`${lastStderr.split('\n')[0]}\``)
    }
    return {
      mode: 'offline-heuristic',
      title: '边界与错误检查（本地分析）',
      markdown: [
        `> 常见易错点：${problem.aiSummary.pitfall}`,
        '',
        ...(issues.length > 0
          ? issues.map((x) => `- ${x}`)
          : ['- 静态扫描未发现语法或无符号下标隐患，建议核对空输入、单元素及边界极值。']),
      ].join('\n'),
    }
  }

  return {
    mode: 'offline-heuristic',
    title: '复杂度与优化参考（本地分析）',
    markdown: [
      `- **参考复杂度**：${problem.aiSummary.complexity}`,
      `- **精简建议**：${problem.aiSummary.refactorTip}`,
      `- **关联知识点**：${problem.aiSummary.knowledgeTags.join(' · ')}`,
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
    Boolean(options?.localApiBaseUrl?.trim())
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
        content: '你是 C/C++ 算法调试助手。直接输出简明准确的 Markdown 分析，不寒暄，不编造运行结果。',
      },
      { role: 'user', content: buildPrompt(req) },
    ]
    const model = aiConfig.model.trim() || 'gpt-4o-mini'

    try {
      const endpoint = canUseProxy
        ? `${options!.localApiBaseUrl!.trim().replace(/\/+$/, '')}/api/ai/chat`
        : `${base}/chat/completions`

      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (canUseProxy) {
        const localToken = options?.localApiToken?.trim()
        if (localToken) {
          headers.Authorization = `Bearer ${localToken}`
        }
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
          title: `${model}${canUseProxy ? '（本地转发）' : ''} 分析`,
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
