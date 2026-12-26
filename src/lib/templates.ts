import type { CodeTemplate } from '../types/domain'

export const codeTemplates: CodeTemplate[] = [
  {
    id: 'tpl-fastio',
    name: '快速输入输出',
    description: '关闭 C/C++ 流同步并解除 cin/cout 绑定',
    snippet: 'ios::sync_with_stdio(false);\ncin.tie(nullptr);',
  },
  {
    id: 'tpl-dsu',
    name: '并查集 · 路径压缩',
    description: '均摊近似 O(1) 的集合代表查询',
    snippet: 'int find(int x) {\n  return fa[x] == x ? x : fa[x] = find(fa[x]);\n}',
  },
  {
    id: 'tpl-bsearch',
    name: '整数二分查找',
    description: '闭区间 [l, r] 防溢出的中点计算',
    snippet:
      'int l = 0, r = (int)a.size() - 1;\nwhile (l <= r) {\n  int mid = l + (r - l) / 2;\n  if (a[mid] == target) return mid;\n  if (a[mid] < target) l = mid + 1;\n  else r = mid - 1;\n}',
  },
  {
    id: 'tpl-bfs',
    name: 'BFS 队列遍历',
    description: '入队即标记访问，避免重复扩展',
    snippet:
      'queue<int> q;\nq.push(start);\nwhile (!q.empty()) {\n  int u = q.front(); q.pop();\n  for (int v : g[u]) if (!vis[v]) { vis[v] = 1; q.push(v); }\n}',
  },
]
