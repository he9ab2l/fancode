# 架构与接口契约

## 1. 目录职责分层

```text
src/
├── types/
│   └── domain.ts              # 纯领域 TypeScript 类型定义（与运行时种子数据完全解耦）
├── core/                      # 平台配置与模块元数据（无 React 耦合）
│   ├── modules.ts             # 13 个模块元信息注册表 (MODULE_REGISTRY)
│   ├── config.ts              # AppConfig、6 组对比度校准强调色预设、applyConfigToDom
│   ├── config.test.ts         # 模块锁定、导航排序、DOM 映射与配置导入导出测试
│   └── index-html.test.ts     # 校验 index.html 首屏注入与 ACCENT_PRESETS 完全一致
├── stores/
│   └── useConfigStore.ts      # Zustand + persist 配置仓库（键名 fancode-config-v1）
├── services/                  # 编译执行、语法预检与 AI 接口层
│   ├── types.ts               # ExecuteRequest / ExecuteResponse / AiAssist* / BackendHealth
│   ├── syntax.ts              # 词法感知 C/C++ 静态语法检查（忽略注释与字符串内括号）
│   ├── execution.ts           # resolveCompilerCommand / checkBackendHealth / executeCode
│   ├── ai.ts                  # parseRawProblemText / runAiAssist（支持 AbortSignal 与超时）
│   └── *.test.ts              # syntax / execution / ai 单元测试
├── lib/                       # 业务状态引擎与基础设施
│   ├── store/
│   │   ├── types.ts           # PersistedState / RunResult / StoreActions / WorkspaceStoreState
│   │   ├── persistence.ts     # 存储键、默认状态、全字段自愈 repairPersistedState、序列化
│   │   └── createWorkspaceStore.ts # Zustand vanilla store 引擎（原子 ID、不可变更新）
│   ├── store.tsx              # StoreProvider、细粒度 useStoreSelector / useStoreShallow 与兼容 useStore
│   ├── monaco-loader.ts       # 按需加载 Monaco 核心与 cpp / markdown 定义
│   ├── templates.ts           # 4 份可复用 C++ 算法代码模板
│   ├── data.ts                # 初始题目、笔记与任务种子数据（重导出 types/domain 与 templates）
│   ├── state-ops.ts           # 纯函数：stampId、nextProblemId、nextTestCaseId、类型守卫
│   ├── theme.ts               # 纯主题类型与解析/轮换辅助函数（不直接写 DOM）
│   └── utils.ts               # cn() 类名合并工具
├── components/
│   ├── ui/                    # 基础控件（Button/Input/Textarea/Badge/Switch/Select/Tabs/UnderlineTabBar/Dialog/ConfirmDialog/DropdownMenu/Tooltip/SegmentedControl/EmptyState）
│   ├── workspace/             # 编码台拆分子模块（WorkspaceLeftRail / WorkspaceBottomDock）
│   ├── problems/              # 题库拆分子模块（ProblemModals）
│   ├── AppShell.tsx           # 无硬边框导航外壳、移动端双行顶栏、懒挂载命令面板与快速新建
│   ├── ErrorBoundary.tsx      # 全局与局部紧凑异常恢复边界
│   ├── CodeEditor.tsx         # Monaco 编辑器与 DiffEditor（含加载失败重试）
│   ├── DebugUnderstandPane.tsx # 调试帧回放、变量/调用栈/断点与 AI 走查（带竞态取消）
│   ├── ExcalidrawBoard.tsx    # Excalidraw 懒加载画板、revision 快照回滚与卸载刷盘
│   ├── MarkdownView.tsx       # react-markdown + GFM + KaTeX（样式随组件按需加载）
│   ├── CommandPalette.tsx     # ⌘K 命令面板（缓存 Fuse 检索）
│   ├── QuickCapture.tsx       # ⌘J 四合一快速新建弹窗
│   ├── ModuleGuard.tsx        # 模块停用守卫
│   └── PageHeader.tsx         # 统一页头
├── pages/                     # 9 个懒加载路由页面
└── styles/
    └── index.css              # Tailwind v4、浅/深色 Token、排版字阶、密度变量、动效与 Monaco 样式
```

## 2. 状态管理与性能优化设计

系统将「平台外观与模块配置」与「学习业务存档」彻底分离，并均采用细粒度订阅机制：

1. **配置仓库（`useConfigStore`，键名 `fancode-config-v1`）**
   - 作为主题、强调色、圆角、密度、编辑器参数与模块开关的**唯一事实来源**（旧 `StoreProvider` 中的双份主题写入与监听已彻底移除）。
   - 仅当视觉相关字段变更时才触发 `applyConfigToDom`，并同步更新 `--accent`、`--accent-ink`（浅/深色独立满足 WCAG AA 对比度）、`--on-accent`、`[data-radius]` 与 `[data-density]`。
   - `index.html` 的 `<head>` 同步脚本在首屏渲染前注入相同预设，避免主题闪烁，并由 `index-html.test.ts` 自动化校验防脱节。
2. **业务状态引擎（`src/lib/store/`，键名 `fancode-state-v2`）**
   - `StoreProvider` 为每次挂载创建独立的 Zustand vanilla store 实例（保证测试环境零状态污染），通过 `useStoreSelector` / `useStoreShallow` 让组件只订阅实际使用的字段，彻底避免代码编辑敲键触发 `AppShell` 或无关页面重渲染。
   - 通过单调递增的 `persistedRevision` 触发 `250ms` 防抖落盘（忽略 `saving` / `lastRun` 等瞬态字段），并在挂载期单次注册 `pagehide` / `visibilitychange` 监听器读取最新快照立即刷盘。
   - `repairPersistedState` 校验 `ProblemEntry` 全部 14 个数组字段、标量字段与 `aiSummary`，补齐最低可渲染结构（至少 1 个文件、1 条用例、1 块画板），清理无效 `recentIds` 并对重复题目 ID 重编号。
3. **重资源按需拆分**
   - 全部 9 个页面路由均 `React.lazy` 懒加载；`CommandPalette`（含 `cmdk` + `fuse.js`）与 `QuickCapture` 仅在打开时挂载；`katex.min.css` 随 `MarkdownView` 按需加载；`monaco-loader.ts` 仅引入编辑器核心、`cpp` 与 `markdown` 语法定义；`ExcalidrawBoard` 仅在用户开启画板时加载且保留其内部动态语言/字体分包。

## 3. 后端执行与 AI 服务契约

### 3.1 编译运行服务（`src/services/execution.ts`）

在「设置 → 后端执行与 AI 接口」切换为 `api-server` 并填写地址（默认 `http://127.0.0.1:3456`）后，前端按以下 HTTP 契约通信（内置 `AbortController` 超时：健康检查 5s，执行 15s）：

- **健康检查**：`GET {apiBaseUrl}/api/health`
  - 返回 `BackendHealth`：`{ ok: boolean, statusText: string, compilers?: string[], debugger?: string | null }`
- **编译运行**：`POST {apiBaseUrl}/api/execute`
  - 请求体 `ExecuteRequest`：`problemId`、`code`、`language`、`compiler`、`flags`、`timeLimitMs`、`memLimitMb`、`stdin`、`cases`、`singleCaseId?`。
  - 响应体 `ExecuteResponse`：经 `normalizeBackendExecuteResponse` 运行时校验，`verified: true` 表示由真实编译沙箱产生。

未配置服务端（`local-browser` 模式）时，调用 `checkCppSyntax` 执行词法感知的静态预检（忽略注释与字符串字面量内的括号）：语法通过则返回 `verified: false`、`passed: 0`、用例全部 `skipped`，`store` 据此不计入通过率、不推进题目完成状态。

### 3.2 AI 代码分析接口（`src/services/ai.ts`）

- 支持四类限定任务：`walkthrough`、`diagnose`、`complexity`、`parse-problem`。
- 配置 `provider: 'openai-compatible'`、`baseUrl`、`model` 与 `apiKey` 后，向 `{baseUrl}/chat/completions` 发送结构化上下文提示词（支持外部 `AbortSignal` 取消与 30s 超时）；`apiKey` 仅保存在本机 `localStorage`，导出配置时自动剥离。
- 未配置 Key 时自动回退本地规则分析（含 `parseRawProblemText` 题面拆解与 `checkCppSyntax` 诊断）。
