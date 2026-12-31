import type { WorkspaceSnapshot } from '../types/ide'

export function createInitialWorkspace(): WorkspaceSnapshot {
  const today = new Date().toISOString().slice(0, 10)
  return {
    version: 3,
    folders: ['algorithms', 'scripts'],
    files: [
      {
        id: 'file-main-cpp',
        name: 'main.cpp',
        folder: 'algorithms',
        language: 'cpp',
        updatedAt: today,
        content: `#include <iostream>
#include <vector>
#include <unordered_map>

using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    vector<int> nums = {2, 7, 11, 15};
    int target = 9;
    unordered_map<int, int> seen;

    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {
        int need = target - nums[i];
        if (seen.count(need)) {
            cout << seen[need] << " " << i << "\\n";
            return 0;
        }
        seen[nums[i]] = i;
    }
    return 0;
}
`,
      },
      {
        id: 'file-dp-py',
        name: 'lis.py',
        folder: 'scripts',
        language: 'python',
        updatedAt: today,
        content: `from bisect import bisect_left


def length_of_lis(nums: list[int]) -> int:
    tails: list[int] = []
    for x in nums:
        idx = bisect_left(tails, x)
        if idx == len(tails):
            tails.append(x)
        else:
            tails[idx] = x
    return len(tails)


if __name__ == "__main__":
    print(length_of_lis([10, 9, 2, 5, 3, 7, 101, 18]))
`,
      },
      {
        id: 'file-notes-ts',
        name: 'binary_search.ts',
        folder: 'scripts',
        language: 'typescript',
        updatedAt: today,
        content: `export function lowerBound(arr: readonly number[], target: number): number {
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = lo + ((hi - lo) >> 1)
    if (arr[mid] < target) lo = mid + 1
    else hi = mid
  }
  return lo
}

console.log(lowerBound([1, 3, 5, 7, 9], 5))
`,
      },
    ],
    problems: [
      {
        id: 'prob-two-sum',
        code: '1',
        title: '两数之和',
        difficulty: '简单',
        status: '练习中',
        tags: ['哈希表', '数组'],
        source: 'LeetCode',
        language: 'cpp',
        nextReview: today,
        updatedAt: today,
        statement: `给定一个整数数组 \`nums\` 和一个整数目标值 \`target\`，请你在该数组中找出 **和为目标值 \`target\`** 的那两个整数，并返回它们的数组下标。

### 输入格式
第一行两个整数 $n$ 和 $target$，第二行 $n$ 个整数。

### 输出格式
输出两个空格分隔的下标（从 0 开始）。

### 约束
- $2 \\le n \\le 10^4$
- 只会存在一个有效答案`,
        solutionCode: `#include <iostream>
#include <unordered_map>
#include <vector>

using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n, target;
    if (!(cin >> n >> target)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; ++i) cin >> nums[i];

    unordered_map<int, int> pos;
    for (int i = 0; i < n; ++i) {
        auto it = pos.find(target - nums[i]);
        if (it != pos.end()) {
            cout << it->second << ' ' << i << '\\n';
            return 0;
        }
        pos[nums[i]] = i;
    }
    return 0;
}
`,
        cases: [
          { id: 'c1', name: '样例 1', input: '4 9\n2 7 11 15', expect: '0 1', status: 'idle' },
          { id: 'c2', name: '样例 2', input: '3 6\n3 2 4', expect: '1 2', status: 'idle' },
        ],
      },
      {
        id: 'prob-lswrc',
        code: '3',
        title: '无重复字符的最长子串',
        difficulty: '中等',
        status: '需复习',
        tags: ['滑动窗口', '字符串'],
        source: 'LeetCode',
        language: 'cpp',
        nextReview: today,
        updatedAt: today,
        statement: `给定一个字符串 \`s\`，请你找出其中不含有重复字符的 **最长子串** 的长度。

### 示例
- 输入：\`abcabcbb\` → 输出：\`3\`
- 输入：\`bbbbb\` → 输出：\`1\``,
        solutionCode: `#include <algorithm>
#include <iostream>
#include <string>
#include <vector>

using namespace std;

int main() {
    string s;
    if (!(cin >> s)) return 0;
    vector<int> last(256, -1);
    int left = 0, ans = 0;
    for (int i = 0; i < static_cast<int>(s.size()); ++i) {
        unsigned char c = static_cast<unsigned char>(s[i]);
        left = max(left, last[c] + 1);
        last[c] = i;
        ans = max(ans, i - left + 1);
    }
    cout << ans << '\\n';
    return 0;
}
`,
        cases: [
          { id: 'c1', name: '样例 1', input: 'abcabcbb', expect: '3', status: 'idle' },
          { id: 'c2', name: '样例 2', input: 'bbbbb', expect: '1', status: 'idle' },
        ],
      },
      {
        id: 'prob-lru',
        code: '146',
        title: 'LRU 缓存',
        difficulty: '中等',
        status: '未开始',
        tags: ['设计', '双向链表', '哈希表'],
        source: 'LeetCode',
        language: 'python',
        updatedAt: today,
        statement: `请你设计并实现一个满足 **LRU (最近最少使用)** 缓存约束的数据结构，保证 \`get\` 和 \`put\` 均以 $O(1)$ 的平均时间复杂度运行。`,
        solutionCode: `from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity: int) -> None:
        self.cap = capacity
        self.cache: OrderedDict[int, int] = OrderedDict()

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.cap:
            self.cache.popitem(last=False)
`,
        cases: [
          { id: 'c1', name: '基础容量淘汰', input: 'cap=2', expect: '1,-1,-1,3,4', status: 'idle' },
        ],
      },
    ],
    notes: [
      {
        id: 'note-sliding-window',
        title: '滑动窗口与双指针套路',
        folder: '算法模板',
        tags: ['滑动窗口', '模板'],
        updatedAt: today,
        content: `# 滑动窗口与双指针套路

核心不变量：维护区间 $[l, r]$ 始终满足题目条件，右指针负责扩张，左指针只在破坏条件时单调右移，总复杂度 $O(n)$。

## 通用骨架

\`\`\`cpp
int l = 0, ans = 0;
for (int r = 0; r < n; ++r) {
    // 1. 将 s[r] 纳入窗口
    while (/* 窗口不再合法 */) {
        // 2. 将 s[l] 移出窗口
        ++l;
    }
    // 3. 更新答案
    ans = max(ans, r - l + 1);
}
\`\`\`

> 易错点：如果存在负数，前缀和不再单调，此时不能直接滑动窗口，改用 **前缀和 + 哈希表** 或 **单调队列**。
`,
      },
    ],
    whiteboards: [
      {
        id: 'wb-default',
        title: '算法草图白板',
        sceneData: '',
        updatedAt: today,
      },
    ],
    templates: [
      {
        id: 'tpl-cpp-fastio',
        title: 'C++20 竞赛快读骨架',
        language: 'cpp',
        description: '标准 ios::sync_with_stdio(false) + cin.tie(nullptr) 入口',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    return 0;
}
`,
      },
      {
        id: 'tpl-cpp-dsu',
        title: '并查集 (路径压缩 + 按秩合并)',
        language: 'cpp',
        description: '近 O(1) 连通性维护',
        code: `struct DSU {
    vector<int> p, sz;
    explicit DSU(int n) : p(n), sz(n, 1) { iota(p.begin(), p.end(), 0); }
    int find(int x) { return p[x] == x ? x : p[x] = find(p[x]); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (sz[a] < sz[b]) swap(a, b);
        p[b] = a; sz[a] += sz[b];
        return true;
    }
};
`,
      },
      {
        id: 'tpl-py-bs',
        title: 'Python 二分答案模板',
        language: 'python',
        description: '单调谓词最小可行解',
        code: `def first_true(lo: int, hi: int, check) -> int:
    while lo < hi:
        mid = (lo + hi) // 2
        if check(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
`,
      },
    ],
    runHistory: [],
    openTabs: [
      { id: 'tab-prob-two-sum', kind: 'problem', refId: 'prob-two-sum' },
      { id: 'tab-file-main-cpp', kind: 'file', refId: 'file-main-cpp' },
    ],
    activeTabId: 'tab-prob-two-sum',
    splitTabId: null,
    sidebarView: 'problems',
  }
}
