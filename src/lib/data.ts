export type Difficulty = '简单' | '中等' | '困难'
export type ProblemStatus = '待做' | '进行中' | '已完成' | '需复习'

export interface WorkspaceFile {
  id: string
  name: string
  folder: string
  lang: 'cpp' | 'h' | 'md' | 'txt'
  content: string
}

export interface CodeVersion {
  id: string
  fileId: string
  fileName: string
  savedAt: string
  note: string
  content: string
}

export interface TestCase {
  id: string
  label: string
  input: string
  expect: string
  actual: string
  ms: number
  mem: string
  status: 'pass' | 'fail' | 'idle'
}

export interface RunHistoryItem {
  id: string
  at: string
  status: 'pass' | 'fail' | 'compile_error'
  passed: number
  total: number
  ms: number
  mem: string
  stdout: string
  stderr: string
}

export interface SolutionEntry {
  id: string
  title: string
  time: string
  space: string
  code: string
  updatedAt: string
  versions: { savedAt: string; note: string; code: string }[]
}

export interface DebugVar {
  name: string
  type: string
  value: string
  scope: 'local' | 'param' | 'global' | 'return'
  changed?: boolean
  children?: { key: string; val: string }[]
}

export interface VizSnapshot {
  kind: 'array' | 'matrix' | 'string' | 'list' | 'stack_queue' | 'tree' | 'graph' | 'stl' | 'struct'
  title: string
  arrayItems?: { index: number; val: string; pointers?: string[]; active?: boolean }[]
  matrixRows?: string[][]
  listNodes?: { id: string; val: string; next: string | null; pointers?: string[]; flipped?: boolean }[]
  stackItems?: string[]
  treeNodes?: { id: string; val: string; left?: string; right?: string; active?: boolean }[]
  graphEdges?: { from: string; to: string }[]
  stlPairs?: { key: string; val: string; active?: boolean }[]
  structFields?: { name: string; type: string; val: string }[]
}

export interface DebugBreakpoint {
  line: number
  enabled: boolean
  condition: string
  hits: number
}

export interface DebugFrame {
  id: number
  line: number
  label: string
  detail: string
  stack: { fn: string; at: string; params: string; ret?: string; active?: boolean }[]
  callGraph: { fn: string; note: string; active?: boolean }[]
  vars: DebugVar[]
  heap: { addr: string; label: string; cells: string[]; hot?: number } | null
  stackMap: { name: string; val: string; bytes: number }[]
  ptr: { name: string; addr: string; target: string; deref: string } | null
  events: { label: string; kind: 'call' | 'assign' | 'branch' | 'return' }[]
  viz: VizSnapshot
  elapsed: string
}

export interface CanvasNode {
  id: string
  x: number
  y: number
  w: number
  h: number
  kind: 'box' | 'circle' | 'text' | 'note' | 'cell' | 'image'
  title: string
  body: string
  tone?: 'plain' | 'accent' | 'ok' | 'warn'
  groupId?: string
  hidden?: boolean
  imageUrl?: string
}

export interface CanvasEdge {
  id: string
  from: string
  to: string
  kind?: 'arrow' | 'line' | 'dashed'
  label?: string
}

export interface CanvasStroke {
  id: string
  points: { x: number; y: number }[]
  color?: string
}

export interface CanvasBoard {
  id: string
  name: string
  updatedAt: string
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  strokes: CanvasStroke[]
  historySnapshots: { savedAt: string; nodes: CanvasNode[]; edges: CanvasEdge[]; strokes: CanvasStroke[] }[]
}

export interface ProblemEntry {
  id: string
  slug: string
  title: string
  source: string
  difficulty: Difficulty
  tags: string[]
  dataStructures: string[]
  collections: string[]
  starred: boolean
  status: ProblemStatus
  attempts: number
  updatedAt: string
  completedAt?: string
  reviewCount: number
  nextReview?: string
  reviewReason?: string
  standard: string
  compiler: string
  flags: string
  timeLimitMs: number
  memLimitMb: number
  readStdin: boolean
  killOnTimeout: boolean
  statement: string
  ioSpec: string
  constraintNote: string
  ideaNote: string
  timeComplexity: string
  spaceComplexity: string
  samples: { input: string; output: string; note?: string }[]
  ranges: string[]
  files: WorkspaceFile[]
  folders: string[]
  versions: CodeVersion[]
  solutions: SolutionEntry[]
  cases: TestCase[]
  runHistory: RunHistoryItem[]
  stdin: string
  breakpoints: DebugBreakpoint[]
  debugFrames: DebugFrame[]
  boards: CanvasBoard[]
  activeBoardId: string
  aiSummary: {
    approach: string
    complexity: string
    pitfall: string
    refactorTip: string
    knowledgeTags: string[]
  }
}

export interface NoteEntry {
  id: string
  title: string
  category: '算法笔记' | '数据结构' | '数学笔记' | '代码笔记' | '代码片段' | '算法模板' | '错题'
  body: string
  tags: string[]
  starred: boolean
  problemId?: string
  boardName?: string
  codeFile?: string
  updatedAt: string
}

export interface StlDocEntry {
  id: string
  name: string
  header: string
  summary: string
  params: string
  returns: string
  example: string
  snippet: string
}

export interface StudyTask {
  id: string
  title: string
  kind: '计划' | '待办' | '复习'
  due: string
  done: boolean
  problemId?: string
}

export interface ActionHistoryItem {
  id: string
  at: string
  label: string
  route: string
}

export const codeTemplates = [
  {
    id: 'tpl-fastio',
    name: '快速输入输出',
    snippet: 'ios::sync_with_stdio(false);\ncin.tie(nullptr);',
  },
  {
    id: 'tpl-dsu',
    name: '并查集模板',
    snippet: 'int find(int x) {\n  return fa[x] == x ? x : fa[x] = find(fa[x]);\n}',
  },
  {
    id: 'tpl-bsearch',
    name: '二分查找模板',
    snippet: 'int l = 0, r = (int)a.size() - 1;\nwhile (l <= r) {\n  int mid = l + (r - l) / 2;\n  if (a[mid] == target) return mid;\n  if (a[mid] < target) l = mid + 1;\n  else r = mid - 1;\n}',
  },
  {
    id: 'tpl-bfs',
    name: 'BFS 队列模板',
    snippet: 'queue<int> q;\nq.push(start);\nwhile (!q.empty()) {\n  int u = q.front(); q.pop();\n  for (int v : g[u]) if (!vis[v]) { vis[v] = 1; q.push(v); }\n}',
  },
]

export const stlLibrary: StlDocEntry[] = [
  {
    id: 'stl-vector',
    name: 'std::vector',
    header: '<vector>',
    summary: '动态连续数组，支持 O(1) 随机访问与均摊 O(1) 尾插。',
    params: 'vector<T> v(n, init)',
    returns: 'push_back 返回 void；size() 返回 size_t',
    example: 'vector<int> nums = {2, 7, 11};\nnums.push_back(15);',
    snippet: 'vector<int> nums;',
  },
  {
    id: 'stl-umap',
    name: 'std::unordered_map',
    header: '<unordered_map>',
    summary: '基于哈希表的键值映射，平均 O(1) 查找与插入。',
    params: 'unordered_map<K, V> mp',
    returns: 'count(k) 返回 0/1；find(k) 返回迭代器',
    example: 'unordered_map<int, int> seen;\nif (seen.count(need)) return seen[need];',
    snippet: 'unordered_map<int, int> seen;',
  },
  {
    id: 'stl-pq',
    name: 'std::priority_queue',
    header: '<queue>',
    summary: '二叉堆实现，默认大根堆，配合 greater<T> 构建小根堆。',
    params: 'priority_queue<T, vector<T>, greater<T>> pq',
    returns: 'top() 返回堆顶常量引用；pop() 返回 void',
    example: 'priority_queue<int, vector<int>, greater<int>> pq;\npq.push(3);',
    snippet: 'priority_queue<int, vector<int>, greater<int>> pq;',
  },
  {
    id: 'stl-lb',
    name: 'std::lower_bound',
    header: '<algorithm>',
    summary: '在有序区间 [first, last) 内二分查找首个 >= val 的位置。',
    params: 'lower_bound(v.begin(), v.end(), val)',
    returns: '目标元素的迭代器，可减去 begin() 得下标',
    example: 'int idx = lower_bound(a.begin(), a.end(), x) - a.begin();',
    snippet: 'auto it = lower_bound(nums.begin(), nums.end(), target);',
  },
]

export const initialProblems: ProblemEntry[] = [
  {
    id: '001',
    slug: 'two-sum',
    title: '两数之和',
    source: 'LeetCode #1',
    difficulty: '简单',
    tags: ['数组', '哈希表'],
    dataStructures: ['数组', '哈希表'],
    collections: ['高频基础', '收藏夹'],
    starred: true,
    status: '已完成',
    attempts: 3,
    updatedAt: '8 分钟前',
    completedAt: '今天 19:20',
    reviewCount: 2,
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall -Wextra',
    timeLimitMs: 1000,
    memLimitMb: 256,
    readStdin: true,
    killOnTimeout: true,
    statement: '给定一个整数数组 nums 和一个整数目标值 target，在数组中找出和为 target 的两个整数，返回它们的下标。',
    ioSpec: '输入第一行数组长度 n，第二行 n 个整数，第三行目标值 target；输出两个下标。',
    constraintNote: '每种输入只对应一个答案，同一个元素不能重复使用。',
    ideaNote: '用 unordered_map 记录已扫描数值到下标的映射；每次先查补数 need = target - nums[i]，再写入当前值。',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    samples: [
      { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]', note: 'nums[0] + nums[1] == 9' },
      { input: 'nums = [3, 2, 4], target = 6', output: '[1, 2]' },
    ],
    ranges: ['2 <= nums.length <= 10^4', '-10^9 <= nums[i] <= 10^9', '时间限制 1000 ms · 空间限制 256 MB'],
    stdin: '4\n2 7 11 15\n9',
    folders: ['src', 'tests', 'docs'],
    files: [
      {
        id: 'main',
        name: 'main.cpp',
        folder: 'src',
        lang: 'cpp',
        content: [
          '#include <bits/stdc++.h>',
          'using namespace std;',
          '',
          'vector<int> twoSum(vector<int>& nums, int target) {',
          '  unordered_map<int, int> seen;',
          '  for (int i = 0; i < (int)nums.size(); ++i) {',
          '    int need = target - nums[i];',
          '    if (seen.count(need)) {',
          '      return { seen[need], i };',
          '    }',
          '    seen[nums[i]] = i;',
          '  }',
          '  return {};',
          '}',
          '',
          'int main() {',
          '  ios::sync_with_stdio(false);',
          '  cin.tie(nullptr);',
          '  vector<int> nums = { 2, 7, 11, 15 };',
          '  auto ans = twoSum(nums, 9);',
          '  cout << ans[0] << " " << ans[1] << "\\n";',
          '  return 0;',
          '}',
        ].join('\n'),
      },
      {
        id: 'solution-h',
        name: 'solution.h',
        folder: 'src',
        lang: 'h',
        content: [
          '#pragma once',
          '#include <vector>',
          '',
          'std::vector<int> twoSum(std::vector<int>& nums, int target);',
        ].join('\n'),
      },
      {
        id: 'tests-txt',
        name: 'cases.txt',
        folder: 'tests',
        lang: 'txt',
        content: [
          'case_01 | 2 7 11 15 / 9 -> 0 1',
          'case_02 | 3 2 4 / 6 -> 1 2',
          'case_03 | 3 3 / 6 -> 0 1',
        ].join('\n'),
      },
      {
        id: 'notes-md',
        name: 'notes.md',
        folder: 'docs',
        lang: 'md',
        content: [
          '# 两数之和 · 思路',
          '',
          '- 先查补数 `target - nums[i]`，再入表',
          '- 防止 `[3, 3], target = 6` 同下标复用',
        ].join('\n'),
      },
    ],
    versions: [
      {
        id: 'v2',
        fileId: 'main',
        fileName: 'main.cpp',
        savedAt: '今天 20:41',
        note: '改为一次遍历哈希表',
        content: '// 当前已保存版本 (哈希表 O(n))',
      },
      {
        id: 'v1',
        fileId: 'main',
        fileName: 'main.cpp',
        savedAt: '今天 20:18',
        note: '初始双重循环草稿',
        content: [
          '#include <bits/stdc++.h>',
          'using namespace std;',
          '',
          'vector<int> twoSum(vector<int>& nums, int target) {',
          '  for (int i = 0; i < (int)nums.size(); ++i)',
          '    for (int j = i + 1; j < (int)nums.size(); ++j)',
          '      if (nums[i] + nums[j] == target) return { i, j };',
          '  return {};',
          '}',
          '',
          'int main() {',
          '  vector<int> nums = { 2, 7, 11, 15 };',
          '  auto ans = twoSum(nums, 9);',
          '  cout << ans[0] << " " << ans[1] << "\\n";',
          '  return 0;',
          '}',
        ].join('\n'),
      },
    ],
    solutions: [
      {
        id: 'sol-1',
        title: '哈希表',
        time: 'O(n)',
        space: 'O(n)',
        updatedAt: '今天 20:41',
        code: [
          'vector<int> twoSum(vector<int>& nums, int target) {',
          '  unordered_map<int, int> seen;',
          '  for (int i = 0; i < (int)nums.size(); ++i) {',
          '    int need = target - nums[i];',
          '    if (seen.count(need)) return { seen[need], i };',
          '    seen[nums[i]] = i;',
          '  }',
          '  return {};',
          '}',
        ].join('\n'),
        versions: [
          { savedAt: '今天 20:41', note: '补齐边界注释', code: '// hash table O(n)' },
        ],
      },
      {
        id: 'sol-2',
        title: '双层枚举',
        time: 'O(n^2)',
        space: 'O(1)',
        updatedAt: '今天 20:18',
        code: [
          'vector<int> twoSum(vector<int>& nums, int target) {',
          '  for (int i = 0; i < (int)nums.size(); ++i)',
          '    for (int j = i + 1; j < (int)nums.size(); ++j)',
          '      if (nums[i] + nums[j] == target) return { i, j };',
          '  return {};',
          '}',
        ].join('\n'),
        versions: [],
      },
    ],
    cases: [
      { id: 'case_01', label: '常规样例', input: '[2,7,11,15], 9', expect: '0 1', actual: '0 1', ms: 0.8, mem: '1.4 MB', status: 'pass' },
      { id: 'case_02', label: '非首项命中', input: '[3,2,4], 6', expect: '1 2', actual: '1 2', ms: 0.7, mem: '1.4 MB', status: 'pass' },
      { id: 'case_03', label: '重复元素', input: '[3,3], 6', expect: '0 1', actual: '0 1', ms: 0.6, mem: '1.4 MB', status: 'pass' },
    ],
    runHistory: [
      { id: 'r2', at: '20:41:12', status: 'pass', passed: 3, total: 3, ms: 0.7, mem: '1.4 MB', stdout: '0 1', stderr: '' },
      { id: 'r1', at: '20:19:05', status: 'pass', passed: 3, total: 3, ms: 1.9, mem: '1.3 MB', stdout: '0 1', stderr: '' },
    ],
    breakpoints: [
      { line: 8, enabled: true, condition: '无条件', hits: 2 },
      { line: 11, enabled: true, condition: 'i == 0', hits: 1 },
    ],
    debugFrames: [
      {
        id: 0,
        line: 20,
        label: 'main 准备调用 twoSum',
        detail: 'nums 在栈上初始化完毕，按引用传入 twoSum(nums, 9)。',
        stack: [{ fn: 'main()', at: ':20', params: 'void', active: true }],
        callGraph: [
          { fn: 'main()', note: '第 20 行调用', active: true },
          { fn: 'twoSum()', note: '待进入' },
        ],
        vars: [
          {
            name: 'nums',
            type: 'vector<int>',
            value: '{2, 7, 11, 15}',
            scope: 'local',
            children: [
              { key: '[0]', val: '2' },
              { key: '[1]', val: '7' },
              { key: '[2]', val: '11' },
              { key: '[3]', val: '15' },
            ],
          },
          { name: 'target', type: 'int', value: '9', scope: 'local' },
        ],
        heap: null,
        stackMap: [
          { name: 'nums', val: '{2,7,11,15}', bytes: 24 },
          { name: 'target', val: '9', bytes: 4 },
        ],
        ptr: { name: '&nums[0]', addr: '0x7ffd…a20', target: 'nums 首元素', deref: '2' },
        events: [{ label: '进入 main()', kind: 'call' }],
        viz: {
          kind: 'array',
          title: 'nums 数组',
          arrayItems: [
            { index: 0, val: '2' },
            { index: 1, val: '7' },
            { index: 2, val: '11' },
            { index: 3, val: '15' },
          ],
        },
        elapsed: '0.0 ms',
      },
      {
        id: 1,
        line: 5,
        label: '创建空哈希表 seen',
        detail: '分配 unordered_map 桶数组，初始 size = 0。',
        stack: [
          { fn: 'twoSum()', at: ':5', params: 'nums={2,7,11,15}, target=9', active: true },
          { fn: 'main()', at: ':20', params: 'void' },
        ],
        callGraph: [
          { fn: 'main()', note: '调用点 :20' },
          { fn: 'twoSum()', note: '当前帧', active: true },
        ],
        vars: [
          { name: 'nums', type: 'vector<int>&', value: '{2, 7, 11, 15}', scope: 'param' },
          { name: 'target', type: 'int', value: '9', scope: 'param' },
          { name: 'seen', type: 'unordered_map', value: '{}', scope: 'local', changed: true, children: [] },
        ],
        heap: { addr: '0x6020…000', label: 'seen 桶槽', cells: ['空', '空', '空', '空'] },
        stackMap: [
          { name: 'nums&', val: '0x7ffd…a20', bytes: 8 },
          { name: 'target', val: '9', bytes: 4 },
          { name: 'seen', val: 'size=0', bytes: 56 },
        ],
        ptr: { name: '&seen', addr: '0x7ffd…9b8', target: '哈希表头', deref: 'size 0' },
        events: [
          { label: '进入 twoSum()', kind: 'call' },
          { label: '构造 seen', kind: 'assign' },
        ],
        viz: {
          kind: 'stl',
          title: 'unordered_map seen',
          stlPairs: [
            { key: 'bucket[0]', val: '空' },
            { key: 'bucket[1]', val: '空' },
            { key: 'bucket[2]', val: '空' },
          ],
        },
        elapsed: '0.1 ms',
      },
      {
        id: 2,
        line: 7,
        label: 'i = 0，计算补数 need = 7',
        detail: 'nums[0] = 2，need = 9 - 2 = 7，此时 seen 中无键 7。',
        stack: [
          { fn: 'twoSum()', at: ':7', params: 'nums={2,7,11,15}, target=9', active: true },
          { fn: 'main()', at: ':20', params: 'void' },
        ],
        callGraph: [
          { fn: 'main()', note: '调用点 :20' },
          { fn: 'twoSum()', note: '循环 i = 0', active: true },
          { fn: 'seen.count(7)', note: '返回 0' },
        ],
        vars: [
          { name: 'i', type: 'int', value: '0', scope: 'local', changed: true },
          { name: 'nums[i]', type: 'int', value: '2', scope: 'local' },
          { name: 'need', type: 'int', value: '7', scope: 'local', changed: true },
          { name: 'seen', type: 'unordered_map', value: '{}', scope: 'local', children: [] },
        ],
        heap: { addr: '0x6020…000', label: 'seen 桶槽', cells: ['空', '空', '空', '空'] },
        stackMap: [
          { name: 'i', val: '0', bytes: 4 },
          { name: 'need', val: '7', bytes: 4 },
          { name: 'seen', val: '{}', bytes: 56 },
        ],
        ptr: { name: '&need', addr: '0x7ffd…9a4', target: '栈局部变量', deref: '7' },
        events: [
          { label: 'i = 0', kind: 'assign' },
          { label: 'need = 7', kind: 'assign' },
          { label: 'seen.count(7) -> 0', kind: 'branch' },
        ],
        viz: {
          kind: 'array',
          title: '扫描进度 (i = 0, need = 7)',
          arrayItems: [
            { index: 0, val: '2', pointers: ['i'], active: true },
            { index: 1, val: '7' },
            { index: 2, val: '11' },
            { index: 3, val: '15' },
          ],
        },
        elapsed: '0.2 ms',
      },
      {
        id: 3,
        line: 11,
        label: '写入 seen[2] = 0',
        detail: '将当前元素 2 与其下标 0 分配在堆结点并写入哈希表。',
        stack: [
          { fn: 'twoSum()', at: ':11', params: 'nums={2,7,11,15}, target=9', active: true },
          { fn: 'main()', at: ':20', params: 'void' },
        ],
        callGraph: [
          { fn: 'main()', note: '调用点 :20' },
          { fn: 'twoSum()', note: '写入映射 2 -> 0', active: true },
        ],
        vars: [
          { name: 'i', type: 'int', value: '0', scope: 'local' },
          { name: 'need', type: 'int', value: '7', scope: 'local' },
          {
            name: 'seen',
            type: 'unordered_map',
            value: '{2: 0}',
            scope: 'local',
            changed: true,
            children: [{ key: 'key=2', val: 'idx=0' }],
          },
        ],
        heap: { addr: '0x6020…1e0', label: 'seen 桶槽', cells: ['2 -> 0', '空', '空', '空'], hot: 0 },
        stackMap: [
          { name: 'i', val: '0', bytes: 4 },
          { name: 'need', val: '7', bytes: 4 },
          { name: 'seen', val: '{2:0}', bytes: 56 },
        ],
        ptr: { name: '&seen[2]', addr: '0x6020…1e0', target: '堆结点', deref: '0' },
        events: [
          { label: 'seen[2] = 0', kind: 'assign' },
          { label: '准备 i = 1', kind: 'assign' },
        ],
        viz: {
          kind: 'stl',
          title: 'unordered_map seen',
          stlPairs: [
            { key: '2', val: 'idx 0', active: true },
            { key: 'bucket[1]', val: '空' },
            { key: 'bucket[2]', val: '空' },
          ],
        },
        elapsed: '0.4 ms',
      },
      {
        id: 4,
        line: 8,
        label: 'i = 1，命中补数 2',
        detail: 'nums[1] = 7，need = 2；seen.count(2) 为真，命中下标 0。',
        stack: [
          { fn: 'twoSum()', at: ':8', params: 'nums={2,7,11,15}, target=9', active: true },
          { fn: 'main()', at: ':20', params: 'void' },
        ],
        callGraph: [
          { fn: 'main()', note: '调用点 :20' },
          { fn: 'twoSum()', note: '命中返回条件', active: true },
          { fn: 'seen.count(2)', note: '返回 1' },
        ],
        vars: [
          { name: 'i', type: 'int', value: '1', scope: 'local', changed: true },
          { name: 'nums[i]', type: 'int', value: '7', scope: 'local', changed: true },
          { name: 'need', type: 'int', value: '2', scope: 'local', changed: true },
          {
            name: 'seen',
            type: 'unordered_map',
            value: '{2: 0}',
            scope: 'local',
            children: [{ key: 'key=2', val: 'idx=0' }],
          },
        ],
        heap: { addr: '0x6020…1e0', label: 'seen 桶槽', cells: ['2 -> 0', '空', '空', '空'], hot: 0 },
        stackMap: [
          { name: 'i', val: '1', bytes: 4 },
          { name: 'need', val: '2', bytes: 4 },
          { name: 'seen', val: '{2:0}', bytes: 56 },
        ],
        ptr: { name: '&seen[2]', addr: '0x6020…1e0', target: '命中结点', deref: '0' },
        events: [
          { label: 'i = 1, need = 2', kind: 'assign' },
          { label: 'seen.count(2) -> 1', kind: 'branch' },
        ],
        viz: {
          kind: 'array',
          title: '命中下标 {0, 1}',
          arrayItems: [
            { index: 0, val: '2', pointers: ['seen[2]'], active: true },
            { index: 1, val: '7', pointers: ['i'], active: true },
            { index: 2, val: '11' },
            { index: 3, val: '15' },
          ],
        },
        elapsed: '0.6 ms',
      },
      {
        id: 5,
        line: 9,
        label: '返回结果 {0, 1}',
        detail: '构造返回值 {0, 1} 并释放 twoSum 局部变量与哈希表堆内存。',
        stack: [
          { fn: 'twoSum()', at: ':9', params: 'nums, target=9', ret: '{0, 1}', active: true },
          { fn: 'main()', at: ':20', params: 'void' },
        ],
        callGraph: [
          { fn: 'main()', note: '接收返回值 {0, 1}' },
          { fn: 'twoSum()', note: '即将出栈', active: true },
        ],
        vars: [
          {
            name: '返回值',
            type: 'vector<int>',
            value: '{0, 1}',
            scope: 'return',
            changed: true,
            children: [
              { key: '[0]', val: '0' },
              { key: '[1]', val: '1' },
            ],
          },
          { name: 'i', type: 'int', value: '1', scope: 'local' },
        ],
        heap: null,
        stackMap: [{ name: 'ret', val: '{0, 1}', bytes: 24 }],
        ptr: null,
        events: [
          { label: '返回 {0, 1}', kind: 'return' },
          { label: '释放 seen', kind: 'return' },
        ],
        viz: {
          kind: 'array',
          title: '返回下标对',
          arrayItems: [
            { index: 0, val: '0', active: true },
            { index: 1, val: '1', active: true },
          ],
        },
        elapsed: '0.8 ms',
      },
    ],
    activeBoardId: 'b1',
    boards: [
      {
        id: 'b1',
        name: '哈希查补推演',
        updatedAt: '8 分钟前',
        nodes: [
          { id: 'n1', x: 20, y: 36, w: 146, h: 64, kind: 'cell', title: 'nums 扫描', body: '2 · 7 · 11 · 15', tone: 'plain' },
          { id: 'n2', x: 244, y: 36, w: 148, h: 64, kind: 'box', title: 'seen 哈希表', body: '{ 2 -> 0 }', tone: 'accent' },
          { id: 'n3', x: 472, y: 36, w: 128, h: 64, kind: 'box', title: '命中返回', body: '{ 0, 1 }', tone: 'ok' },
          { id: 'n4', x: 244, y: 146, w: 236, h: 72, kind: 'note', title: '防重复下标', body: '先查 target - nums[i]，未命中再把 nums[i] 放入哈希表。', tone: 'warn' },
        ],
        edges: [
          { id: 'e1', from: 'n1', to: 'n2', kind: 'arrow', label: 'need = 7' },
          { id: 'e2', from: 'n2', to: 'n3', kind: 'arrow', label: '命中 2' },
        ],
        strokes: [],
        historySnapshots: [],
      },
      {
        id: 'b2',
        name: '双指针排序思路',
        updatedAt: '昨天',
        nodes: [
          { id: 'n2-1', x: 36, y: 48, w: 184, h: 64, kind: 'box', title: '保留原始下标排序', body: 'vector<pair<int,int>>', tone: 'plain' },
          { id: 'n2-2', x: 280, y: 48, w: 164, h: 64, kind: 'box', title: '首尾双指针夹逼', body: 'O(n log n)', tone: 'accent' },
        ],
        edges: [{ id: 'e2-1', from: 'n2-1', to: 'n2-2', kind: 'arrow', label: '有序' }],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '以空间换时间：用哈希表保存历史值及其索引，单遍扫描把查找补数降到 O(1)。',
      complexity: '时间复杂度 O(n)，空间复杂度 O(n)；若要求 O(1) 额外空间且允许改序可改用排序+双指针 O(n log n)。',
      pitfall: '必须先判断 seen.count(need) 再执行 seen[nums[i]] = i，否则当 target = 2 * nums[i] 时会误返回同一个下标两次。',
      refactorTip: '可用 seen.find(need) 一次哈希查找代替 count + operator[] 两次寻址。',
      knowledgeTags: ['哈希表映射', '补数查找', '空间换时间'],
    },
  },
  {
    id: '003',
    slug: 'longest-substring',
    title: '无重复字符的最长子串',
    source: 'LeetCode #3',
    difficulty: '中等',
    tags: ['滑动窗口', '字符串', '哈希表'],
    dataStructures: ['字符串', '哈希表'],
    collections: ['高频基础'],
    starred: false,
    status: '进行中',
    attempts: 2,
    updatedAt: '昨天',
    reviewCount: 1,
    nextReview: '明天',
    reviewReason: '左指针回退越界问题',
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    timeLimitMs: 1000,
    memLimitMb: 256,
    readStdin: true,
    killOnTimeout: true,
    statement: '给定一个字符串 s，找出其中不含有重复字符的最长子串的长度。',
    ioSpec: '输入字符串 s；输出最长无重复子串长度。',
    constraintNote: '子串必须连续，注意区分“子串”与“子序列”。',
    ideaNote: '用数组 last[128] 记录字符上次出现的下标，冲突时 left = max(left, last[ch] + 1)。',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(128)',
    samples: [
      { input: 's = "abcabcbb"', output: '3', note: '无重复字符的最长子串是 "abc"' },
      { input: 's = "bbbbb"', output: '1' },
    ],
    ranges: ['0 <= s.length <= 5 * 10^4', 's 由英文字母、数字、符号和空格组成'],
    stdin: 'abcabcbb',
    folders: ['src', 'tests'],
    files: [
      {
        id: 'main',
        name: 'window.cpp',
        folder: 'src',
        lang: 'cpp',
        content: [
          '#include <bits/stdc++.h>',
          'using namespace std;',
          '',
          'int lengthOfLongestSubstring(string s) {',
          '  vector<int> last(128, -1);',
          '  int left = 0, best = 0;',
          '  for (int right = 0; right < (int)s.size(); ++right) {',
          '    unsigned char ch = s[right];',
          '    if (last[ch] >= left) {',
          '      left = last[ch] + 1;',
          '    }',
          '    last[ch] = right;',
          '    best = max(best, right - left + 1);',
          '  }',
          '  return best;',
          '}',
          '',
          'int main() {',
          '  cout << lengthOfLongestSubstring("abcabcbb") << "\\n";',
          '  return 0;',
          '}',
        ].join('\n'),
      },
    ],
    versions: [],
    solutions: [
      {
        id: 'sol-3-1',
        title: '记录下标',
        time: 'O(n)',
        space: 'O(128)',
        updatedAt: '昨天',
        code: [
          'int lengthOfLongestSubstring(string s) {',
          '  vector<int> last(128, -1);',
          '  int left = 0, best = 0;',
          '  for (int right = 0; right < (int)s.size(); ++right) {',
          '    if (last[s[right]] >= left) left = last[s[right]] + 1;',
          '    last[s[right]] = right;',
          '    best = max(best, right - left + 1);',
          '  }',
          '  return best;',
          '}',
        ].join('\n'),
        versions: [],
      },
    ],
    cases: [
      { id: 'case_01', label: '交替重复', input: '"abcabcbb"', expect: '3', actual: '3', ms: 0.9, mem: '1.5 MB', status: 'pass' },
      { id: 'case_02', label: '全同字符', input: '"bbbbb"', expect: '1', actual: '1', ms: 0.5, mem: '1.4 MB', status: 'pass' },
      { id: 'case_03', label: '回跳陷阱', input: '"abba"', expect: '2', actual: '—', ms: 0, mem: '—', status: 'idle' },
    ],
    runHistory: [{ id: 'r3-1', at: '昨天 15:50', status: 'pass', passed: 2, total: 3, ms: 0.9, mem: '1.5 MB', stdout: '3', stderr: '' }],
    breakpoints: [
      { line: 9, enabled: true, condition: 'last[ch] >= left', hits: 3 },
    ],
    debugFrames: [
      {
        id: 0,
        line: 6,
        label: '初始化双指针',
        detail: 'left = 0, best = 0，last 表全部置为 -1。',
        stack: [{ fn: 'lengthOfLongestSubstring()', at: ':6', params: 's="abcabcbb"', active: true }],
        callGraph: [{ fn: 'lengthOfLongestSubstring()', note: '初始化', active: true }],
        vars: [
          { name: 's', type: 'string', value: '"abcabcbb"', scope: 'param' },
          { name: 'left', type: 'int', value: '0', scope: 'local', changed: true },
          { name: 'best', type: 'int', value: '0', scope: 'local', changed: true },
        ],
        heap: null,
        stackMap: [{ name: 'left', val: '0', bytes: 4 }, { name: 'best', val: '0', bytes: 4 }],
        ptr: { name: 's[left]', addr: '0x7ffe…400', target: '窗口左端', deref: "'a'" },
        events: [{ label: 'left = 0, best = 0', kind: 'assign' }],
        viz: {
          kind: 'string',
          title: '窗口字符 [0..0]',
          arrayItems: ['a', 'b', 'c', 'a', 'b', 'c'].map((ch, idx) => ({
            index: idx,
            val: ch,
            pointers: idx === 0 ? ['L', 'R'] : undefined,
            active: idx === 0,
          })),
        },
        elapsed: '0.0 ms',
      },
      {
        id: 1,
        line: 13,
        label: 'right = 2，扩展到 "abc"',
        detail: '无重复字符，窗口宽度达到 3。',
        stack: [{ fn: 'lengthOfLongestSubstring()', at: ':13', params: 's="abcabcbb"', active: true }],
        callGraph: [{ fn: 'lengthOfLongestSubstring()', note: 'best = 3', active: true }],
        vars: [
          { name: 'left', type: 'int', value: '0', scope: 'local' },
          { name: 'right', type: 'int', value: '2', scope: 'local', changed: true },
          { name: 'best', type: 'int', value: '3', scope: 'local', changed: true },
        ],
        heap: { addr: '0x6040…100', label: '窗口缓冲', cells: ['a', 'b', 'c'], hot: 2 },
        stackMap: [{ name: 'left', val: '0', bytes: 4 }, { name: 'right', val: '2', bytes: 4 }, { name: 'best', val: '3', bytes: 4 }],
        ptr: { name: 's[right]', addr: '0x7ffe…402', target: '窗口右端', deref: "'c'" },
        events: [{ label: 'best = 3', kind: 'assign' }],
        viz: {
          kind: 'string',
          title: '窗口字符 [0..2]',
          arrayItems: ['a', 'b', 'c', 'a', 'b', 'c'].map((ch, idx) => ({
            index: idx,
            val: ch,
            pointers: idx === 0 ? ['L'] : idx === 2 ? ['R'] : undefined,
            active: idx <= 2,
          })),
        },
        elapsed: '0.3 ms',
      },
      {
        id: 2,
        line: 10,
        label: "遇到重复 'a'，推进左边界",
        detail: "last['a'] = 0 >= left(0)，收缩 left 到 1。",
        stack: [{ fn: 'lengthOfLongestSubstring()', at: ':10', params: 's="abcabcbb"', active: true }],
        callGraph: [{ fn: 'lengthOfLongestSubstring()', note: '收缩左边界', active: true }],
        vars: [
          { name: 'left', type: 'int', value: '1', scope: 'local', changed: true },
          { name: 'right', type: 'int', value: '3', scope: 'local', changed: true },
          { name: 'best', type: 'int', value: '3', scope: 'local' },
        ],
        heap: { addr: '0x6040…100', label: '窗口缓冲', cells: ['b', 'c', 'a'], hot: 0 },
        stackMap: [{ name: 'left', val: '1', bytes: 4 }, { name: 'right', val: '3', bytes: 4 }, { name: 'best', val: '3', bytes: 4 }],
        ptr: { name: 's[left]', addr: '0x7ffe…401', target: '新左边界', deref: "'b'" },
        events: [{ label: 'left = 1', kind: 'assign' }],
        viz: {
          kind: 'string',
          title: '窗口字符 [1..3]',
          arrayItems: ['a', 'b', 'c', 'a', 'b', 'c'].map((ch, idx) => ({
            index: idx,
            val: ch,
            pointers: idx === 1 ? ['L'] : idx === 3 ? ['R'] : undefined,
            active: idx >= 1 && idx <= 3,
          })),
        },
        elapsed: '0.5 ms',
      },
    ],
    activeBoardId: 'b3-1',
    boards: [
      {
        id: 'b3-1',
        name: '窗口收缩推演',
        updatedAt: '昨天',
        nodes: [
          { id: 'w1', x: 24, y: 40, w: 224, h: 66, kind: 'cell', title: '窗口 [left..right]', body: 'a · b · c · a · b', tone: 'accent' },
          { id: 'w2', x: 316, y: 40, w: 170, h: 66, kind: 'box', title: '更新左指针', body: 'left = max(left, last + 1)', tone: 'plain' },
          { id: 'w3', x: 24, y: 148, w: 230, h: 70, kind: 'note', title: '单调不回退', body: '仅在 last[ch] >= left 时前进，防止 "abba" 类回退错误。', tone: 'warn' },
        ],
        edges: [{ id: 'we1', from: 'w1', to: 'w2', kind: 'arrow', label: '冲突' }],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '定长 ASCII 映射数组记录字符上次位置，遇重直接跳跃左边界而非逐步收缩。',
      complexity: '时间 O(n)，空间 O(1)（固定 128 长度数组）。',
      pitfall: '必须判断 last[ch] >= left，不能无条件执行 left = last[ch] + 1，否则 "abba" 第二次遇到 a 时 left 会往回跳。',
      refactorTip: '用 uint8_t / unsigned char 索引避免有符号 char 越界。',
      knowledgeTags: ['滑动窗口', '双指针单调性'],
    },
  },
  {
    id: '206',
    slug: 'reverse-list',
    title: '反转链表',
    source: 'LeetCode #206',
    difficulty: '简单',
    tags: ['链表', '双指针'],
    dataStructures: ['链表'],
    collections: ['高频基础'],
    starred: true,
    status: '已完成',
    attempts: 2,
    updatedAt: '2 天前',
    completedAt: '2 天前',
    reviewCount: 1,
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    timeLimitMs: 1000,
    memLimitMb: 256,
    readStdin: true,
    killOnTimeout: true,
    statement: '给你单链表的头节点 head，请反转链表，并返回反转后的链表。',
    ioSpec: '输入链表节点数与各节点值；输出反转后序列。',
    constraintNote: '同时练习迭代三指针与递归两种写法。',
    ideaNote: '断链前先用 next 暂存 curr->next，然后 curr->next = prev，再整体前移一格。',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    samples: [{ input: 'head = [1, 2, 3, 4, 5]', output: '[5, 4, 3, 2, 1]' }],
    ranges: ['链表中节点数目范围 [0, 5000]', '-5000 <= Node.val <= 5000'],
    stdin: '5\n1 2 3 4 5',
    folders: ['src'],
    files: [
      {
        id: 'main',
        name: 'reverse.cpp',
        folder: 'src',
        lang: 'cpp',
        content: [
          'struct ListNode { int val; ListNode* next; };',
          '',
          'ListNode* reverseList(ListNode* head) {',
          '  ListNode* prev = nullptr;',
          '  ListNode* curr = head;',
          '  while (curr != nullptr) {',
          '    ListNode* next = curr->next;',
          '    curr->next = prev;',
          '    prev = curr;',
          '    curr = next;',
          '  }',
          '  return prev;',
          '}',
        ].join('\n'),
      },
    ],
    versions: [],
    solutions: [
      {
        id: 'sol-206-1',
        title: '迭代三指针',
        time: 'O(n)',
        space: 'O(1)',
        updatedAt: '2 天前',
        code: 'while (curr) { auto nxt = curr->next; curr->next = prev; prev = curr; curr = nxt; }',
        versions: [],
      },
    ],
    cases: [
      { id: 'case_01', label: '五节点链表', input: '[1,2,3,4,5]', expect: '[5,4,3,2,1]', actual: '[5,4,3,2,1]', ms: 0.4, mem: '1.2 MB', status: 'pass' },
      { id: 'case_02', label: '空链表', input: '[]', expect: '[]', actual: '[]', ms: 0.3, mem: '1.2 MB', status: 'pass' },
    ],
    runHistory: [],
    breakpoints: [{ line: 7, enabled: true, condition: '无条件', hits: 5 }],
    debugFrames: [
      {
        id: 0,
        line: 7,
        label: '暂存 curr->next',
        detail: '断链前先用 next 接住 Node(2)。',
        stack: [{ fn: 'reverseList()', at: ':7', params: 'head=Node(1)', active: true }],
        callGraph: [{ fn: 'reverseList()', note: '第 1 轮迭代', active: true }],
        vars: [
          { name: 'prev', type: 'ListNode*', value: 'nullptr', scope: 'local' },
          { name: 'curr', type: 'ListNode*', value: 'Node(1)', scope: 'local' },
          { name: 'next', type: 'ListNode*', value: 'Node(2)', scope: 'local', changed: true },
        ],
        heap: { addr: '0x6010…020', label: '链表节点', cells: ['1', '2', '3', '4'], hot: 0 },
        stackMap: [{ name: 'prev', val: 'null', bytes: 8 }, { name: 'curr', val: '0x..20', bytes: 8 }, { name: 'next', val: '0x..40', bytes: 8 }],
        ptr: { name: 'curr->next', addr: '0x6010…040', target: 'Node(2)', deref: 'val = 2' },
        events: [{ label: 'next = curr->next', kind: 'assign' }],
        viz: {
          kind: 'list',
          title: '链表断链前状态',
          listNodes: [
            { id: '1', val: '1', next: '2', pointers: ['curr'] },
            { id: '2', val: '2', next: '3', pointers: ['next'] },
            { id: '3', val: '3', next: '4' },
            { id: '4', val: '4', next: null },
          ],
        },
        elapsed: '0.2 ms',
      },
      {
        id: 1,
        line: 8,
        label: '翻转当前指针',
        detail: 'curr->next 指向 prev (nullptr)，Node(1) 成为新尾节点。',
        stack: [{ fn: 'reverseList()', at: ':8', params: 'head=Node(1)', active: true }],
        callGraph: [{ fn: 'reverseList()', note: '指针翻转', active: true }],
        vars: [
          { name: 'prev', type: 'ListNode*', value: 'nullptr', scope: 'local' },
          { name: 'curr', type: 'ListNode*', value: 'Node(1)', scope: 'local' },
          { name: 'curr->next', type: 'ListNode*', value: 'nullptr', scope: 'local', changed: true },
        ],
        heap: { addr: '0x6010…020', label: '已反转节点', cells: ['null<-1', '2->3'], hot: 0 },
        stackMap: [{ name: 'prev', val: 'null', bytes: 8 }, { name: 'curr', val: '0x..20', bytes: 8 }],
        ptr: { name: 'prev', addr: '0x6010…020', target: '接管 Node(1)', deref: 'val = 1' },
        events: [{ label: 'curr->next = prev', kind: 'assign' }],
        viz: {
          kind: 'list',
          title: '链表指针已翻转',
          listNodes: [
            { id: '1', val: '1', next: null, pointers: ['prev/curr'], flipped: true },
            { id: '2', val: '2', next: '3', pointers: ['next'] },
            { id: '3', val: '3', next: '4' },
            { id: '4', val: '4', next: null },
          ],
        },
        elapsed: '0.3 ms',
      },
    ],
    activeBoardId: 'b206-1',
    boards: [
      {
        id: 'b206-1',
        name: '三指针翻转推演',
        updatedAt: '2 天前',
        nodes: [
          { id: 'r1', x: 24, y: 48, w: 132, h: 60, kind: 'box', title: 'prev', body: 'nullptr', tone: 'plain' },
          { id: 'r2', x: 218, y: 48, w: 132, h: 60, kind: 'box', title: 'curr', body: 'Node(1)', tone: 'accent' },
          { id: 'r3', x: 412, y: 48, w: 132, h: 60, kind: 'box', title: 'next', body: 'Node(2) -> 3', tone: 'ok' },
        ],
        edges: [
          { id: 're1', from: 'r2', to: 'r1', kind: 'arrow', label: '翻转' },
          { id: 're2', from: 'r2', to: 'r3', kind: 'dashed', label: '暂存' },
        ],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '三指针迭代实现原地反转，无需额外递归调用栈。',
      complexity: '时间 O(n)，空间 O(1)。',
      pitfall: '必须先存 next 再改 curr->next，且最后返回 prev 而非 curr（循环结束时 curr 为 nullptr）。',
      refactorTip: '递归版也可练习：head->next->next = head; head->next = nullptr;。',
      knowledgeTags: ['单链表', '三指针反转'],
    },
  },
  {
    id: '094',
    slug: 'binary-tree-inorder',
    title: '二叉树的中序遍历',
    source: 'LeetCode #94',
    difficulty: '中等',
    tags: ['树', '栈'],
    dataStructures: ['二叉树', '栈'],
    collections: ['高频基础', '错题本'],
    starred: false,
    status: '需复习',
    attempts: 2,
    updatedAt: '4 天前',
    reviewCount: 2,
    nextReview: '今天',
    reviewReason: '迭代写法的栈入栈顺序容易写反',
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    timeLimitMs: 1000,
    memLimitMb: 256,
    readStdin: true,
    killOnTimeout: true,
    statement: '给定一个二叉树的根节点 root，返回它的中序遍历结果。',
    ioSpec: '输入层序二叉树数组；输出中序遍历结果。',
    constraintNote: '尝试用显式栈迭代代替递归。',
    ideaNote: '沿着左链不断压栈，出栈访问节点值后再转向右子树。',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(h)',
    samples: [{ input: 'root = [1, null, 2, 3]', output: '[1, 3, 2]' }],
    ranges: ['树中节点数目在范围 [0, 100] 内', '-100 <= Node.val <= 100'],
    stdin: '1 null 2 3',
    folders: ['src'],
    files: [
      {
        id: 'main',
        name: 'traverse.cpp',
        folder: 'src',
        lang: 'cpp',
        content: [
          'vector<int> inorderTraversal(TreeNode* root) {',
          '  vector<int> res;',
          '  stack<TreeNode*> st;',
          '  TreeNode* cur = root;',
          '  while (cur || !st.empty()) {',
          '    while (cur) { st.push(cur); cur = cur->left; }',
          '    cur = st.top(); st.pop();',
          '    res.push_back(cur->val);',
          '    cur = cur->right;',
          '  }',
          '  return res;',
          '}',
        ].join('\n'),
      },
    ],
    versions: [],
    solutions: [
      {
        id: 'sol-094-1',
        title: '显式栈',
        time: 'O(n)',
        space: 'O(h)',
        updatedAt: '4 天前',
        code: 'while (cur || !st.empty()) { while (cur) { st.push(cur); cur = cur->left; } cur = st.top(); st.pop(); res.push_back(cur->val); cur = cur->right; }',
        versions: [],
      },
    ],
    cases: [{ id: 'case_01', label: '右斜子树', input: '[1,null,2,3]', expect: '[1,3,2]', actual: '[1,3,2]', ms: 0.5, mem: '1.3 MB', status: 'pass' }],
    runHistory: [],
    breakpoints: [{ line: 7, enabled: true, condition: '无条件', hits: 3 }],
    debugFrames: [
      {
        id: 0,
        line: 6,
        label: '一路向左压栈',
        detail: '先把最左链节点压入栈中，保证左子树优先出栈。',
        stack: [{ fn: 'inorderTraversal()', at: ':6', params: 'root=1', active: true }],
        callGraph: [{ fn: 'inorderTraversal()', note: '左链压栈', active: true }],
        vars: [
          { name: 'cur', type: 'TreeNode*', value: 'Node(1)', scope: 'local' },
          { name: 'st', type: 'stack<TreeNode*>', value: '[Node(1)]', scope: 'local', changed: true, children: [{ key: 'top', val: 'Node(1)' }] },
          { name: 'res', type: 'vector<int>', value: '[]', scope: 'local' },
        ],
        heap: null,
        stackMap: [{ name: 'st', val: '[1]', bytes: 32 }, { name: 'cur', val: 'Node(1)', bytes: 8 }],
        ptr: { name: 'st.top()', addr: '0x6030…010', target: '栈顶节点', deref: '1' },
        events: [{ label: 'st.push(1)', kind: 'assign' }],
        viz: {
          kind: 'tree',
          title: '二叉树遍历状态',
          treeNodes: [
            { id: '1', val: '1', right: '2', active: true },
            { id: '2', val: '2', left: '3' },
            { id: '3', val: '3' },
          ],
        },
        elapsed: '0.2 ms',
      },
    ],
    activeBoardId: 'b094-1',
    boards: [
      {
        id: 'b094-1',
        name: '显式栈遍历示意',
        updatedAt: '4 天前',
        nodes: [
          { id: 't1', x: 160, y: 24, w: 112, h: 52, kind: 'circle', title: '1 (root)', body: 'right -> 2', tone: 'accent' },
          { id: 't2', x: 260, y: 112, w: 112, h: 52, kind: 'circle', title: '2', body: 'left -> 3', tone: 'plain' },
          { id: 't3', x: 160, y: 196, w: 112, h: 52, kind: 'circle', title: '3', body: 'leaf', tone: 'ok' },
        ],
        edges: [
          { id: 'te1', from: 't1', to: 't2', kind: 'arrow', label: 'right' },
          { id: 'te2', from: 't2', to: 't3', kind: 'arrow', label: 'left' },
        ],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '用栈模拟系统递归调用栈：左链全入栈 -> 弹栈访问 -> 转向右子节点。',
      complexity: '时间 O(n)，空间复杂度为树高 O(h)。',
      pitfall: '外层循环条件必须同时包含 cur || !st.empty()，否则根节点访问完右子树不为空时会提前退出。',
      refactorTip: '若不允许额外栈空间，可考虑 Morris 线索二叉树遍历实现 O(1) 空间。',
      knowledgeTags: ['二叉树', '显式栈模拟递归'],
    },
  },
  {
    id: '1143',
    slug: 'dp-lcs',
    title: '最长公共子序列',
    source: 'LeetCode #1143',
    difficulty: '中等',
    tags: ['动态规划', '字符串'],
    dataStructures: ['二维数组'],
    collections: ['动态规划'],
    starred: false,
    status: '待做',
    attempts: 0,
    updatedAt: '1 周前',
    reviewCount: 0,
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    timeLimitMs: 1000,
    memLimitMb: 256,
    readStdin: true,
    killOnTimeout: true,
    statement: '给定两个字符串 text1 和 text2，返回这两个字符串的最长公共子序列的长度。',
    ioSpec: '输入两行字符串；输出公共子序列最大长度。',
    constraintNote: '子序列可以不连续，但相对顺序不可变。',
    ideaNote: '二维 DP：dp[i][j] 表示 a[0..i-1] 与 b[0..j-1] 的最长公共子序列长度。',
    timeComplexity: 'O(nm)',
    spaceComplexity: 'O(nm)',
    samples: [{ input: 'text1 = "abcde", text2 = "ace"', output: '3', note: '最长公共子序列是 "ace"' }],
    ranges: ['1 <= text1.length, text2.length <= 1000', '仅由小写英文字符组成'],
    stdin: 'abcde\nace',
    folders: ['src'],
    files: [
      {
        id: 'main',
        name: 'lcs.cpp',
        folder: 'src',
        lang: 'cpp',
        content: [
          'int longestCommonSubsequence(string a, string b) {',
          '  int n = a.size(), m = b.size();',
          '  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));',
          '  for (int i = 1; i <= n; ++i) {',
          '    for (int j = 1; j <= m; ++j) {',
          '      if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;',
          '      else dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);',
          '    }',
          '  }',
          '  return dp[n][m];',
          '}',
        ].join('\n'),
      },
    ],
    versions: [],
    solutions: [
      {
        id: 'sol-1143-1',
        title: '二维 DP',
        time: 'O(nm)',
        space: 'O(nm)',
        updatedAt: '1 周前',
        code: 'dp[i][j] = (a[i-1] == b[j-1]) ? dp[i-1][j-1] + 1 : max(dp[i-1][j], dp[i][j-1]);',
        versions: [],
      },
    ],
    cases: [{ id: 'case_01', label: '标准序列', input: '"abcde", "ace"', expect: '3', actual: '—', ms: 0, mem: '—', status: 'idle' }],
    runHistory: [],
    breakpoints: [{ line: 6, enabled: true, condition: '无条件', hits: 0 }],
    debugFrames: [
      {
        id: 0,
        line: 6,
        label: '状态转移对比字符',
        detail: 'a[0] == b[0] ("a")，dp[1][1] = dp[0][0] + 1 = 1。',
        stack: [{ fn: 'longestCommonSubsequence()', at: ':6', params: 'a="abcde", b="ace"', active: true }],
        callGraph: [{ fn: 'longestCommonSubsequence()', note: '二维状态转移', active: true }],
        vars: [
          { name: 'i', type: 'int', value: '1', scope: 'local' },
          { name: 'j', type: 'int', value: '1', scope: 'local' },
          { name: 'dp[1][1]', type: 'int', value: '1', scope: 'local', changed: true },
        ],
        heap: null,
        stackMap: [{ name: 'i', val: '1', bytes: 4 }, { name: 'j', val: '1', bytes: 4 }],
        ptr: null,
        events: [{ label: 'a[0] == b[0]', kind: 'branch' }],
        viz: {
          kind: 'matrix',
          title: 'DP 状态矩阵 (部分)',
          matrixRows: [
            ['0', '0', '0', '0'],
            ['0', '1', '1', '1'],
            ['0', '1', '1', '1'],
            ['0', '1', '2', '2'],
          ],
        },
        elapsed: '0.1 ms',
      },
    ],
    activeBoardId: 'b1143-1',
    boards: [
      {
        id: 'b1143-1',
        name: '状态转移推导',
        updatedAt: '1 周前',
        nodes: [
          { id: 'd1', x: 32, y: 40, w: 184, h: 66, kind: 'box', title: '相等转移', body: 'dp[i-1][j-1] + 1', tone: 'ok' },
          { id: 'd2', x: 272, y: 40, w: 204, h: 66, kind: 'box', title: '不等转移', body: 'max(dp[i-1][j], dp[i][j-1])', tone: 'accent' },
        ],
        edges: [],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '经典二维区间前缀 DP，利用 1-indexed 表格省去第 0 行/第 0 列边界特判。',
      complexity: '时间 O(nm)，空间 O(nm)，可用滚动一维数组压缩至 O(min(n, m))。',
      pitfall: '比较字符串字符时注意下标偏移 `i - 1` 与 `j - 1`。',
      refactorTip: '用两行或一维数组配 `prev` 临时变量做空间压缩。',
      knowledgeTags: ['二维动态规划', '序列匹配'],
    },
  },
  {
    id: '200',
    slug: 'num-islands',
    title: '岛屿数量',
    source: 'LeetCode #200',
    difficulty: '中等',
    tags: ['图', 'DFS', '网格'],
    dataStructures: ['图', '二维数组'],
    collections: ['错题本'],
    starred: false,
    status: '需复习',
    attempts: 2,
    updatedAt: '1 周前',
    reviewCount: 1,
    nextReview: '3 天后',
    reviewReason: '边界判断与标记已访问时机',
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    timeLimitMs: 1000,
    memLimitMb: 256,
    readStdin: true,
    killOnTimeout: true,
    statement: '给你一个由 "1"（陆地）和 "0"（水）组成的二维网格，计算网格中岛屿的数量。',
    ioSpec: '输入行数 m、列数 n 与字符网格；输出连通块个数。',
    constraintNote: '入队或进栈前立即把格点改为 "0"，防止重复访问。',
    ideaNote: '遍历网格遇到 "1" 计数加一并触发四方向 DFS 原地沉岛。',
    timeComplexity: 'O(mn)',
    spaceComplexity: 'O(mn)',
    samples: [{ input: '3x4 网格含 1 个连通块', output: '1' }],
    ranges: ['1 <= m, n <= 300'],
    stdin: '3 4\n1110\n1100\n0000',
    folders: ['src'],
    files: [
      {
        id: 'main',
        name: 'islands.cpp',
        folder: 'src',
        lang: 'cpp',
        content: [
          'void dfs(vector<vector<char>>& g, int r, int c) {',
          '  if (r < 0 || c < 0 || r >= (int)g.size() || c >= (int)g[0].size()) return;',
          '  if (g[r][c] != \'1\') return;',
          '  g[r][c] = \'0\';',
          '  dfs(g, r + 1, c); dfs(g, r - 1, c);',
          '  dfs(g, r, c + 1); dfs(g, r, c - 1);',
          '}',
        ].join('\n'),
      },
    ],
    versions: [],
    solutions: [{ id: 'sol-200-1', title: 'DFS 沉岛', time: 'O(mn)', space: 'O(mn)', updatedAt: '1 周前', code: "g[r][c] = '0';", versions: [] }],
    cases: [{ id: 'case_01', label: '单岛屿', input: '3x4 grid', expect: '1', actual: '1', ms: 0.7, mem: '1.6 MB', status: 'pass' }],
    runHistory: [],
    breakpoints: [{ line: 4, enabled: true, condition: '无条件', hits: 5 }],
    debugFrames: [
      {
        id: 0,
        line: 4,
        label: '原地标记已访问 (深度 2)',
        detail: "递归进入 (1,0)，将 g[1][0] 置为 '0' 防止四向回访。",
        stack: [
          { fn: 'dfs(1, 0)', at: ':4', params: 'r=1, c=0', active: true },
          { fn: 'dfs(0, 0)', at: ':5', params: 'r=0, c=0' },
        ],
        callGraph: [
          { fn: 'dfs(0, 0)', note: '递归第 1 层' },
          { fn: 'dfs(1, 0)', note: '递归第 2 层', active: true },
        ],
        vars: [
          { name: 'r', type: 'int', value: '1', scope: 'param' },
          { name: 'c', type: 'int', value: '0', scope: 'param' },
          { name: 'g[1][0]', type: 'char', value: "'0'", scope: 'local', changed: true },
        ],
        heap: null,
        stackMap: [{ name: 'r', val: '1', bytes: 4 }, { name: 'c', val: '0', bytes: 4 }],
        ptr: null,
        events: [{ label: '递归进入 dfs(1, 0)', kind: 'call' }],
        viz: {
          kind: 'graph',
          title: '网格 DFS 连通关系',
          graphEdges: [
            { from: '(0,0)', to: '(1,0)' },
            { from: '(0,0)', to: '(0,1)' },
            { from: '(1,0)', to: '(1,1)' },
          ],
        },
        elapsed: '0.2 ms',
      },
    ],
    activeBoardId: 'b200-1',
    boards: [
      {
        id: 'b200-1',
        name: '沉岛连通分析',
        updatedAt: '1 周前',
        nodes: [{ id: 'g1', x: 44, y: 44, w: 180, h: 64, kind: 'box', title: '沉岛条件', body: '出界或非 "1" 即返回', tone: 'plain' }],
        edges: [],
        strokes: [],
        historySnapshots: [],
      },
    ],
    aiSummary: {
      approach: '把二维网格视为无向图，遇到未访问陆地做一次 Flood Fill（DFS/BFS）。',
      complexity: '时间 O(mn)，最坏递归栈深 O(mn)。',
      pitfall: 'BFS 做法必须在入队时标记 "0"，不能等出队再标，否则大量网格会重复入队超时。',
      refactorTip: '用方向数组 `dirs[4][2]` 简化四方向递归代码。',
      knowledgeTags: ['图连通性', 'Flood Fill', 'DFS 递归'],
    },
  },
]

export const initialNotes: NoteEntry[] = [
  {
    id: 'note-1',
    title: '滑动窗口的左边界收缩',
    category: '算法笔记',
    body: '左指针只在重复字符下标 >= left 时推进，防止出现 "abba" 时 left 倒退。',
    tags: ['双指针', '易错'],
    starred: true,
    problemId: '003',
    boardName: '窗口收缩推演',
    codeFile: 'window.cpp',
    updatedAt: '昨天',
  },
  {
    id: 'note-2',
    title: '两数之和 · 先查后存',
    category: '数据结构',
    body: '先查询补数 target - nums[i] 是否已存在，未命中再写入 seen[nums[i]] = i，避免同一元素自匹配。',
    tags: ['数组', '哈希表'],
    starred: true,
    problemId: '001',
    boardName: '哈希查补推演',
    codeFile: 'main.cpp',
    updatedAt: '2 小时前',
  },
  {
    id: 'note-3',
    title: '二叉树迭代中序顺序',
    category: '错题',
    body: '必须先一路向左压栈，弹栈访问后再切向 cur->right；切勿弹出前读取或忘记空指针循环条件。',
    tags: ['树', '栈'],
    starred: false,
    problemId: '094',
    boardName: '显式栈遍历示意',
    codeFile: 'traverse.cpp',
    updatedAt: '4 天前',
  },
  {
    id: 'note-4',
    title: 'C++ 快读快写',
    category: '代码片段',
    body: 'ios::sync_with_stdio(false);\ncin.tie(nullptr);',
    tags: ['C++', 'IO'],
    starred: false,
    updatedAt: '3 天前',
  },
  {
    id: 'note-5',
    title: '并查集 · 路径压缩',
    category: '算法模板',
    body: 'int find(int x) {\n  return fa[x] == x ? x : fa[x] = find(fa[x]);\n}',
    tags: ['图', '模板'],
    starred: true,
    updatedAt: '5 天前',
  },
  {
    id: 'note-6',
    title: '模运算防溢出公式',
    category: '数学笔记',
    body: '减法取模先加 MOD 再取模：((a - b) % MOD + MOD) % MOD，避免负数余数错误。',
    tags: ['数论', '边界'],
    starred: false,
    updatedAt: '1 周前',
  },
]

export const initialTasks: StudyTask[] = [
  { id: 't1', title: '复习二叉树迭代中序压栈顺序', kind: '复习', due: '今天', done: false, problemId: '094' },
  { id: 't2', title: '完成最长公共子序列二维 DP 空间压缩', kind: '计划', due: '今天', done: false, problemId: '1143' },
  { id: 't3', title: '整理两数之和双指针边界笔记', kind: '待办', due: '已完成', done: true, problemId: '001' },
]

export const weekStats = [
  { day: '五', minutes: 46 },
  { day: '六', minutes: 82 },
  { day: '日', minutes: 24 },
  { day: '一', minutes: 96 },
  { day: '二', minutes: 58 },
  { day: '三', minutes: 112 },
  { day: '今', minutes: 67 },
]

export const monthStats = [
  { day: '第1周', minutes: 310 },
  { day: '第2周', minutes: 420 },
  { day: '第3周', minutes: 390 },
  { day: '本周', minutes: 485 },
]

export const categoryStats = [
  { name: '数组', done: 9, total: 11 },
  { name: '字符串', done: 5, total: 8 },
  { name: '链表', done: 4, total: 5 },
  { name: '树', done: 3, total: 6 },
  { name: '动态规划', done: 2, total: 7 },
  { name: '图', done: 1, total: 4 },
]

export const dsStats = [
  { name: '哈希表', done: 6, total: 8 },
  { name: '链表', done: 4, total: 5 },
  { name: '栈与队列', done: 4, total: 6 },
  { name: '二叉树', done: 3, total: 6 },
  { name: '二维矩阵', done: 2, total: 5 },
]

export const recentActivities = [
  { kind: 'code', title: 'main.cpp', detail: '#001 两数之和 · 保存历史版本 v2', time: '8 分钟前', problemId: '001' },
  { kind: 'run', title: '批量运行 3 个用例', detail: '全部通过 · 0.7 ms · 1.4 MB', time: '12 分钟前', problemId: '001' },
  { kind: 'canvas', title: '哈希查补推演', detail: '画板 · 更新 2 条连线', time: '35 分钟前', problemId: '001' },
  { kind: 'note', title: '滑动窗口的左边界收缩', detail: '笔记 · 关联 #003', time: '昨天', problemId: '003' },
]

export const summaryMetrics = {
  todayMinutes: 67,
  todayGoal: 150,
  weekMinutes: 485,
  weekGoal: 600,
  monthMinutes: 1605,
  avgDailyMinutes: 69,
  dailyProblemGoal: 3,
  dailyProblemsDone: 2,
  streakDays: 11,
  totalHours: 86.4,
  runsCount: 187,
  compileSuccessCount: 176,
  compileFailCount: 11,
  debugCount: 23,
  passRate: 94,
}
