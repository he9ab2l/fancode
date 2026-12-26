# 功能开发路线与需求规格（Roadmap）

本文档整理 `fancode` 在完成 v2 整体重构后**尚未开发或尚未闭环的功能项**，按价值与依赖关系分阶段拆解，供后续新对话或开发者直接按模块推进。

> **开发前必读**：所有新增功能须严格遵循 [AGENTS.md](../AGENTS.md)、[架构与接口契约](ARCHITECTURE.md) 与 [视觉、排版与动效规范](UI.md)。
>
> **分支提示**：当前已完成架构、UI、性能与测试重构的基线位于本地分支 `refactor/v2-overhaul`（尚未合并进 `main` 或推送远端）。开始新功能前，请先确认是否合并进 `main` 或直接从 `refactor/v2-overhaul` 切出功能分支。

---

## 总览表

| 编号 | 功能项 | 阶段 | 类型 | 涉及核心文件 |
| --- | --- | --- | --- | --- |
| **F1** | 本地 C/C++ 编译运行服务 | Phase 1 | 本地后端 | 新增 `server/`、`src/services/execution.ts` |
| **F2** | 工作空间多文件联编 | Phase 1 | 前端 + 后端 | `src/services/types.ts`、`src/lib/store/createWorkspaceStore.ts` |
| **F3** | 演草室（Playground）运行与输出抽屉 | Phase 1 | 前端 | `src/pages/PlaygroundApp.tsx`、`src/services/execution.ts` |
| **F4** | 本地服务代理 AI 请求（防 CORS / 隐藏 Key） | Phase 1 | 后端 + 前端 | `server/`、`src/services/ai.ts`、`src/pages/SettingsPage.tsx` |
| **F5** | 自定义代码模板 CRUD | Phase 2 | 纯前端 | `src/types/domain.ts`、`src/lib/store/`、`src/pages/NotesApp.tsx` |
| **F6** | 题单 / 题解 / 用例 / 文件移动 CRUD 闭环 | Phase 2 | 纯前端 | `src/lib/store/createWorkspaceStore.ts`、`src/pages/ProblemsApp.tsx`、`src/components/workspace/` |
| **F7** | 刷题计时器与每日/每周目标进度 | Phase 2 | 纯前端 | `src/core/config.ts`、`src/pages/OverviewApp.tsx`、`src/pages/StatsPage.tsx`、`src/pages/SettingsPage.tsx` |
| **F8** | 静态调试断点暂停 & 冗余配置项收口 | Phase 2 | 纯前端 | `src/components/DebugUnderstandPane.tsx`、`src/core/config.ts`、`src/lib/store/persistence.ts` |
| **F9** | 存储从 `localStorage` 升级至 IndexedDB | Phase 3 | 纯前端 | `src/lib/store/persistence.ts`、`src/lib/store.tsx` |
| **F10** | Excalidraw 贴图资源（`files`）与视口持久化 | Phase 3 | 纯前端 | `src/components/ExcalidrawBoard.tsx`、`src/types/domain.ts` |
| **F11** | 间隔重复排程（SM-2）与热力图 / 趋势图 | Phase 3 | 纯前端 | `src/types/domain.ts`、`src/pages/StatsPage.tsx`、`src/pages/OverviewApp.tsx` |
| **F12** | AI 在线渐进提示/题面拆解 & 笔记双栏预览/导出 | Phase 3 | 纯前端 | `src/services/ai.ts`、`src/components/DebugUnderstandPane.tsx`、`src/pages/NotesApp.tsx` |
| **F13** | 真实单步调试（GDB / LLDB DAP） | Phase 4 | 本地后端 + 前端 | `server/`、`src/components/DebugUnderstandPane.tsx` |
| **F14** | C++ 智能补全（`clangd`）与格式化（`clang-format`） | Phase 4 | 本地后端 + 前端 | `server/`、`src/components/CodeEditor.tsx` |
| **F15** | OJ 链接抓题、CI/Lint 与桌面端/云同步 | Phase 4 | 工程/全栈 | `.github/workflows/`、`package.json` |

---

## Phase 1：打通真实 C/C++ 编译运行闭环（最高优先）

### F1. 本地 C/C++ 编译运行服务
- **现状**：前端 [execution.ts](../src/services/execution.ts) 已实现 `GET /api/health` 与 `POST /api/execute` 契约，但仓库无服务端代码，默认只能做本地静态语法预检。
- **方案设计**：
  - 在仓库新增轻量 `server/`（Node.js 22 原生 `http` 或 Express/Fastify，无额外重依赖），默认监听 `127.0.0.1:3456`，并支持 `npm run server` / 一键联动启动。
  - `GET /api/health`：探测本机可用编译器（`clang++` / `g++`）与调试器（`lldb-dap` / `gdb`），返回 `{ ok: true, statusText, compilers, debugger }`。
  - `POST /api/execute`：在隔离临时目录写入源码，执行编译（带 `-std=`、告警参数及时间上限），编译通过后逐一跑 `cases`（支持 `singleCaseId`）或 `stdin`，采集每个用例的 `stdout`、`stderr`、耗时 `ms`、峰值内存与通过状态，返回符合 `ExecuteResponse` 的 JSON，结束后清理临时目录。
  - 安全约束：只允许绑定 `127.0.0.1`、禁止任意 shell 拼接（使用 `spawn`/`execFile` 参数数组）、校验编译参数白名单、强制执行超时杀进程（`timeLimitMs`）与输出字节截断。
- **验收标准**：本地启动服务后，「设置 → 后端执行与 AI 接口」检测连接通过；编码台运行真实代码可看到真实编译报错、样例比对结果、耗时与通过率更新，并补齐服务端单测。

### F2. 工作空间多文件联编
- **现状**：编码台支持新建多个 `.h` / `.cpp` 文件与子目录，但 `runProblemWithBackend` 目前只发送当前激活的单文件 `code`。
- **改动点**：
  - 扩展 `ExecuteRequest` 增加可选字段 `entryFile?: string` 与 `files?: Array<{ path: string; content: string }>`（保留 `code` 向后兼容）。
  - 服务端按相对路径（防 `..` 路径穿越）还原文件树，将所有 `.cpp`/`.cc` 或入口文件联编。
- **验收标准**：新建 `helper.h` 并在 `main.cpp` 中 `#include "helper.h"`，点击运行可正常编译通过。

### F3. 演草室（Playground）运行与输入/输出面板
- **现状**：[PlaygroundApp.tsx](../src/pages/PlaygroundApp.tsx) 仅有编辑、对比、快照功能，不能执行代码。
- **改动点**：
  - 顶部栏增加「运行」按钮（支持 `⌘/Ctrl + Enter`）与标准/编译器选择；编辑区下方增加可折叠输入（`stdin`）/ 输出 / 诊断抽屉。
  - 复用 `executeCode`（未接后端时诚实执行静态语法预检，接入后端时真实编译运行），且**绝不写入题库完成度与刷题统计**。
- **验收标准**：演草室可独立执行自由草稿，运行状态与输出清晰展示，不污染 `problems[].runHistory`。

### F4. 本地服务代理 AI 接口（可选配套）
- **现状**：浏览器直连第三方 OpenAI 兼容接口容易触发 CORS，且 API Key 只能明文存在本地 `localStorage`。
- **改动点**：本地服务可选提供 `POST /api/ai/chat` 透传请求（优先读取服务端环境变量 `OPENAI_API_KEY`），前端在配置中允许选择「经本地服务转发」。

---

## Phase 2：补齐高频纯前端交互闭环

### F5. 自定义代码模板 CRUD
- **现状**：[templates.ts](../src/lib/templates.ts) 为只读静态数组，[NotesApp.tsx](../src/pages/NotesApp.tsx) 无法增删改模板。
- **改动点**：
  - 在 `WorkspaceState` 新增 `templates: CodeTemplate[]`（初始化克隆内置默认模板，`persistence.ts` 对旧存档自动补齐默认模板）。
  - 在 `createWorkspaceStore.ts` 新增 `addTemplate` / `updateTemplate` / `deleteTemplate` / `resetDefaultTemplates`。
  - 在知识库「代码模板」子视图提供新建/编辑弹窗与 `ConfirmDialog` 删除确认，编码台左侧「模板」面板自动同步自定义模板。

### F6. 题单 / 题解 / 用例 / 文件移动 CRUD 闭环
- **题单管理**（[ProblemsApp.tsx](../src/pages/ProblemsApp.tsx)）：新增 `renameCollection`、`deleteCollection`、`toggleProblemInCollection`，允许重命名/删除题单以及把任意题目加入/移出题单。
- **题解编辑与删除**：新增 `updateSolution`、`deleteSolution`（经 `ConfirmDialog` 确认），在题目详情的题解区补充编辑与删除按钮。
- **测试用例就地编辑**（[WorkspaceBottomDock.tsx](../src/components/workspace/WorkspaceBottomDock.tsx)）：新增 `updateTestCase`，支持直接修改已有样例的标签、输入与期望输出。
- **文件跨目录移动**（[WorkspaceLeftRail.tsx](../src/components/workspace/WorkspaceLeftRail.tsx)）：在文件操作菜单中增加「移动到分组…」，调用 `moveFile(problemId, fileId, folder)`。

### F7. 刷题计时器与每日/每周目标进度
- **现状**：[config.ts](../src/core/config.ts) 已定义 `dailyGoalMinutes`、`weeklyGoalMinutes`、`dailyProblemGoal`，但没有计时记录与展示。
- **改动点**：
  - 在编码台顶部工具栏增加轻量手动/自动专注计时器（开始/暂停/重置，记录到 `studySessions: Array<{ date: string; problemId: string; minutes: number }>`）。
  - 在「设置」中开放每日/每周时长与题量目标配置。
  - 在 [OverviewApp.tsx](../src/pages/OverviewApp.tsx) 与 [StatsPage.tsx](../src/pages/StatsPage.tsx) 展示今日已学时长、本周达成进度与今日完成题数（全部源自真实记录，零伪造数据）。

### F8. 静态调试断点暂停 & 冗余配置项收口
- **断点暂停**：在 [DebugUnderstandPane.tsx](../src/components/DebugUnderstandPane.tsx) 自动播放静态帧时，若下一帧 `line` 命中已启用的 `breakpoints`，自动暂停并提示「命中断点 Lxx」。
- **收口 `autoSave`**：要么在设置页开放开关并在关闭自动保存时给编辑器加脏状态圆点 + 手动保存按钮，要么从 `AppConfig` 与 `WorkspaceState` 中移除该死字段，保持类型与 UI 100% 一致。
- **收口 `brandSubtitle`**：决定是否在侧栏/标题栏展示或从 `AppConfig` 清理。

---

## Phase 3：持久化扩容与学习体验深化

### F9. 存储从 `localStorage` 升级为 IndexedDB
- **现状**：全量存档挤在 `localStorage`（~5 MB 上限），多画板/多快照易触顶。
- **改动点**：
  - 在 `src/lib/store/persistence.ts` 抽象异步存储驱动（优先 IndexedDB，单测或不支持环境降级 `localStorage`）。
  - 首次启动自动将旧 `fancode-state-v2` 从 `localStorage` 无感迁移至 IndexedDB，并保留设置页 JSON 导出/导入的完全向后兼容。

### F10. Excalidraw 贴图与视口完整持久化
- **现状**：[ExcalidrawBoard.tsx](../src/components/ExcalidrawBoard.tsx) 只保存 `elements`。
- **改动点**：搭配 F9（IndexedDB）后，在 `onChange(elements, appState, files)` 中一并序列化 `files`（贴图二进制数据）与关键视口字段（`scrollX` / `scrollY` / `zoom`），切题或刷新后还原原视角与贴图。

### F11. 间隔重复排程与刷题热力图
- **复习排程**：在题目上记录复习阶段（如 1 / 3 / 7 / 15 / 30 天或简化 SM-2），在「统计 → 待复习」中提供「记住 / 模糊 / 忘记」打卡按钮并自动计算新的 `nextReview` 日期。
- **时间维度统计**：基于真实 `runHistory` 与 `studySessions` 在统计页新增近 12 周刷题热力图（纯 SVG / CSS Grid，无额外重库）与近 14 天趋势图。

### F12. AI 在线能力补全与笔记体验增强
- **AI 提示与拆解**：在已配置在线模型时，支持为任意自建题目生成实时渐进提示，以及在「导入题目 → 文本拆解」一键调用 `runAiAssist({ task: 'parse-problem' })` 填充表单。
- **笔记编辑升级**：桌面端编辑笔记支持「纯编辑 / 双栏实时预览」切换、单篇导出 `.md` 文件（含 frontmatter 标题/标签），并在 IndexedDB 就绪后支持粘贴本地图片。

---

## Phase 4：进阶 IDE 与工程体系（按需推进）

### F13. 真实单步调试（GDB / LLDB DAP）
- 在本地 `server/` 中通过 WebSocket 或 SSE 桥接 `lldb-dap` / `gdb --interpreter=dap`，支持真实断点暂停、步过/步入/步出、调用栈、局部变量与任意表达式求值，实时驱动 [DebugUnderstandPane.tsx](../src/components/DebugUnderstandPane.tsx) 与 Monaco 高亮行。

### F14. C++ 语言服务与格式化
- 集成 `clang-format` 接口实现编辑器一键格式化；进阶可按需通过 WebSocket 接入本机 `clangd` 提供头文件补全、类型提示与跳转定义。

### F15. OJ 链接抓题、CI/Lint 与桌面端
- 借助本地服务抓取公开 OJ 题面（绕开浏览器跨域）；
- 增加 `.github/workflows/ci.yml` 自动执行 `npx tsc -b`、`npm test`、`npm run build`，并按需引入 ESLint / Prettier；
- 如需免手动启服务的一体化体验，可将前端 + 本地 Rust 编译/调试核心打包为 Tauri 桌面应用，或按需增加云端同步后端。

---

## 通用交付验收清单（每完成一个功能必检）

1. **类型与构建**：`npx tsc -b` 零报错、`npm run build` 成功且主入口 `index.js` 无异常膨胀；
2. **自动化测试**：为新增服务/Store 动作/页面交互补充 Vitest 用例，`npm test` 100% 通过；
3. **诚实边界与规范**：不伪造判题结果、不引入 `transition-all` / 毛玻璃 / Emoji、新增破坏性操作走 `ConfirmDialog`、保持深浅色对比度；
4. **文档同步**：功能完成后同步更新本文件状态、[docs/PRODUCT.md](PRODUCT.md) 与 [docs/ARCHITECTURE.md](ARCHITECTURE.md)。
