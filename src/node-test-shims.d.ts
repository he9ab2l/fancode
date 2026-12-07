// 测试里读取 index.css 源文件所需的最小 node 类型声明（项目未引入 @types/node）
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string
}

declare module 'node:path' {
  export function resolve(...parts: string[]): string
}

declare const process: { cwd(): string }
