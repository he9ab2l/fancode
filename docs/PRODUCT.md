# 产品功能与边界说明

本文档记录 **fancode** 当前实际落地的产品范围、13 个可配置模块、页面路由与功能边界，与当前代码实现保持一致。

## 1. 模块清单（13 个可配置模块）

所有模块统一定义在 `src/core/modules.ts` 的 `MODULE_REGISTRY` 中，可在 `/settings`「功能模块」中开关与排序。其中 **`workspace`（编码台）** 与 **`settings`（设置）** 为必选锁定模块，不允许停用，以防核心工作区与配置入口被锁死。

### 1.1 主导航模块（`category: 'nav'`）

| 模块 ID | 名称 | 路由 | 核心能力 | 实现位置 |
| --- | --- | --- | --- | --- |
| `overview` | 概览 | `/overview` | 继续上次编码、练习指标与今日/本周专注目标进度、学习计划管理、今日备注、待复习队列、最近练习 | `src/pages/OverviewApp.tsx` |
| `workspace` | 编码台（锁定） | `/workspace`<br>`/workspace/:id` | 工作空间索引列表与可拖拽调宽三栏 IDE；支持多文件联编、目录移动、Monaco 编码、断点高亮、专注计时器、版本 Diff 与就地编辑样例的底部抽屉 | `src/pages/WorkspaceListPage.tsx`<br>`src/pages/WorkspaceApp.tsx` |
| `problems` | 题库 | `/problems`<br>`/problems/:slug`<br>`/lists` / `/lists/:name`<br>`/manage` | 模糊搜索与多条件筛选、题面阅览、多解法增删改存档、题单改名/删除/题目归属切换、批量改状态/删除、手动/Markdown/文本拆解录入 | `src/pages/ProblemsApp.tsx`<br>`src/components/problems/ProblemModals.tsx` |
| `playground` | 演草室 | `/playground` | 独立于题库的自由草稿 IDE：分组与多文件管理、独立编译运行与可折叠输出/标准输入/诊断抽屉、双文件并排对比与历史快照 | `src/pages/PlaygroundApp.tsx` |
| `notes` | 知识库 | `/notes`<br>`/notes/:id`<br>`/templates` | Markdown + KaTeX 笔记检索、分栏实时编辑预览、自定义 C++ 算法模板 CRUD 与一键插入编码台 | `src/pages/NotesApp.tsx` |
| `stats` | 统计 | `/stats`<br>`/stats/review`<br>`/stats/history` | 完成度、真实专注时长目标进度与验证通过率指标、难度与高频标签分布图、复习队列、按时间倒序的可点击运行与操作记录 | `src/pages/StatsPage.tsx` |
| `settings` | 设置（锁定） | `/settings` | 外观实时调节（WCAG AA 自动对比度）、每日/每周学习目标、模块开关与导航排序、编辑器参数、本地编译与 AI 代理配置、全量 JSON 导入导出与重置 | `src/pages/SettingsPage.tsx` |

### 1.2 工作台工具模块（`category: 'workspace'`）

| 模块 ID | 名称 | 核心能力 | 实现位置 |
| --- | --- | --- | --- |
| `tool-canvas` | Excalidraw 画板 | 按题目绑定多画板、新建/复制/删除确认、场景持久化、卸载自动刷盘、快照保存与回滚、全屏扩展 | `src/components/ExcalidrawBoard.tsx` |
| `tool-debug` | 调试与代码理解 | 基于题目的执行帧回放（播放/暂停/倍速/进度条/单步/命中启用断点自动暂停）、作用域变量、调用栈、中文化事件记录、断点条件与监视表达式 | `src/components/DebugUnderstandPane.tsx` |
| `tool-ai` | AI 副驾驶 | 内嵌于辅助面板的「AI 走查」标签：走查、诊断、优化三类结构化分析与三级渐进提示，支持直连或经本地服务端 `/api/ai/chat` 代理 | `src/components/DebugUnderstandPane.tsx`<br>`src/services/ai.ts` |
| `tool-templates` | 快速代码模板 | 控制编码台文件侧栏「插入常用模板」以及知识库「代码模板」自定义模板管理页的显示 | `src/lib/templates.ts`<br>`src/pages/NotesApp.tsx` |

### 1.3 全局辅助模块（`category: 'utility'`）

| 模块 ID | 名称 | 触发方式 | 核心能力 | 实现位置 |
| --- | --- | --- | --- | --- |
| `util-palette` | 命令面板 | `⌘ / Ctrl + K` 或顶栏/侧栏按钮 | 打开时懒加载，基于 `cmdk` + 缓存 `Fuse` 模糊检索页面、命令、题目与笔记 | `src/components/CommandPalette.tsx` |
| `util-capture` | 快速新建 | `⌘ / Ctrl + J` 或顶栏/侧栏按钮 | 打开时懒加载，快速创建笔记、学习任务、题目源码文件或推演画板（自动适配已停用模块） | `src/components/QuickCapture.tsx` |

## 2. 路由与兜底规则

- **落地页 `/`**：直接展示产品定位与可交互的本地题目源码/思路预览舞台，方便立即进入当前工作区（`src/pages/LandingApp.tsx`）。
- **模块停用拦截**：关闭任一可停用导航模块后，访问对应路径由 `ModuleGuard` 给出清晰提示与恢复入口；关闭 `tool-canvas` / `tool-templates` / `notes` 时，相关页面内的关联按钮与标签页同步隐藏。
- **兼容重定向**：`/ide`、`/debug`、`/canvas` → `/workspace`；`/knowledge` → `/notes`；`/stats/skills` → `/stats`；未知路径 → `/`。
- **异常边界**：全站外层与编辑器、画板等重组件均包有 `ErrorBoundary`，局部异常时保留本地数据并支持一键重试。

## 3. 内置初始题目与模板

首次打开（或重置本地数据后）载入 6 道典型算法题、6 篇关联笔记与 4 份可编辑代码模板：

- 题目：`#001 两数之和`、`#003 无重复字符的最长子串`、`#206 反转链表`、`#094 二叉树的中序遍历`、`#1143 最长公共子序列`、`#200 岛屿数量`。
- 模板：`快速输入输出`、`并查集 · 路径压缩`、`整数二分查找`、`BFS 队列遍历`（支持用户增删改与一键恢复内置模板）。

## 4. 明确边界与取舍

| 类别 | 当前决策 | 说明 |
| --- | --- | --- |
| 代码编译与运行 | **本地服务真实运行 / 离线诚实预检** | 启动 `npm run server` 并切至「后端 API」后可真实编译多文件并执行样例对拍；离线本地模式仅做词法感知静态预检，用例一律标为 `skipped`，不计入通过率与题目进度 |
| 统计图表数据来源 | **仅真实汇总** | 删除所有静态/合成趋势曲线，只展示基于当前题库、专注计时记录（`studySessions`）与 `runHistory` 实时计算的分布与进度 |
| AI 交互形态 | **结构化工具而非聊天室** | 仅保留面向当前源码与报错的走查 / 诊断 / 优化 / 渐进提示与题面拆解，支持本地服务代理隐藏 Key |
| 账号与云同步 | **单人本地优先** | 通过本地 `localStorage` + JSON 全量备份恢复解决数据留存与迁移 |
| 复杂多目标构建系统 | **单题多文件联编契约** | 支持自定义头文件与多 `.cpp` 联编，面向单题单可执行目标编译对拍 |
