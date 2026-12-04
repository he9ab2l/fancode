export type Difficulty = '简单' | '中等' | '困难'
export type ProblemStatus = '待做' | '进行中' | '已完成' | '需复习'

export interface WorkspaceFile {
  id: string
  name: string
  lang: 'cpp' | 'md' | 'txt'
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

export interface SolutionEntry {
  title: string
  time: string
  space: string
  code: string
}

export interface DebugVar {
  name: string
  type: string
  value: string
  changed?: boolean
}

export interface DebugFrame {
  id: number
  line: number
  label: string
  detail: string
  stack: { fn: string; at: string; active?: boolean }[]
  vars: DebugVar[]
  heap: { addr: string; label: string; cells: string[]; hot?: number } | null
  ptr: { name: string; addr: string; target: string; deref: string } | null
  events: { label: string; kind: 'call' | 'assign' | 'branch' | 'return' }[]
  elapsed: string
}

export interface CanvasNode {
  id: string
  x: number
  y: number
  w: number
  h: number
  kind: 'box' | 'note' | 'cell' | 'circle'
  title: string
  body: string
  tone?: 'plain' | 'accent' | 'ok' | 'warn'
}

export interface CanvasEdge {
  id: string
  from: string
  to: string
  label?: string
}

export interface ProblemEntry {
  id: string
  slug: string
  title: string
  difficulty: Difficulty
  tags: string[]
  status: ProblemStatus
  updatedAt: string
  reviewCount: number
  nextReview?: string
  reviewReason?: string
  standard: string
  compiler: string
  flags: string
  statement: string
  constraintNote: string
  samples: { input: string; output: string; note?: string }[]
  ranges: string[]
  files: WorkspaceFile[]
  solutions: SolutionEntry[]
  cases: TestCase[]
  stdin: string
  breakpoints: number[]
  debugFrames: DebugFrame[]
  canvas: {
    nodes: CanvasNode[]
    edges: CanvasEdge[]
  }
}

export interface NoteEntry {
  id: string
  title: string
  kind: '笔记' | '片段' | '模板' | '错题'
  body: string
  tags: string[]
  problemId?: string
  updatedAt: string
}

export const initialProblems: ProblemEntry[] = [
  {
    id: '001',
    slug: 'two-sum',
    title: '两数之和',
    difficulty: '简单',
    tags: ['数组', '哈希表'],
    status: '已完成',
    updatedAt: '8 分钟前',
    reviewCount: 2,
    statement: '给定一个整数数组 nums 和一个整数目标值 target，在数组中找出和为 target 的两个整数，返回它们的下标。',
    constraintNote: '每种输入只对应一个答案，同一个元素不能重复使用。',
    samples: [
      { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]', note: 'nums[0] + nums[1] == 9' },
      { input: 'nums = [3, 2, 4], target = 6', output: '[1, 2]' },
    ],
    ranges: ['2 <= nums.length <= 10^4', '-10^9 <= nums[i] <= 10^9', '时间限制 1000 ms · 内存 256 MB'],
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    stdin: '4\n2 7 11 15\n9',
    breakpoints: [8, 11],
    files: [
      {
        id: 'main',
        name: 'main.cpp',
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
          '  vector<int> nums = { 2, 7, 11, 15 };',
          '  auto ans = twoSum(nums, 9);',
          '  cout << ans[0] << " " << ans[1] << "\\n";',
          '  return 0;',
          '}',
        ].join('\n'),
      },
      {
        id: 'notes',
        name: 'notes.md',
        lang: 'md',
        content: [
          '# 两数之和',
          '',
          '先查补数 need = target - nums[i]，再写入当前值。',
          '若先写后查，当 target = 2 * nums[i] 时会误用同一个下标。',
        ].join('\n'),
      },
    ],
    solutions: [
      {
        title: '哈希表',
        time: 'O(n)',
        space: 'O(n)',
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
      },
      {
        title: '双层枚举',
        time: 'O(n^2)',
        space: 'O(1)',
        code: [
          'vector<int> twoSum(vector<int>& nums, int target) {',
          '  for (int i = 0; i < (int)nums.size(); ++i)',
          '    for (int j = i + 1; j < (int)nums.size(); ++j)',
          '      if (nums[i] + nums[j] == target) return { i, j };',
          '  return {};',
          '}',
        ].join('\n'),
      },
    ],
    cases: [
      { id: 'case_01', label: '常规样例', input: '[2,7,11,15], 9', expect: '0 1', actual: '0 1', ms: 0.8, mem: '1.4 MB', status: 'pass' },
      { id: 'case_02', label: '非首项命中', input: '[3,2,4], 6', expect: '1 2', actual: '1 2', ms: 0.7, mem: '1.4 MB', status: 'pass' },
      { id: 'case_03', label: '重复元素', input: '[3,3], 6', expect: '0 1', actual: '0 1', ms: 0.6, mem: '1.4 MB', status: 'pass' },
    ],
    debugFrames: [
      {
        id: 0,
        line: 17,
        label: '准备调用 twoSum',
        detail: 'nums 已在栈上初始化，长度 4，目标值 target = 9。',
        stack: [{ fn: 'main()', at: ':17', active: true }],
        vars: [
          { name: 'nums', type: 'vector<int>', value: '{2, 7, 11, 15}' },
          { name: 'target', type: 'int', value: '9' },
        ],
        heap: null,
        ptr: { name: '&nums[0]', addr: '0x7ffd…a20', target: 'nums 首元素', deref: '2' },
        events: [{ label: '进入 main()', kind: 'call' }],
        elapsed: '0.0 ms',
      },
      {
        id: 1,
        line: 5,
        label: '初始化哈希表 seen',
        detail: '空表创建完成，等待记录已扫描数值到下标的映射。',
        stack: [
          { fn: 'twoSum()', at: ':5', active: true },
          { fn: 'main()', at: ':18' },
        ],
        vars: [
          { name: 'nums', type: 'vector<int>&', value: '{2, 7, 11, 15}' },
          { name: 'target', type: 'int', value: '9' },
          { name: 'seen', type: 'unordered_map', value: '{}', changed: true },
        ],
        heap: { addr: '0x6020…000', label: 'seen 桶槽', cells: ['空', '空', '空', '空'] },
        ptr: { name: '&seen', addr: '0x7ffd…9b8', target: '哈希表头', deref: 'size = 0' },
        events: [
          { label: '进入 twoSum()', kind: 'call' },
          { label: '构造 seen', kind: 'assign' },
        ],
        elapsed: '0.1 ms',
      },
      {
        id: 2,
        line: 7,
        label: 'i = 0，计算补数 need',
        detail: 'nums[0] = 2，need = 9 - 2 = 7。seen 为空，未命中。',
        stack: [
          { fn: 'twoSum()', at: ':7', active: true },
          { fn: 'main()', at: ':18' },
        ],
        vars: [
          { name: 'i', type: 'int', value: '0', changed: true },
          { name: 'nums[i]', type: 'int', value: '2' },
          { name: 'need', type: 'int', value: '7', changed: true },
          { name: 'seen', type: 'unordered_map', value: '{}' },
        ],
        heap: { addr: '0x6020…000', label: 'seen 桶槽', cells: ['空', '空', '空', '空'] },
        ptr: { name: '&need', addr: '0x7ffd…9a4', target: '栈局部变量', deref: '7' },
        events: [
          { label: 'i = 0', kind: 'assign' },
          { label: 'need = 7', kind: 'assign' },
          { label: 'seen.count(7) -> 0', kind: 'branch' },
        ],
        elapsed: '0.2 ms',
      },
      {
        id: 3,
        line: 11,
        label: '写入 seen[2] = 0',
        detail: '将当前数字 2 与其下标 0 写入堆上的哈希结点。',
        stack: [
          { fn: 'twoSum()', at: ':11', active: true },
          { fn: 'main()', at: ':18' },
        ],
        vars: [
          { name: 'i', type: 'int', value: '0' },
          { name: 'need', type: 'int', value: '7' },
          { name: 'seen', type: 'unordered_map', value: '{2: 0}', changed: true },
        ],
        heap: { addr: '0x6020…1e0', label: 'seen 桶槽', cells: ['2 -> 0', '空', '空', '空'], hot: 0 },
        ptr: { name: '&seen[2]', addr: '0x6020…1e0', target: '堆结点', deref: '0' },
        events: [
          { label: 'seen[2] = 0', kind: 'assign' },
          { label: '准备下一轮 i = 1', kind: 'assign' },
        ],
        elapsed: '0.4 ms',
      },
      {
        id: 4,
        line: 8,
        label: 'i = 1，命中补数 2',
        detail: 'nums[1] = 7，need = 9 - 7 = 2；seen 中存在键 2（下标 0）。',
        stack: [
          { fn: 'twoSum()', at: ':8', active: true },
          { fn: 'main()', at: ':18' },
        ],
        vars: [
          { name: 'i', type: 'int', value: '1', changed: true },
          { name: 'nums[i]', type: 'int', value: '7', changed: true },
          { name: 'need', type: 'int', value: '2', changed: true },
          { name: 'seen', type: 'unordered_map', value: '{2: 0}' },
        ],
        heap: { addr: '0x6020…1e0', label: 'seen 桶槽', cells: ['2 -> 0', '空', '空', '空'], hot: 0 },
        ptr: { name: '&seen[2]', addr: '0x6020…1e0', target: '命中键 2', deref: '0' },
        events: [
          { label: 'i = 1, need = 2', kind: 'assign' },
          { label: 'seen.count(2) -> 1', kind: 'branch' },
        ],
        elapsed: '0.6 ms',
      },
      {
        id: 5,
        line: 9,
        label: '返回 {0, 1}',
        detail: '构造结果 vector 并销毁 twoSum 栈帧，输出 0 1。',
        stack: [
          { fn: 'twoSum()', at: ':9', active: true },
          { fn: 'main()', at: ':18' },
        ],
        vars: [
          { name: '返回值', type: 'vector<int>', value: '{0, 1}', changed: true },
          { name: 'i', type: 'int', value: '1' },
        ],
        heap: null,
        ptr: null,
        events: [
          { label: '返回 {0, 1}', kind: 'return' },
          { label: '释放 seen', kind: 'return' },
        ],
        elapsed: '0.8 ms',
      },
    ],
    canvas: {
      nodes: [
        { id: 'n1', x: 20, y: 36, w: 146, h: 64, kind: 'cell', title: 'nums 扫描', body: '2 · 7 · 11 · 15', tone: 'plain' },
        { id: 'n2', x: 244, y: 36, w: 148, h: 64, kind: 'box', title: 'seen 哈希表', body: '{ 2 -> 0 }', tone: 'accent' },
        { id: 'n3', x: 472, y: 36, w: 128, h: 64, kind: 'box', title: '命中返回', body: '{ 0, 1 }', tone: 'ok' },
        { id: 'n4', x: 244, y: 146, w: 236, h: 72, kind: 'note', title: '防重复下标', body: '先查 target - nums[i]，未命中再把 nums[i] 放入哈希表。', tone: 'warn' },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2', label: 'need = 7' },
        { id: 'e2', from: 'n2', to: 'n3', label: '命中 2' },
      ],
    },
  },
  {
    id: '003',
    slug: 'longest-substring',
    title: '无重复字符的最长子串',
    difficulty: '中等',
    tags: ['滑动窗口', '哈希表'],
    status: '进行中',
    updatedAt: '昨天',
    reviewCount: 1,
    nextReview: '明天',
    reviewReason: '左指针回退越界问题',
    statement: '给定一个字符串 s，找出其中不含有重复字符的最长子串的长度。',
    constraintNote: '子串必须连续，注意区分“子串”与“子序列”。',
    samples: [
      { input: 's = "abcabcbb"', output: '3', note: '无重复字符的最长子串是 "abc"' },
      { input: 's = "bbbbb"', output: '1' },
    ],
    ranges: ['0 <= s.length <= 5 * 10^4', 's 由英文字母、数字、符号和空格组成'],
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    stdin: 'abcabcbb',
    breakpoints: [7, 10],
    files: [
      {
        id: 'main',
        name: 'window.cpp',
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
    solutions: [
      {
        title: '记录上次下标跳转',
        time: 'O(n)',
        space: 'O(128)',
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
      },
    ],
    cases: [
      { id: 'case_01', label: '交替重复', input: '"abcabcbb"', expect: '3', actual: '3', ms: 0.9, mem: '1.5 MB', status: 'pass' },
      { id: 'case_02', label: '全同字符', input: '"bbbbb"', expect: '1', actual: '1', ms: 0.5, mem: '1.4 MB', status: 'pass' },
      { id: 'case_03', label: '回跳陷阱', input: '"abba"', expect: '2', actual: '—', ms: 0, mem: '—', status: 'idle' },
    ],
    debugFrames: [
      {
        id: 0,
        line: 6,
        label: '初始化双指针',
        detail: 'left = 0, best = 0，last 表全部置为 -1。',
        stack: [{ fn: 'lengthOfLongestSubstring()', at: ':6', active: true }],
        vars: [
          { name: 's', type: 'string', value: '"abcabcbb"' },
          { name: 'left', type: 'int', value: '0', changed: true },
          { name: 'best', type: 'int', value: '0', changed: true },
        ],
        heap: null,
        ptr: { name: 's[left]', addr: '0x7ffe…400', target: '窗口左端', deref: "'a'" },
        events: [{ label: '初始化窗口 [0, 0)', kind: 'assign' }],
        elapsed: '0.0 ms',
      },
      {
        id: 1,
        line: 13,
        label: 'right = 2，扩展到 "abc"',
        detail: '连续三个不同字符，best 更新为 3。',
        stack: [{ fn: 'lengthOfLongestSubstring()', at: ':13', active: true }],
        vars: [
          { name: 'left', type: 'int', value: '0' },
          { name: 'right', type: 'int', value: '2', changed: true },
          { name: 'best', type: 'int', value: '3', changed: true },
        ],
        heap: { addr: '0x6040…100', label: '窗口字符', cells: ['a', 'b', 'c'], hot: 2 },
        ptr: { name: 's[right]', addr: '0x7ffe…402', target: '窗口右端', deref: "'c'" },
        events: [
          { label: 'right = 2', kind: 'assign' },
          { label: 'best = 3', kind: 'assign' },
        ],
        elapsed: '0.3 ms',
      },
      {
        id: 2,
        line: 10,
        label: "right = 3，遇到重复 'a'",
        detail: "last['a'] = 0 >= left(0)，收缩左边界到 1。",
        stack: [{ fn: 'lengthOfLongestSubstring()', at: ':10', active: true }],
        vars: [
          { name: 'left', type: 'int', value: '1', changed: true },
          { name: 'right', type: 'int', value: '3', changed: true },
          { name: 'best', type: 'int', value: '3' },
        ],
        heap: { addr: '0x6040…100', label: '窗口字符', cells: ['b', 'c', 'a'], hot: 0 },
        ptr: { name: 's[left]', addr: '0x7ffe…401', target: '新左边界', deref: "'b'" },
        events: [
          { label: "last['a'] >= left", kind: 'branch' },
          { label: 'left = 1', kind: 'assign' },
        ],
        elapsed: '0.5 ms',
      },
    ],
    canvas: {
      nodes: [
        { id: 'w1', x: 36, y: 40, w: 224, h: 66, kind: 'cell', title: '窗口 [left..right]', body: 'a · b · c · a · b', tone: 'accent' },
        { id: 'w2', x: 312, y: 40, w: 170, h: 66, kind: 'box', title: '更新左指针', body: 'left = max(left, last + 1)', tone: 'plain' },
        { id: 'w3', x: 36, y: 152, w: 224, h: 68, kind: 'note', title: '单调不回退', body: '只在 last[ch] >= left 时推进 left，防止 "abba" 类回退错误。', tone: 'warn' },
      ],
      edges: [{ id: 'we1', from: 'w1', to: 'w2', label: '字符冲突' }],
    },
  },
  {
    id: '206',
    slug: 'reverse-list',
    title: '反转链表',
    difficulty: '简单',
    tags: ['链表', '双指针'],
    status: '已完成',
    updatedAt: '2 天前',
    reviewCount: 1,
    statement: '给你单链表的头节点 head，请反转链表，并返回反转后的链表。',
    constraintNote: '同时练习迭代三指针与递归两种写法。',
    samples: [{ input: 'head = [1, 2, 3, 4, 5]', output: '[5, 4, 3, 2, 1]' }],
    ranges: ['链表中节点数目范围 [0, 5000]', '-5000 <= Node.val <= 5000'],
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    stdin: '5\n1 2 3 4 5',
    breakpoints: [7],
    files: [
      {
        id: 'main',
        name: 'reverse.cpp',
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
    solutions: [
      {
        title: '迭代三指针',
        time: 'O(n)',
        space: 'O(1)',
        code: [
          'ListNode* reverseList(ListNode* head) {',
          '  ListNode *prev = nullptr, *curr = head;',
          '  while (curr) {',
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
    cases: [
      { id: 'case_01', label: '五节点链表', input: '[1,2,3,4,5]', expect: '[5,4,3,2,1]', actual: '[5,4,3,2,1]', ms: 0.4, mem: '1.2 MB', status: 'pass' },
      { id: 'case_02', label: '空链表', input: '[]', expect: '[]', actual: '[]', ms: 0.3, mem: '1.2 MB', status: 'pass' },
    ],
    debugFrames: [
      {
        id: 0,
        line: 7,
        label: '暂存 curr->next',
        detail: '断链前先用 next 指针接住后继节点 2，避免链表丢失。',
        stack: [{ fn: 'reverseList()', at: ':7', active: true }],
        vars: [
          { name: 'prev', type: 'ListNode*', value: 'nullptr' },
          { name: 'curr', type: 'ListNode*', value: 'Node(1)' },
          { name: 'next', type: 'ListNode*', value: 'Node(2)', changed: true },
        ],
        heap: { addr: '0x6010…020', label: '链表节点', cells: ['1', '2', '3', '4'], hot: 0 },
        ptr: { name: 'curr->next', addr: '0x6010…040', target: 'Node(2)', deref: 'val = 2' },
        events: [{ label: 'next = curr->next', kind: 'assign' }],
        elapsed: '0.2 ms',
      },
      {
        id: 1,
        line: 8,
        label: '翻转当前指针',
        detail: '将 curr->next 指向 prev，节点 1 成为新链表表尾。',
        stack: [{ fn: 'reverseList()', at: ':8', active: true }],
        vars: [
          { name: 'prev', type: 'ListNode*', value: 'nullptr' },
          { name: 'curr', type: 'ListNode*', value: 'Node(1)' },
          { name: 'curr->next', type: 'ListNode*', value: 'nullptr', changed: true },
        ],
        heap: { addr: '0x6010…020', label: '已反转部分', cells: ['null <- 1', '2 -> 3'], hot: 0 },
        ptr: { name: 'prev', addr: '0x6010…020', target: '准备接管 Node(1)', deref: 'val = 1' },
        events: [{ label: 'curr->next = prev', kind: 'assign' }],
        elapsed: '0.3 ms',
      },
    ],
    canvas: {
      nodes: [
        { id: 'r1', x: 32, y: 48, w: 140, h: 60, kind: 'box', title: 'prev', body: 'nullptr', tone: 'plain' },
        { id: 'r2', x: 210, y: 48, w: 140, h: 60, kind: 'box', title: 'curr', body: 'Node(1)', tone: 'accent' },
        { id: 'r3', x: 388, y: 48, w: 140, h: 60, kind: 'box', title: 'next', body: 'Node(2) -> 3', tone: 'ok' },
      ],
      edges: [
        { id: 're1', from: 'r2', to: 'r1', label: '1. next = prev' },
        { id: 're2', from: 'r2', to: 'r3', label: '暂存断链' },
      ],
    },
  },
  {
    id: '094',
    slug: 'binary-tree-inorder',
    title: '二叉树的中序遍历',
    difficulty: '中等',
    tags: ['树', '栈'],
    status: '需复习',
    updatedAt: '4 天前',
    reviewCount: 2,
    nextReview: '今天',
    reviewReason: '迭代写法的栈入栈顺序容易写反',
    statement: '给定一个二叉树的根节点 root，返回它的中序遍历结果。',
    constraintNote: '尝试在 O(n) 空间内用显式栈代替递归。',
    samples: [{ input: 'root = [1, null, 2, 3]', output: '[1, 3, 2]' }],
    ranges: ['树中节点数目在范围 [0, 100] 内', '-100 <= Node.val <= 100'],
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    stdin: '1 null 2 3',
    breakpoints: [7],
    files: [
      {
        id: 'main',
        name: 'traverse.cpp',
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
    solutions: [
      {
        title: '显式栈迭代',
        time: 'O(n)',
        space: 'O(h)',
        code: [
          'vector<int> inorderTraversal(TreeNode* root) {',
          '  vector<int> res;',
          '  stack<TreeNode*> st;',
          '  for (auto cur = root; cur || !st.empty(); ) {',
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
    cases: [
      { id: 'case_01', label: '右斜子树', input: '[1,null,2,3]', expect: '[1,3,2]', actual: '[1,3,2]', ms: 0.5, mem: '1.3 MB', status: 'pass' },
    ],
    debugFrames: [
      {
        id: 0,
        line: 6,
        label: '一路向左压栈',
        detail: '先把最左链节点压入栈中，确保左子树先被访问。',
        stack: [{ fn: 'inorderTraversal()', at: ':6', active: true }],
        vars: [
          { name: 'cur', type: 'TreeNode*', value: 'Node(1)' },
          { name: 'st', type: 'stack<TreeNode*>', value: '[Node(1)]', changed: true },
          { name: 'res', type: 'vector<int>', value: '[]' },
        ],
        heap: null,
        ptr: { name: 'st.top()', addr: '0x6030…010', target: '栈顶节点', deref: '1' },
        events: [{ label: 'st.push(1)', kind: 'assign' }],
        elapsed: '0.2 ms',
      },
    ],
    canvas: {
      nodes: [
        { id: 't1', x: 180, y: 30, w: 120, h: 52, kind: 'circle', title: '1 (root)', body: 'left: null', tone: 'accent' },
        { id: 't2', x: 280, y: 120, w: 120, h: 52, kind: 'circle', title: '2', body: 'right child', tone: 'plain' },
        { id: 't3', x: 180, y: 210, w: 120, h: 52, kind: 'circle', title: '3', body: 'leaf', tone: 'ok' },
      ],
      edges: [
        { id: 'te1', from: 't1', to: 't2', label: 'right' },
        { id: 'te2', from: 't2', to: 't3', label: 'left' },
      ],
    },
  },
  {
    id: '1143',
    slug: 'dp-lcs',
    title: '最长公共子序列',
    difficulty: '中等',
    tags: ['动态规划'],
    status: '待做',
    updatedAt: '1 周前',
    reviewCount: 0,
    statement: '给定两个字符串 text1 和 text2，返回这两个字符串的最长公共子序列的长度。',
    constraintNote: '子序列可以不连续，但相对顺序不可变。',
    samples: [{ input: 'text1 = "abcde", text2 = "ace"', output: '3', note: '最长公共子序列是 "ace"' }],
    ranges: ['1 <= text1.length, text2.length <= 1000', '仅由小写英文字符组成'],
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    stdin: 'abcde\nace',
    breakpoints: [7],
    files: [
      {
        id: 'main',
        name: 'lcs.cpp',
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
    solutions: [
      {
        title: '二维 DP 表格',
        time: 'O(nm)',
        space: 'O(nm)',
        code: 'dp[i][j] = (a[i-1] == b[j-1]) ? dp[i-1][j-1] + 1 : max(dp[i-1][j], dp[i][j-1]);',
      },
    ],
    cases: [
      { id: 'case_01', label: '标准序列', input: '"abcde", "ace"', expect: '3', actual: '—', ms: 0, mem: '—', status: 'idle' },
    ],
    debugFrames: [
      {
        id: 0,
        line: 6,
        label: '状态转移对比字符',
        detail: '当 a[i-1] == b[j-1] 时从左上角 dp[i-1][j-1] + 1 继承。',
        stack: [{ fn: 'longestCommonSubsequence()', at: ':6', active: true }],
        vars: [
          { name: 'i', type: 'int', value: '1' },
          { name: 'j', type: 'int', value: '1' },
          { name: 'dp[1][1]', type: 'int', value: '1', changed: true },
        ],
        heap: null,
        ptr: null,
        events: [{ label: 'a[0] == b[0] ("a")', kind: 'branch' }],
        elapsed: '0.1 ms',
      },
    ],
    canvas: {
      nodes: [
        { id: 'd1', x: 40, y: 40, w: 184, h: 66, kind: 'box', title: '相等转移', body: 'dp[i-1][j-1] + 1', tone: 'ok' },
        { id: 'd2', x: 268, y: 40, w: 196, h: 66, kind: 'box', title: '不等转移', body: 'max(dp[i-1][j], dp[i][j-1])', tone: 'accent' },
      ],
      edges: [],
    },
  },
  {
    id: '200',
    slug: 'num-islands',
    title: '岛屿数量',
    difficulty: '中等',
    tags: ['图', 'DFS'],
    status: '需复习',
    updatedAt: '1 周前',
    reviewCount: 1,
    nextReview: '3 天后',
    reviewReason: '边界判断与标记已访问时机',
    statement: '给你一个由 "1"（陆地）和 "0"（水）组成的二维网格，计算网格中岛屿的数量。',
    constraintNote: '入队或进栈前立即把格点改为 "0"，防止重复访问导致超时。',
    samples: [{ input: '3x4 网格含 1 个连通块', output: '1' }],
    ranges: ['1 <= m, n <= 300'],
    standard: 'C++20',
    compiler: 'Clang 18',
    flags: '-O2 -Wall',
    stdin: '3 4\n1110\n1100\n0000',
    breakpoints: [4],
    files: [
      {
        id: 'main',
        name: 'islands.cpp',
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
    solutions: [
      {
        title: 'DFS 原地沉岛',
        time: 'O(mn)',
        space: 'O(mn)',
        code: 'g[r][c] = \'0\'; // 访问即沉岛，省去 visited 数组',
      },
    ],
    cases: [
      { id: 'case_01', label: '单岛屿', input: '3x4 grid', expect: '1', actual: '1', ms: 0.7, mem: '1.6 MB', status: 'pass' },
    ],
    debugFrames: [
      {
        id: 0,
        line: 4,
        label: '原地标记已访问',
        detail: "将 g[r][c] 置为 '0'，防止四方向递归回访。",
        stack: [{ fn: 'dfs(r=0, c=0)', at: ':4', active: true }],
        vars: [
          { name: 'r', type: 'int', value: '0' },
          { name: 'c', type: 'int', value: '0' },
          { name: 'g[0][0]', type: 'char', value: "'0'", changed: true },
        ],
        heap: null,
        ptr: null,
        events: [{ label: "g[0][0] = '0'", kind: 'assign' }],
        elapsed: '0.2 ms',
      },
    ],
    canvas: {
      nodes: [
        { id: 'g1', x: 48, y: 48, w: 180, h: 64, kind: 'box', title: '沉岛条件', body: '出界或非 "1" 即返回', tone: 'plain' },
      ],
      edges: [],
    },
  },
]

export const initialNotes: NoteEntry[] = [
  {
    id: 'note-1',
    title: '滑动窗口的左边界收缩',
    kind: '笔记',
    body: '左指针只在重复字符下标 >= left 时推进，防止出现 "abba" 时 left 倒退。',
    tags: ['双指针', '易错'],
    problemId: '003',
    updatedAt: '昨天',
  },
  {
    id: 'note-2',
    title: '两数之和 · 先查后存',
    kind: '笔记',
    body: '先查询补数 target - nums[i] 是否已存在，未命中再写入 seen[nums[i]] = i，避免同一元素自匹配。',
    tags: ['数组', '哈希表'],
    problemId: '001',
    updatedAt: '2 小时前',
  },
  {
    id: 'note-3',
    title: '二叉树迭代中序顺序',
    kind: '错题',
    body: '必须先一路向左压栈，弹栈访问后再切向 cur->right；切勿弹出前读取或忘记空指针循环条件。',
    tags: ['树', '栈'],
    problemId: '094',
    updatedAt: '4 天前',
  },
  {
    id: 'note-4',
    title: 'C++ 快读快写',
    kind: '片段',
    body: 'ios::sync_with_stdio(false);\ncin.tie(nullptr);',
    tags: ['C++', 'IO'],
    updatedAt: '3 天前',
  },
  {
    id: 'note-5',
    title: '并查集 · 路径压缩',
    kind: '模板',
    body: 'int find(int x) {\n  return fa[x] == x ? x : fa[x] = find(fa[x]);\n}',
    tags: ['图', '模板'],
    updatedAt: '5 天前',
  },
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

export const categoryStats = [
  { name: '数组', done: 9, total: 11 },
  { name: '字符串', done: 5, total: 8 },
  { name: '链表', done: 4, total: 5 },
  { name: '树', done: 3, total: 6 },
  { name: '动态规划', done: 2, total: 7 },
  { name: '图', done: 1, total: 4 },
]

export const summaryMetrics = {
  todayMinutes: 67,
  todayGoal: 150,
  weekMinutes: 485,
  streakDays: 11,
  totalHours: 86.4,
  runsCount: 187,
  passRate: 94,
}
