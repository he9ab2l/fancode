import { describe, expect, it } from 'vitest'
import { checkCppSyntax } from './syntax'

describe('checkCppSyntax 词法感知静态预检', () => {
  it('空源码报错', () => {
    const res = checkCppSyntax('   \n  ')
    expect(res).toHaveLength(1)
    expect(res[0].level).toBe('error')
  })

  it('忽略字符串、字符字面量与注释中的括号，不产生误报', () => {
    const code = [
      '#include <bits/stdc++.h>',
      'using namespace std;',
      '// 注释里的未闭合括号 { (',
      '/* 块注释里的 {{{ ((( */',
      'int main() {',
      '  char ch = \'(\';',
      '  string s = "hello { ( \\" }";',
      '  cout << ch << s << "\\n";',
      '  return 0;',
      '}',
    ].join('\n')
    expect(checkCppSyntax(code)).toEqual([])
  })

  it('检测未闭合的大括号、小括号、字符串与块注释', () => {
    expect(checkCppSyntax('int main() { return 0;').some((d) => d.text.includes('大括号'))).toBe(true)
    expect(checkCppSyntax('int main( { return 0; }').some((d) => d.text.includes('小括号'))).toBe(true)
    expect(checkCppSyntax('int main() { string s = "abc; }').some((d) => d.text.includes('字符串'))).toBe(true)
    expect(checkCppSyntax('/* unclosed comment\nint main() {}').some((d) => d.text.includes('块注释'))).toBe(true)
  })

  it('仅在未显式强转时提示无符号 .size() 比较告警', () => {
    const warnCode = 'int main() { vector<int> a; for (int i = 0; i < a.size(); ++i) {} }'
    expect(checkCppSyntax(warnCode).some((d) => d.level === 'warn')).toBe(true)

    const safeCode = 'int main() { vector<int> a; for (int i = 0; i < (int)a.size(); ++i) {} }'
    expect(checkCppSyntax(safeCode)).toEqual([])
  })

  it('正确识别 C++14 数字分隔符而不误报字符字面量未闭合', () => {
    const code = [
      '#include <iostream>',
      'int main() {',
      "  const long long MOD = 1'000'000'007;",
      "  unsigned mask = 0xFF'FF;",
      '  std::cout << MOD + mask << "\\n";',
      '  return 0;',
      '}',
    ].join('\n')
    expect(checkCppSyntax(code)).toEqual([])
  })
})
