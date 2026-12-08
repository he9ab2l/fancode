# 产品功能与边界说明

本文档定义 **fancode** 当前已落地的完整产品范围、模块清单、页面职责以及相比早期原型所做的明确取舍，作为需求核对与后续迭代的单一事实依据。

## 1. 模块清单（13 个可配置模块）

所有模块统一登记在 `src/core/modules.ts` 的 `MODULE_REGISTRY` 中，可在 `/settings`「功能模块」中独立开关或调整顺序（其中 `settings` 为锁定模块，始终保持可用以防止配置锁死）。

### 1.1 主导航模块（`category: 'nav'`）

| 模块 ID | 名称 | 路由 | 核心能力 | 对应文件 |
| --- | --- | --- | --- | --- |
| `overview` | 概览 | `/overview` | 平铺继续上次练习、真实指标行、学习计划、待复习清单、最近练习 | `src/pages/OverviewApp.tsx` |
| `workspace` | 编码台 | `/workspace`<br>`/workspace/:id` | 工作空间索引列表与圆角三栏可拖拽 IDE；支持内联建文件/目录、自定义模板、Monaco 编码、版本对比、底部按需运行抽屉 | `src/pages/WorkspaceListPage.tsx`<br>`src/pages/WorkspaceApp.tsx` |
| `problems` | 题库 | `/problems`<br>`/problems/:slug`<br>`/lists` / `/lists/:name`<br>`/manage` | 双栏精简题目列表与分页签详情（题面 / 解法 / 关联笔记）、题单集合管理、批量操作、手动/Markdown/智能拆解录入 | `src/pages/ProblemsApp.tsx` |
| `playground` | 演草室 | `/playground` | 脱离题库的自由 C/C++ 草稿区：分组、多文件新建/删除、Monaco 编辑、行级 `DiffEditor` 与快照 | `src/pages/PlaygroundApp.tsx` |
| `notes` | 知识库 | `/notes`<br>`/notes/:id`<br>`/templates` | 双栏阅读与编辑视图（筛选内置左栏、居中舒适阅读画布）、Markdown + KaTeX 渲染、代码模板新建与插入编码台 | `src/pages/NotesApp.tsx` |
| `stats` | 统计 | `/stats`<br>`/stats/records` | 完成度/通过率/连续活跃/平均耗时指标、难度与来源分布、练习深度分析与刷题记录流水 | `src/pages/StatsPage.tsx` |
| `settings` | 设置（锁定） | `/settings` | 设置项实时搜索、左侧分区锚点导航、外观实时调节、模块开关与拖拽/按钮排序、编辑器参数、后端执行与 AI 接口配置、JSON 备份与重置 | `src/pages/SettingsPage.tsx` |

### 1.2 工作台工具模块（`category: 'workspace'`）

| 模块 ID | 名称 | 核心能力 | 对应文件 |
| --- | --- | --- | --- |
| `tool-canvas` | Excalidraw 画板 | 按题目绑定多画板、新建/复制/删除、场景 JSON 持久化、节点快照保存与回滚、全屏扩展 | `src/components/ExcalidrawBoard.tsx` |
| `tool-debug` | 调试与代码理解 | 基于题目的执行帧回放（播放/暂停/倍速/进度条/单步）、作用域变量、调用栈、断点条件与手写 Watch 表达式 | `src/components/DebugUnderstandPane.tsx` |
| `tool-ai` | AI 副驾驶 | 内嵌于辅助面板的「AI 走查与诊断」标签，含 4 个克制分段视角：`走查`、`诊断`、`优化`、`提示` | `src/components/DebugUnderstandPane.tsx`<br>`src/services/ai.ts` |
| `tool-templates` | 快速代码模板 | 在编码台文件栏与 `/notes` 模板页中提供一键插入、复制以及自定义新建/删除算法片段（内置快读、并查集、二分、BFS，持久保存至本地存档） | `src/lib/store.tsx`<br>`src/pages/WorkspaceApp.tsx`<br>`src/pages/NotesApp.tsx` |

### 1.3 全局辅助模块（`category: 'utility'`）

| 模块 ID | 名称 | 触发方式 | 核心能力 | 对应文件 |
| --- | --- | --- | --- | --- |
| `util-palette` | 命令面板 | `⌘ / Ctrl + K` 或侧栏点击 | 基于 `cmdk` 搜索页面、命令、题目与笔记直达 | `src/components/CommandPalette.tsx` |
| `util-capture` | 快速新建 | `⌘ / Ctrl + J` 或侧栏按钮 | 四合一快速弹窗：记笔记、加学习任务、新建工作区文件、新建推演画板 | `src/components/QuickCapture.tsx` |

## 2. 路由与重定向前置入口

- **落地页 `/`**：展示产品定位、主工作台直达入口及当前原型能力边界（`src/pages/LandingApp.tsx`）。
- **模块停用兜底**：停用任一导航模块后，访问对应路由由 `ModuleGuard` 拦截并显示“模块已停用”与直达设置的恢复链接，不会出现空白页或崩溃。
- **兼容重定向**：`/ide`、`/debug`、`/canvas` 重定向至 `/workspace`；`/knowledge` 重定向至 `/notes`；`/stats/review`、`/stats/history` 重定向至 `/stats/records`；`/stats/skills` 重定向至 `/stats`；其余未知路径回到 `/`。

## 3. 内置示例数据（开箱即用种子）

首次进入（`localStorage` 为空或需要修复时）载入 6 道典型算法题工作区、6 篇关联笔记与 4 份代码模板：

- 题目：`001 两数之和`、`003 无重复字符的最长子串`、`206 反转链表`、`094 二叉树的中序遍历`、`1143 最长公共子序列`、`200 岛屿数量`。
- 模板：`tpl-fastio`（快速输入输出）、`tpl-dsu`（并查集）、`tpl-bsearch`（整数二分）、`tpl-bfs`（网格 BFS）。

## 4. 明确裁减与原型边界

为了避免功能堆砌与伪数据误导，以下方向已明确从核心范围中移除或保持清晰边界：

| 类别 | 处理结论 | 原因说明 |
| --- | --- | --- |
| 9 类抽象数据结构自定义画图（`DataStructViz`） | **已删除** | 交互维护重且难以覆盖任意 C++ 代码语义，改由 Excalidraw 自由推演画板承担图解需求 |
| 虚构活跃度热力图与假趋势曲线（`Math.sin` 生成） | **已删除** | 统计页只展示基于当前题目与真实 `runHistory` 汇总出的进度、难度分布与运行记录 |
| 开放式 AI 聊天面板 | **不做聊天室** | 仅保留面向当前源码与报错的「走查 / 诊断 / 优化 / 渐进提示」结构化输出 |
| 多用户体系 / 账号登录 / 云端同步 | **暂不引入** | 定位单人本地工作台，通过 JSON 全量导入导出解决备份与迁移 |
| CMake 多文件复杂工程链接 | **暂不引入** | 编码台虽支持多文件与头文件整理，但运行契约面向单题单可执行目标设计 |
| 无后端时的编译运行 | **诚实预检兜底** | 在未启用 `api-server` 时只运行静态语法检查：用例一律标记为「未验证」，不伪造通过数、不计入通过率、不推进题目完成状态 |
