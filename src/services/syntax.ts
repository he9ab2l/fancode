import type { SyntaxDiagnostic } from '../types/ide'

/**
 * 词法感知的 C/C++ 静态语法预检。
 * 忽略单行注释、块注释、字符串字面量与字符字面量中的括号，避免误报。
 */
export function checkCppSyntax(code: string): SyntaxDiagnostic[] {
  const out: SyntaxDiagnostic[] = []
  if (!code.trim()) {
    out.push({ line: 1, level: 'error', text: '源文件为空，缺少可执行代码。' })
    return out
  }

  const lines = code.split('\n')
  const braceStack: number[] = []
  const parenStack: number[] = []
  let inBlockComment = false

  for (let idx = 0; idx < lines.length; idx += 1) {
    const raw = lines[idx]
    const ln = idx + 1
    let codeSegment = ''
    let inString = false
    let inChar = false

    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i]
      const next = raw[i + 1]

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false
          i += 1
        }
        continue
      }

      if (inString) {
        if (ch === '\\') {
          i += 1
          continue
        }
        if (ch === '"') inString = false
        continue
      }

      if (inChar) {
        if (ch === '\\') {
          i += 1
          continue
        }
        if (ch === '\'') inChar = false
        continue
      }

      if (ch === '/' && next === '/') {
        break
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true
        i += 1
        continue
      }
      if (ch === '"') {
        inString = true
        continue
      }
      if (ch === '\'') {
        // C++14 digit separator inside numeric literals (e.g. 1'000'000'007, 0xFF'FF)
        const prev = i > 0 ? raw[i - 1] : ''
        if (/[0-9a-fA-F]/.test(prev) && next && /[0-9a-fA-F]/.test(next)) {
          continue
        }
        inChar = true
        continue
      }

      codeSegment += ch

      if (ch === '{') {
        braceStack.push(ln)
      } else if (ch === '}') {
        if (braceStack.length === 0) {
          out.push({ line: ln, level: 'error', text: '存在多余的右大括号 }，缺少对应的 {。' })
        } else {
          braceStack.pop()
        }
      } else if (ch === '(') {
        parenStack.push(ln)
      } else if (ch === ')') {
        if (parenStack.length === 0) {
          out.push({ line: ln, level: 'error', text: '存在多余的右小括号 )，缺少对应的 (。' })
        } else {
          parenStack.pop()
        }
      }
    }

    if (inString) {
      out.push({ line: ln, level: 'error', text: '字符串字面量未闭合。' })
    }
    if (inChar) {
      out.push({ line: ln, level: 'error', text: '字符字面量未闭合。' })
    }

    if (
      codeSegment.includes('.size()') &&
      !/\(\s*int\s*\)|static_cast\s*<\s*int\s*>|ssize\s*\(/.test(codeSegment) &&
      /[<>=-]/.test(codeSegment)
    ) {
      out.push({
        line: ln,
        level: 'warn',
        text: 'size() 返回无符号 size_t，与有符号下标比较或做减法前建议显式转为 int。',
      })
    }
  }

  if (inBlockComment) {
    out.push({ line: lines.length, level: 'error', text: '块注释 /* 未闭合。' })
  }
  if (braceStack.length > 0) {
    out.push({ line: braceStack[braceStack.length - 1], level: 'error', text: '大括号 {} 未配对闭合。' })
  }
  if (parenStack.length > 0) {
    out.push({ line: parenStack[parenStack.length - 1], level: 'error', text: '小括号 () 未配对闭合。' })
  }

  return out
}
