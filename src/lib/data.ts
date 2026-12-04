/* Seed data for the prototype. Every number is a stand-in for the real
   event store described in the PRD; pages label them as demo data. */

export const week = [
  { day: '周五', minutes: 46 },
  { day: '周六', minutes: 82 },
  { day: '周日', minutes: 24 },
  { day: '周一', minutes: 96 },
  { day: '周二', minutes: 58 },
  { day: '周三', minutes: 112 },
  { day: '今天', minutes: 67 },
]

export const stats = {
  today: 67,
  todayGoal: 150,
  weekMinutes: 485,
  totalHours: 86.4,
  streak: 11,
  solved: 16,
  totalProblems: 24,
  runs: 187,
  debugSessions: 23,
  tasksDone: 41,
}

export const resume = {
  workspace: 'two-sum',
  file: 'main.cpp',
  problem: '两数之和',
  edited: '8 分钟前',
  standard: 'C++20',
  status: '已保存',
  savedAt: '20:41',
  code: [
    '#include <bits/stdc++.h>',
    'using namespace std;',
    '',
    'vector<int> twoSum(vector<int>& nums, int target) {',
    '  unordered_map<int, int> seen;',
    '  for (int i = 0; i < nums.size(); ++i) {',
    '    int need = target - nums[i];',
    '    if (seen.count(need)) return { seen[need], i };',
    '    seen[nums[i]] = i;',
    '  }',
    '  return {};',
    '}',
  ],
}

export type Activity = {
  kind: 'code' | 'problem' | 'canvas' | 'note' | 'run'
  title: string
  detail: string
  time: string
  chip?: string
}

export const activities: Activity[] = [
  { kind: 'code', title: 'two_sum.cpp', detail: 'two-sum 工作区 · C++20', time: '8 分钟前', chip: '已保存' },
  { kind: 'run', title: '运行 main.cpp', detail: '输出 0 1 · 0.8 ms · 1.4 MB', time: '12 分钟前', chip: '通过' },
  { kind: 'problem', title: '两数之和', detail: '哈希表解法 · O(n)', time: '今天 19:20', chip: '已完成' },
  { kind: 'canvas', title: '两数之和 · 思路推演', detail: '12 个元素 · 关联题目', time: '今天 18:52' },
  { kind: 'note', title: '滑动窗口的边界', detail: '左指针只在条件被破坏时移动', time: '昨天', chip: '待复习' },
]

export const categories = [
  { name: '数组', done: 9, total: 11 },
  { name: '字符串', done: 5, total: 8 },
  { name: '链表', done: 4, total: 5 },
  { name: '树', done: 3, total: 6 },
  { name: '动态规划', done: 2, total: 7 },
  { name: '图', done: 1, total: 4 },
]

export type Workspace = {
  id: string
  name: string
  file: string
  problem?: string
  edited: string
  runs: number
  status: '已保存' | '保存中'
}

export const workspaces: Workspace[] = [
  { id: 'ws-1', name: 'two-sum', file: 'main.cpp', problem: '两数之和', edited: '8 分钟前', runs: 42, status: '已保存' },
  { id: 'ws-2', name: 'sliding-window', file: 'window.cpp', problem: '最长无重复子串', edited: '昨天', runs: 27, status: '已保存' },
  { id: 'ws-3', name: 'binary-tree-lab', file: 'traverse.cpp', problem: '二叉树中序遍历', edited: '2 天前', runs: 18, status: '已保存' },
  { id: 'ws-4', name: 'dp-lcs', file: 'lcs.cpp', problem: '最长公共子序列', edited: '4 天前', runs: 9, status: '已保存' },
]

export type Problem = {
  id: string
  name: string
  difficulty: '简单' | '中等' | '困难'
  tags: string[]
  status: '待练习' | '进行中' | '已完成' | '需复习' | '已收藏'
  time: string
  solutions: number
}

export const problems: Problem[] = [
  { id: '001', name: '两数之和', difficulty: '简单', tags: ['数组', '哈希表'], status: '已完成', time: '今天', solutions: 2 },
  { id: '003', name: '最长无重复子串', difficulty: '中等', tags: ['滑动窗口'], status: '进行中', time: '昨天', solutions: 1 },
  { id: '206', name: '反转链表', difficulty: '简单', tags: ['链表'], status: '已完成', time: '2 天前', solutions: 3 },
  { id: '094', name: '二叉树中序遍历', difficulty: '中等', tags: ['树', '栈'], status: '需复习', time: '4 天前', solutions: 2 },
  { id: '1143', name: '最长公共子序列', difficulty: '中等', tags: ['动态规划'], status: '待练习', time: '1 周前', solutions: 0 },
  { id: '704', name: '二分查找', difficulty: '简单', tags: ['数组', '二分'], status: '已完成', time: '1 周前', solutions: 1 },
  { id: '200', name: '岛屿数量', difficulty: '中等', tags: ['图', 'DFS'], status: '已完成', time: '1 周前', solutions: 2 },
  { id: '239', name: '滑动窗口最大值', difficulty: '困难', tags: ['队列', '单调栈'], status: '待练习', time: '2 周前', solutions: 0 },
]

export type Note = {
  title: string
  meta: string
  body: string
  tags: string[]
  kind: '笔记' | '解法' | '错题' | '代码片段' | '模板'
}

export const notes: Note[] = [
  {
    title: '滑动窗口的边界',
    meta: '笔记 · 1 周前 · 修改 3 次',
    body: '左指针只在窗口条件被破坏时移动，注意 while 与 if 的区别：一次可能需要收缩多次。',
    tags: ['双指针', '易错'],
    kind: '笔记',
  },
  {
    title: '两数之和 · 哈希表解法',
    meta: '解法 · 2 小时前 · 关联 #001',
    body: '遍历时先查补数，命中即返回，否则存入表中。时间 O(n)，空间 O(n)。',
    tags: ['数组', '哈希表'],
    kind: '解法',
  },
  {
    title: '二叉树非递归遍历',
    meta: '错题 · 2 周前 · 复习 2 次',
    body: '栈中保存节点而非值；中序遍历按右、根、左的顺序压栈，出栈即为正序。',
    tags: ['树', '复习'],
    kind: '错题',
  },
  {
    title: '快速输入输出模板',
    meta: '代码片段 · 3 天前 · 使用 14 次',
    body: 'ios::sync_with_stdio(false); cin.tie(nullptr);',
    tags: ['C++', '模板'],
    kind: '代码片段',
  },
  {
    title: '并查集 · 路径压缩',
    meta: '模板 · 5 天前 · 使用 6 次',
    body: 'int find(int x) { return fa[x] == x ? x : fa[x] = find(fa[x]); }',
    tags: ['图', '模板'],
    kind: '模板',
  },
]

export const reviewQueue = [
  { name: '二叉树中序遍历', reason: '栈与迭代写法区分不清', due: '今天', times: 2 },
  { name: '最长无重复子串', reason: '窗口收缩条件写错', due: '明天', times: 1 },
  { name: '岛屿数量', reason: '边界判断漏判', due: '3 天后', times: 1 },
]
