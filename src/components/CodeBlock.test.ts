import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { tokenize } from './CodeBlock'

describe('tokenize', () => {
  it('切分结果拼回原行（不丢字符，不重复）', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (line) => {
        expect(tokenize(line).map((t) => t.text).join('')).toBe(line)
      }),
    )
  })

  it('同一输入两次切分结果一致（无正则状态残留）', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 80 }), (line) => {
        expect(tokenize(line)).toEqual(tokenize(line))
      }),
    )
  })

  it('注释吞掉整行剩余部分', () => {
    const toks = tokenize('int a = 1; // 说明')
    expect(toks.filter((t) => t.cls === 'c')).toHaveLength(1)
    expect(toks[toks.length - 1].text).toBe('// 说明')
  })
})
