# 隐式不变量审查

2026-12-05。逐条列出代码里默认为真、但没有断言的前提，给出「成立 / 被证伪」结论。可执行部分在 `npm test`（vitest + fast-check），文件末尾标注对应测试文件。

## 一、被证伪（有真实反例，已修复）

**1. 新题 id 永不重复**

`store.tsx addProblem` 旧实现：`const id = String(1000 + state.problems.length + 1)`。id 取自「题目数量」而不是「已有 id 的集合」，数量回退即 id 复用。

反例（初始 3 题 `001/003/094`）：

```
导入 -> 1004          // 长度 3 -> 4
删掉 003 -> 长度回到 3
再导入 -> 1004        // 与既有 1004 重复
```

后果：`problems.find(p => p.id === id)` 命中第一条同 id 的题，编辑写到另一道题上；React 列表 key 重复。

修复：`nextProblemId()` 取已有数字 id 的最大值加一（`src/lib/state-ops.ts`）。已存在重复 id 的旧存档由 `repairPersistedState()` 重新分配。

**2. 新用例 id 永不重复**

旧实现：`case_${String(p.cases.length + 1).padStart(2, '0')}`，同样的长度公式。反例：既有 `case_01, case_03` 时新增得到 `case_03`。

修复：`nextTestCaseId()` 取已有 `case_NN` 的最大序号加一。当前仓储里没有删除用例的入口，所以这是潜在缺陷而非已触发缺陷 —— 但同一缺陷模式已在题目 id 上真实触发，因此一并改掉。

**3. 持久化数据满足渲染前提**

`loadInitialState` 旧实现只校验 `problems` 是非空数组，其余字段 `{...def, ...parsed}` 原样覆盖默认值。`tasks: null`、`notes: null`、题目缺 `cases`/`boards` 字段都会在渲染期抛 `TypeError`。旧存档、手工改过的 JSON、未来字段重命名都会走到这里。

反例（可复现）：`{"problems":[{"id":"001","title":"两数之和"}],"notes":null,"tasks":null}` → 概览页 `tasks.filter` 崩溃。

修复：`repairPersistedState()` 逐字段回落（`asArray`/`asString`/`asBool`/`asRecord` 与题目级数组字段修复），并保证 `activeProblemId` 指向存在的题目。

**4. 画板粘贴不丢更新**

`ThinkingCanvas` 的 paste 处理在 `FileReader.onload` 里用事件时刻捕获的 `nodes` 计算 `[...nodes, node]`，而 `commit` 是异步落到 store 的。两次快速粘贴时第二个回调覆盖第一个，第一张图丢失。

修复：改为 `stateRef.current.nodes`，并去掉对 `nodes` 的依赖。

**5. 同一毫秒生成的 id 唯一**

19 处用 `Date.now()` 直接当唯一 id（`ah-`、`b-`、`note-`、`v-`、`img-`、`n-`、`e-`、`st-`、`grp-`、`task-`、`pg-`、`pgv-`、`rh-`、`sol-`）。同一毫秒内两次调用必然同 id。

修复范围：`pushAction` 与画板图片粘贴改走 `stampId(prefix)`（时间戳 + 单调序号）。其余创建入口是用户点击驱动，同毫秒碰撞不现实，保留原写法，风险已知。

## 二、成立（无需改动）

**6. 删除题目后 `activeProblemId` 仍有效**：`deleteProblem` 有 `length <= 1` 早退与 `next[0].id` 兜底，不会指向已删除的题。副作用是「删最后一题」静默无效，属产品决策而非缺陷。

**7. `recentIds` 悬垂安全**：删题不清理 `recentIds`，但两处消费方（`OverviewApp`、`CommandPalette`）都做了存在性过滤。

**8. 热力图日期不重复**：`Charts.tsx` 用 `setDate(start.getDate() + 列*7 + 行)` 递推，单调递增，不产生重复日期；无夏令时的时区下也无跳跃。

**9. 运行历史上限 15 条且最新在前**：`pushAction` 的 `slice(0, 14)`。

**10. 代码高亮切分无损**：`tokenize(line).join('') === line` 对任意字符串成立（含换行，因为 `\s+` 覆盖）。反例一度被我误判为「换行后截断」，实测证伪了那个假设。

## 三、测试对应关系

| 不变量 | 测试 |
| --- | --- |
| 1、2、5、9 | `src/lib/state-ops.test.ts` |
| 3 | `src/lib/store.test.ts` |
| 10 | `src/components/CodeBlock.test.ts` |
| 4 | 无自动化测试（需要 FileReader + DOM 事件，见残余风险） |

## 四、残余风险

- 画板粘贴的并发覆盖没有自动化测试，只在代码层面修正，需要人工验证：连续粘贴两张截图，两张都应保留。
- `repairPersistedState` 会给重复/缺失 id 的题目重新编号，旧存档中的题目 id 可能与用户笔记里记的编号不一致（原本这些存档已经因为重复 id 处于错乱状态）。
- 时间戳 id 在非点击路径上仍有同毫秒碰撞可能（当前未发现这样的路径）。
