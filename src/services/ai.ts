import type { AiConfig } from '../core/config'
import type { AiAssistRequest, AiAssistResponse } from './types'

function buildPrompt(req: AiAssistRequest): string {
  const { task, problem, code, selectedLine, lastStderr, failedCase, rawProblemText } = req
  if (task === 'parse-problem') {
    return [
      '请把下面粘贴的算法题目文本解析为清晰 Markdown 摘要（标题、题意、输入输出、示例、建议标签）：',
      rawProblemText ?? '',
    ].join('\n\n')
  }

  const context = [
    `题目：#${problem.id} ${problem.title} (${problem.difficulty})`,
    `题面：${problem.statement}`,
    `当前代码 (${problem.standard})：\n\`\`\`cpp\n${code}\n\`\`\``,
    selectedLine ? `用户焦点行：第 ${selectedLine} 行` : '',
    lastStderr ? `最近报错输出：\n${lastStderr}` : '',
    failedCase ? `失败样例：输入=${failedCase.input} 期望=${failedCase.expect} 实际=${failedCase.actual}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  if (task === 'walkthrough') {
    return `${context}\n\n请充当克制精炼的代码调试助手：结合第一组样例，用表格或分步清单模拟关键变量变化，逐段解释这段代码做了什么，指出可能让人困惑的控制流细节。`
  }
  if (task === 'diagnose') {
    return `${context}\n\n请只聚焦问题本身：定位可能的编译错误、数组越界、空指针、边界遗漏或死循环条件，给出最小修改建议。`
  }
  return `${context}\n\n请给出当前解法的时间复杂度、空间复杂度分析，以及更精炼的 STL/算法优化思路。`
}

function buildHeuristicResponse(req: AiAssistRequest): AiAssistResponse {
  const { task, problem, code, selectedLine, lastStderr } = req
  const lines = code.split('\n')
  const lineText = selectedLine ? (lines[Math.max(0, selectedLine - 1)] ?? '').trim() : ''

  if (task === 'walkthrough') {
    const sample = problem.samples[0]
    const loops = lines.filter((l) => /\b(for|while)\b/.test(l)).length
    const branches = lines.filter((l) => /\bif\b/.test(l)).length
    return {
      mode: 'offline-heuristic',
      title: '代码逻辑走查（离线分析）',
      markdown: [
        `> 当前未配置在线模型 Key，以下基于源码结构与题目元信息生成静态走查。可在「设置 → 后端与接口」填写 OpenAI 兼容接口开启实时逐行推演。`,
        '',
        `- **核心思路**：${problem.aiSummary.approach}`,
        `- **结构扫描**：共 ${lines.length} 行，检测到 **${loops}** 处循环与 **${branches}** 处条件分支。`,
        lineText ? `- **当前第 ${selectedLine} 行**：\`${lineText}\`` : '',
        sample ? `- **建议手算样例**：输入 \`${sample.input}\` → 预期 \`${sample.output}\`` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }

  if (task === 'diagnose') {
    const issues: string[] = []
    if (code.includes('SYNTAX_ERROR')) issues.push('源码包含 `SYNTAX_ERROR` 占位符，请先删除后重编。')
    if (code.includes('.size()') && !code.includes('(int)')) {
      issues.push('存在 `.size()` 与有符号下标直接运算/比较，当容器为空时 `size() - 1` 会下溢为极大无符号数。')
    }
    if (lastStderr) issues.push(`最近一次错误摘要：\`${lastStderr.split('\n')[0]}\``)
    return {
      mode: 'offline-heuristic',
      title: '报错与边界检查（离线分析）',
      markdown: [
        `> 常见陷阱提示：${problem.aiSummary.pitfall}`,
        '',
        ...(issues.length > 0
          ? issues.map((x) => `- ${x}`)
          : ['- 未扫描出明显的静态词法隐患，建议重点核对空输入、单元素及极值下标边界。']),
      ].join('\n'),
    }
  }

  return {
    mode: 'offline-heuristic',
    title: '复杂度与精简建议（离线分析）',
    markdown: [
      `- **参考复杂度**：${problem.aiSummary.complexity}`,
      `- **重构建议**：${problem.aiSummary.refactorTip}`,
      `- **关联知识点**：${problem.aiSummary.knowledgeTags.join(' · ')}`,
    ].join('\n'),
  }
}

const AI_TIMEOUT_MS = 15_000

export async function runAiAssist(req: AiAssistRequest, aiConfig: AiConfig): Promise<AiAssistResponse> {
  if (aiConfig.provider === 'openai-compatible' && aiConfig.apiKey.trim()) {
    const base = aiConfig.baseUrl.replace(/\/+$/, '')
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiConfig.apiKey.trim()}`,
      },
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      body: JSON.stringify({
        model: aiConfig.model || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: '你是极简克制的 C/C++ 算法调试助教。直接输出简洁精准的 Markdown 分析，不寒暄、不虚构执行结果。',
          },
          { role: 'user', content: buildPrompt(req) },
        ],
      }),
    })
    if (!res.ok) {
      throw new Error(`AI 服务请求失败 (HTTP ${res.status})`)
    }
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const content = json.choices?.[0]?.message?.content?.trim()
    if (content) {
      return {
        mode: 'openai-compatible',
        title: `${aiConfig.model} 实时分析`,
        markdown: content,
      }
    }
  }

  return buildHeuristicResponse(req)
}
