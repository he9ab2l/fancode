# 功能清单

记录当前已实现的能力及其代码位置，用于改造时对照：已有能力只增删改添，不重写。存储键 `fancode-state-v2`，数据在 `src/lib/store.tsx`（1160 行），类型在 `src/lib/data.ts`。

## 全局

| 能力 | 说明 | 位置 |
| --- | --- | --- |
| 主导航 | 左侧玻璃栏：概览/编码台/题库/演草室/知识库/统计 + 品牌、搜索、快速新建、主题、设置；移动端顶部栏与底部 TabBar | `src/components/AppShell.tsx` |
| 命令面板 | `⌘K`；页面跳转、命令、笔记/题目入口 | `src/components/CommandPalette.tsx` |
| 快速记录 | `⌘J`，note/task/file/board 四种模式 | `src/components/QuickCapture.tsx` |
| 偏好设置 | 主题、编辑器、快捷键、编译、目标、数据；JSON 导出/导入/重置 | `src/components/PreferencesModal.tsx` |
| 主题 | 浅/深色，localStorage 记忆，切换时禁用过渡 | `src/lib/theme.ts` |
| 持久化自愈 | 启动与导入时补默认值、重编号、丢弃脏数据 | `src/lib/store.tsx`、`src/lib/state-ops.ts` |
| 落地页 | 工作流说明、明暗界面预览、入口、原型边界 | `src/pages/LandingApp.tsx` |

## 概览 `/overview`

继续上次练习、核心指标、近一年活跃热力图、学习计划、待办、复习队列、最近动态。

## 编码台 `/workspace`

- 文件树、文件夹、多标签编辑器、`⌘B` 折叠左栏（`src/pages/WorkspaceApp.tsx`、`workspace.css`）。
- 题面、复杂度记录、标准/编译器/flags/时限/内存/IO 配置、stdin。
- 版本快照保存与恢复、多解法。
- 底部 Dock：用例、输出、诊断、stdin、编译配置。
- 右侧面板：思维画板（8 向重排、框选、分组拖拽、截图粘贴、导出，`ThinkingCanvas.tsx`）、调试（断点、调用栈、变量、堆、指针、事件、9 种数据结构可视化，`DebugPane.tsx`、`DataStructViz.tsx`）、代码辅助（`AiAssistPane.tsx`）。
- 运行：`⌘Enter`，模拟编译/运行/超时判定，写 runHistory。

## 题库 `/problems`

题单与筛选、搜索、收藏、行内编辑、状态、多解法、手动新建、智能拆解导入、Markdown 导入、题面全文搜索、删除与恢复（`src/pages/ProblemsApp.tsx`、`problems.css`）。

## 演草室 `/playground`

独立多文件、分组、标签拖拽、行级对照 Diff、版本保存（`src/pages/PlaygroundApp.tsx`）。

## 知识库 `/notes`

分类（算法笔记/数据结构/数学笔记/代码笔记/代码片段/算法模板/错题）、标签检索、新建/编辑/删除、收藏、插入代码片段到编码台、关联题目与画板、Markdown 渲染（`src/pages/NotesApp.tsx`、`CodeBlock.tsx`）。

## 统计 `/stats`

学习时长、全年热力图、24 小时活跃分布、算法与数据结构覆盖、完成趋势、优先复习（`src/pages/StatsPage.tsx`、`Charts.tsx`）。

## 数据模型

`ProblemEntry`（含 slug、collections、starred、status、cases、runHistory、versions、solutions、files、boards、breakpoints、debugFrames、aiSummary）、`NoteEntry`、`StudyTask`、`ActionHistoryItem`、`codeTemplates` 4 条（快速 IO、并查集、二分、BFS）。见 `src/lib/data.ts`。

Store 已具备：题目/笔记/任务/画板/文件/版本/用例 CRUD，`addCollection`、`toggleProblemStar`、`updateProblemStatus`、`exportAllJson` / `importAllJson` / `resetDemo` 等。

## 信息架构现状

目标见 `docs/page-design.md`，路由已全部落地：

- `/workspace` 工作空间列表与 `/workspace/:id` 编辑器分离，含搜索、收藏/需复习筛选、难度排序、新建与删除。
- 题目详情 `/problems/:slug`、笔记详情 `/notes/:id` 复用现有列表与编辑器。
- 题单 `/lists`、`/lists/:name`（复用 `collections` 与收藏）。
- 知识库总览 `/knowledge`、模板库 `/templates`（`codeTemplates`）。
- 统计拆为 `/stats` 与 `/stats/{skills,review,history}`。
- 题目管理 `/manage`（批量改状态、删除、题单维护、标签统计）；设置页 `/settings` 取代原偏好弹窗。
- 视觉按 `docs/design-system.md` 落地：中性灰 + 绿、实体面、10/8/7/5 圆角、自研控件 `src/components/ui.tsx`。

## 仍未实现

- 顶部全局工具栏的跨页部分：面包屑、通知、账户入口（各页已有自己的标题与操作区）。
- 真实编译与调试：运行、编译结果、调试帧与 Trace 仍为本地模拟（原型边界，见 README）。
