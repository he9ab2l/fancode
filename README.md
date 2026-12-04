<div align="center">

# Personal Algorithm Workstation

**个人算法学习工作站 · 前端原型**

一个围绕「阅读题目 → 绘制思路 → 编写代码 → 运行 → 调试 → 沉淀」这条闭环构建的个人工作空间。

浅色优先 · Apple / OpenAI 式克制 · 全局液态玻璃

<sub>React 18 · TypeScript · Vite 6 · Glisse (Liquid Glass)</sub>

</div>

---

## 这是什么

纯前端可交互原型。**没有后端**，所有数据来自 `src/lib/data.ts`，页面内明确标注为演示数据。

界面本身是完整的：布局、状态、字段、错误分支、空状态、键盘操作都在。真实版本接入云端编译 / LLDB / 数据聚合时，替换数据层即可，不需要重做界面。

## 截图

**学习概览** — 继续进行中的工作区、今日专注环、七天节奏、活跃日历、复习队列

![学习概览](docs/screenshots/dashboard.png)

**代码实验室** — 文件树 / 多标签编辑器 / 终端四视图 / 用例 · 标准输入 · 编译配置

![代码实验室](docs/screenshots/ide.png)

**调试观察** — 当前行、局部变量、监视表达式、调用栈、指针与堆内存、执行事件时间轴

![调试观察](docs/screenshots/debug.png)

<table>
<tr>
<td width="50%"><img src="docs/screenshots/problems.png" alt="题目库" /><br /><sub><b>题目库</b> — 筛选表格 · 完整题面 · 多解法切换 · 四种导入</sub></td>
<td width="50%"><img src="docs/screenshots/canvas.png" alt="思维画板" /><br /><sub><b>思维画板</b> — 无限点阵 · 结构插入 · 拖拽 / 平移 / 缩放</sub></td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/knowledge.png" alt="知识与统计" /><br /><sub><b>知识与统计</b> — 笔记 · 片段 · 模板 · 错题 · 复习记录 · 四组统计视图</sub></td>
</tr>
</table>

<details>
<summary>深色外观</summary>

![深色 · 学习概览](docs/screenshots/dashboard-dark.png)
![深色 · 代码实验室](docs/screenshots/ide-dark.png)
![深色 · 调试观察](docs/screenshots/debug-dark.png)

</details>

## 设计说明

**液态玻璃不是加个模糊。** 项目使用 [Glisse](https://glisse.kelvinzhang.ca)，材质由组件自己绘制——折射、边缘高光、菲涅尔都有。颜色与折射只通过 `--lg-*` 变量控制，没有一处手写 `backdrop-filter`。

**玻璃需要有东西可折射。** `body` 底层是一层固定的 `.ambient` 光场：浅色是冷蓝 / 暖橙 / 薄绿三处径向光，深色是深蓝 / 深棕 / 深青。侧栏、顶栏、浮层浮在它上面才有厚度。改这一个 `div` 就能换掉整个应用的气质。

**一个强调色。** 蓝色只用于主操作、当前项和活跃数据，其余全部是中性灰阶。状态色（成功 / 警告 / 危险）只在真正的状态上出现，不做装饰。

**动效克制。** 只动 `transform` / `opacity`；交互反馈 120–160ms，面板进场 200–260ms；按下缩放 `0.97`；页面切换不播动画。`prefers-reduced-motion` 全量降级为空操作。

## 页面

| 路由 | 内容 |
|---|---|
| `/` | 学习概览 |
| `/ide` | 代码实验室 |
| `/debug` | 调试观察 |
| `/problems` | 题目库 |
| `/canvas` | 思维画板 |
| `/knowledge` | 知识库（统计在左侧「学习统计」抽屉里） |

全局：`⌘K` 命令面板 · `⌘J` 快速记录 · `⌘B` 折叠侧栏 · 右上角切换深浅色（记忆选择）

## 运行

```bash
npm install
npm run dev      # http://127.0.0.1:5180/
npm run build    # tsc 类型检查 + 生产构建
npm run preview
```

## 已验证

用 headless 浏览器逐页实测，不是估计：

| 项目 | 结果 |
|---|---|
| TypeScript | `tsc -b` 无错误 |
| 构建 | 通过，gzip JS 145 KB / CSS 15 KB |
| 文本对比度 | 浅色 + 深色共 2334 个文本节点，全部通过 WCAG AA |
| 响应式 | 1440 / 1100 / 900 / 768 / 390 六个宽度，六个页面零横向溢出 |
| 键盘 | 跳转链接为第一个停靠点；六个页面零未命名控件；标题层级无跳级；焦点环可见 |
| 减少动效 | `prefers-reduced-motion` 下动画时长归零且内容不隐藏 |
| 画布 | 节点拖拽精确 1:1 跟手；方向键微调；Delete 删除 |

## 目录

```
src/
├─ main.tsx                 入口，注入主题与全局样式
├─ App.tsx                  路由
├─ lib/
│  ├─ data.ts               演示数据
│  └─ theme.ts              深浅色 + localStorage
├─ components/
│  ├─ AppShell.tsx          Glisse Sidebar + Toolbar 外壳
│  ├─ CommandPalette.tsx    命令面板
│  ├─ QuickCapture.tsx      快速记录
│  ├─ Charts.tsx            柱状图 / 活跃日历 / 迷你折线 / 分类条
│  ├─ CodeBlock.tsx         行号 + 语法着色
│  ├─ LinkButton.tsx        像按钮的链接（语义仍是 a）
│  ├─ Icons.tsx             单色描边图标集
│  └─ appshell.css
├─ styles/
│  ├─ global.css            设计令牌 · 光场 · 复位 · 可访问性
│  ├─ ui.css                卡片 / chip / 行 / 标签进度
│  └─ code.css              代码块与语法色
└─ pages/                   六个页面，各带一份同名 css
```

## 设计文档

[`docs/ui-review.md`](docs/ui-review.md) —— 一次外部 UI 评审的沉淀：问题清单、冻结的设计方向（Minimal Developer Workspace）、颜色与形状规范、各页视觉重心，以及哪几条建议故意没采纳（玻璃材质与光场保留，理由写在文档里）。

## 与 PRD 的边界

**已覆盖**：首页概览、云端 IDE 界面、调试辅助全流程、题目管理与多解法、无限画板、知识库与统计、全局搜索、命令面板、快速记录、自动保存状态、深浅色、数据导出入口。

**刻意留白**（界面齐备，逻辑未接）：

- 云端编译 / 运行 / 调试引擎
- 题目解析（粘贴、Markdown、PDF、URL）
- 学习事件聚合与统计计算
- 完整数据备份与恢复

**不做**：社交、排行榜、社区、多用户协作、在线课程——与 PRD 第 1.4 节一致。

---

<div align="center"><sub>为一个人长期使用而设计，不追求功能数量。</sub></div>
