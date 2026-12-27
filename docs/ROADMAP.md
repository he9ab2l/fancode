# 功能开发路线与需求规格（Roadmap）

本文档整理 `fancode` 在完成 v2 整体重构后**尚未开发或尚未闭环的功能项**，按价值与依赖关系分阶段拆解，供后续新对话或开发者直接按模块推进。

> **开发前必读**：所有新增功能须严格遵循 [DESIGN.md](../DESIGN.md)、[AGENTS.md](../AGENTS.md)、[架构与接口契约](ARCHITECTURE.md) 与 [视觉、排版与动效规范](UI.md)。
>
> **基线提示**：Atlassian Design System 规范收口、UI 布局优化，以及 Phase 1（F1–F4）与 Phase 2（F5–F8）已全部落地并合并至 `main`（15 个测试文件、82 条 Vitest 用例全部通过，CSS 零告警）。后续从 Phase 3（F9–F12）继续推进。

---

## 总览表

| 编号 | 功能项 | 阶段 | 状态 | 类型 | 涉及核心文件 |
| --- | --- | --- | --- | --- | --- |
| **F1** | 本地 C/C++ 编译运行服务 | Phase 1 | 已完成 | 本地后端 | `server/index.mjs`、`server/runner.mjs`、`server/runner.test.ts` |
| **F2** | 工作空间多文件联编 | Phase 1 | 已完成 | 前端 + 后端 | `src/services/types.ts`、`src/lib/store/createWorkspaceStore.ts`、`server/runner.mjs` |
| **F3** | 演草室（Playground）运行与输出抽屉 | Phase 1 | 已完成 | 前端 | `src/pages/PlaygroundApp.tsx`、`src/services/execution.ts` |
| **F4** | 本地服务代理 AI 请求（防 CORS / 隐藏 Key） | Phase 1 | 已完成 | 后端 + 前端 | `server/index.mjs`、`src/services/ai.ts`、`src/pages/SettingsPage.tsx` |
| **F5** | 自定义代码模板 CRUD | Phase 2 | 已完成 | 纯前端 | `src/types/domain.ts`、`src/lib/store/`、`src/pages/NotesApp.tsx`、`src/components/workspace/WorkspaceLeftRail.tsx` |
| **F6** | 题单 / 题解 / 用例 / 文件移动 CRUD 闭环 | Phase 2 | 已完成 | 纯前端 | `src/lib/store/createWorkspaceStore.ts`、`src/pages/ProblemsApp.tsx`、`src/components/workspace/` |
| **F7** | 刷题计时器与每日/每周目标进度 | Phase 2 | 已完成 | 纯前端 | `src/core/config.ts`、`src/pages/WorkspaceApp.tsx`、`src/pages/OverviewApp.tsx`、`src/pages/StatsPage.tsx`、`src/pages/SettingsPage.tsx` |
| **F8** | 静态调试断点暂停 & 冗余配置项收口 | Phase 2 | 已完成 | 纯前端 | `src/components/DebugUnderstandPane.tsx`、`src/core/config.ts`、`src/lib/store/persistence.ts` |
| **F9** | 存储从 `localStorage` 升级至 IndexedDB | Phase 3 | 待开发 | 纯前端 | `src/lib/store/persistence.ts`、`src/lib/store.tsx` |
| **F10** | Excalidraw 贴图资源（`files`）与视口持久化 | Phase 3 | 待开发 | 纯前端 | `src/components/ExcalidrawBoard.tsx`、`src/types/domain.ts` |
| **F11** | 间隔重复排程（SM-2）与热力图 / 趋势图 | Phase 3 | 待开发 | 纯前端 | `src/types/domain.ts`、`src/pages/StatsPage.tsx`、`src/pages/OverviewApp.tsx` |
| **F12** | AI 在线渐进提示/题面拆解 & 笔记双栏预览/导出 | Phase 3 | 待开发 | 纯前端 | `src/services/ai.ts`、`src/components/DebugUnderstandPane.tsx`、`src/pages/NotesApp.tsx` |
| **F13** | 真实单步调试（GDB / LLDB DAP） | Phase 4 | 待开发 | 本地后端 + 前端 | `server/`、`src/components/DebugUnderstandPane.tsx` |
| **F14** | C++ 智能补全（`clangd`）与格式化（`clang-format`） | Phase 4 | 待开发 | 本地后端 + 前端 | `server/`、`src/components/CodeEditor.tsx` |
| **F15** | OJ 链接抓题、CI/Lint 与桌面端/云同步 | Phase 4 | 待开发 | 工程/全栈 | `.github/workflows/`、`package.json` |

---

## Phase 1：打通真实 C/C++ 编译运行闭环（已完成）

### F1. 本地 C/C++ 编译运行服务（已完成）
- **实现**：新增零依赖 Node.js 22 后端 [server/index.mjs](../server/index.mjs) 与 [server/runner.mjs](../server/runner.mjs)，通过 `npm run server` 监听 `127.0.0.1:3456`。
- **契约与安全**：实现 `GET /api/health`、`POST /api/execute` 与 `POST /api/ai/chat`；仅允许本地回环源跨域（支持 `OPTIONS` 204 预检）、`execFile` 参数数组调用杜绝 shell 注入、编译选项白名单校验、隔离临时目录运行后自动清理、超时强制终止与输出截断。
- **验证**：[server/runner.test.ts](../server/runner.test.ts) 包含 8 条真实 `g++` 编译运行、多文件、TLE 与 HTTP/CORS 集成测试。

### F2. 工作空间多文件联编（已完成）
- **实现**：[types.ts](../src/services/types.ts) 扩展 `ExecuteRequest.files` 与 `entryFile`；[createWorkspaceStore.ts](../src/lib/store/createWorkspaceStore.ts) 在 `runProblemWithBackend` 时透传当前题目全部 `.cpp`/`.h` 文件树；[server/runner.mjs](../server/runner.mjs) 防路径穿越安全还原文件树并传入 `-I` 包含目录联编全部 `.cpp`/`.cc` 文件。

### F3. 演草室（Playground）运行与输入/输出面板（已完成）
- **实现**：[PlaygroundApp.tsx](../src/pages/PlaygroundApp.tsx) 顶部工具栏新增「运行」（支持 `⌘/Ctrl + Enter`）及语言标准/编译器选择，编辑区底部新增可折叠「输出 / 标准输入 / 诊断」抽屉；未接后端时诚实执行静态语法预检，接入后端时真实编译运行，且完全隔离于 `problems[].runHistory`。

### F4. 本地服务代理 AI 接口（已完成）
- **实现**：[server/index.mjs](../server/index.mjs) 提供 `POST /api/ai/chat`（优先读取服务端环境变量 `OPENAI_API_KEY`）；[config.ts](../src/core/config.ts)、[ai.ts](../src/services/ai.ts) 与 [SettingsPage.tsx](../src/pages/SettingsPage.tsx) 开放「经本地服务转发」开关，彻底避免浏览器直连 CORS 与前端暴露密钥。

---

## Phase 2：补齐高频纯前端交互闭环（已完成）

### F5. 自定义代码模板 CRUD（已完成）
- **实现**：在 `PersistedState` 新增 `templates: CodeTemplate[]`（旧存档在 `persistence.ts` 自动补齐内置 4 份默认模板）；[createWorkspaceStore.ts](../src/lib/store/createWorkspaceStore.ts) 提供 `addTemplate`、`updateTemplate`、`deleteTemplate`、`resetDefaultTemplates`；[NotesApp.tsx](../src/pages/NotesApp.tsx) 提供新建/编辑弹窗与 `ConfirmDialog` 删除/恢复确认；[WorkspaceLeftRail.tsx](../src/components/workspace/WorkspaceLeftRail.tsx) 实时同步自定义模板列表。

### F6. 题单 / 题解 / 用例 / 文件移动 CRUD 闭环（已完成）
- **实现**：
  - **题单管理**（[ProblemsApp.tsx](../src/pages/ProblemsApp.tsx)）：支持 `renameCollection`、`deleteCollection`（经 `ConfirmDialog` 确认）与题目详情页内一键勾选/取消所属题单（`toggleProblemInCollection`）。
  - **题解编辑与删除**：新增 `updateSolution`、`deleteSolution`（经 `ConfirmDialog` 确认），[ProblemModals.tsx](../src/components/problems/ProblemModals.tsx) 支持新建与编辑复用。
  - **测试用例就地编辑**（[WorkspaceBottomDock.tsx](../src/components/workspace/WorkspaceBottomDock.tsx)）：新增 `updateTestCase`，支持在样例行内直接修改标签、输入与期望输出。
  - **文件跨目录移动**（[WorkspaceLeftRail.tsx](../src/components/workspace/WorkspaceLeftRail.tsx)）：文件菜单支持「移动到目录…」，调用 `moveFile(problemId, fileId, folder)`。

### F7. 刷题计时器与每日/每周目标进度（已完成）
- **实现**：`PersistedState` 新增 `studySessions: StudySession[]` 与 `logStudySession`；[WorkspaceApp.tsx](../src/pages/WorkspaceApp.tsx) 顶部栏内置轻量专注计时器（开始/暂停/入账）；[SettingsPage.tsx](../src/pages/SettingsPage.tsx) 开放每日专注时长、每周专注时长与每日题量目标设置；[OverviewApp.tsx](../src/pages/OverviewApp.tsx) 与 [StatsPage.tsx](../src/pages/StatsPage.tsx) 实时统计并展示真实达成进度。

### F8. 静态调试断点暂停 & 冗余配置项收口（已完成）
- **实现**：[DebugUnderstandPane.tsx](../src/components/DebugUnderstandPane.tsx) 自动播放静态帧时若下一帧命中已启用的 `breakpoints`，自动暂停并弹出「命中断点 Lxx」状态条；彻底移除未消费的死字段 `autoSave` 与 `brandSubtitle`，保持 `AppConfig`、`WorkspacePreferences` 与 UI 100% 一致。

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
