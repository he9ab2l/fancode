# 架构与接口契约

## 1. 目录职责分层

```text
server/
├── index.mjs                  # 零依赖 Node.js 22 本地 HTTP 服务（127.0.0.1:3456，/api/health /api/execute /api/ai/chat）
├── runner.mjs                 # 安全 C/C++ 多文件联编与超时隔离沙箱执行器（execFile 参数数组 + 标志白名单）
└── runner.test.ts             # 真实 g++ 编译、多文件联编、TLE 与 HTTP/CORS 集成测试

src/
├── types/
│   └── domain.ts              # 纯领域 TypeScript 类型定义（含 StudySession / CodeTemplate 等）
├── core/                      # 平台配置与模块元数据（无 React 耦合）
│   ├── modules.ts             # 13 个模块元信息注册表 (MODULE_REGISTRY)
│   ├── config.ts              # AppConfig、WCAG AA 动态对比度推导引擎、applyConfigToDom
│   ├── config.test.ts         # 模块锁定、导航排序、DOM 映射与配置导入导出测试
│   ├── index-html.test.ts     # 校验 index.html 首屏注入与 ACCENT_PRESETS 一致
│   ├── theme-css.test.ts      # 校验浅/深色/浮层 WCAG AA 对比度与 Tailwind v4 字号 length: 前缀守卫
│   └── theme-tokens.test.tsx  # 校验首屏脚本、动态对比度、StoreProvider 主题隔离与 cn() 合并
├── stores/
│   └── useConfigStore.ts      # Zustand + persist 配置仓库（键名 fancode-config-v1）
├── services/                  # 编译执行、语法预检与 AI 接口层
│   ├── types.ts               # ExecuteRequest（含 files/entryFile）/ ExecuteResponse / AiAssist* / BackendHealth
│   ├── syntax.ts              # 词法感知 C/C++ 静态语法检查（忽略注释与字符串内括号）
│   ├── execution.ts           # resolveCompilerCommand / checkBackendHealth / executeCode
│   ├── ai.ts                  # parseRawProblemText / runAiAssist（支持 AbortSignal 与本地代理转发）
│   └── *.test.ts              # syntax / execution / ai 单元测试
├── lib/                       # 业务状态引擎与基础设施
│   ├── store/
│   │   ├── types.ts           # PersistedState（含 templates/studySessions）/ RunResult / StoreActions
│   │   ├── persistence.ts     # 存储键、默认状态、全字段自愈 repairPersistedState、序列化
│   │   └── createWorkspaceStore.ts # Zustand vanilla store 引擎（原子 ID、多文件运行与全实体 CRUD）
│   ├── store.tsx              # StoreProvider、细粒度 useStoreSelector / useStoreShallow 与兼容 useStore
│   ├── monaco-loader.ts       # 按需加载 Monaco 核心与 cpp / markdown 定义
│   ├── templates.ts           # 4 份内置可复用 C++ 算法代码模板（作为用户自定义模板种子）
│   ├── data.ts                # 初始题目、笔记与任务种子数据
│   ├── state-ops.ts           # 纯函数：stampId、nextProblemId、nextTestCaseId、类型守卫
│   ├── theme.ts               # 纯主题类型与解析/轮换辅助函数
│   └── utils.ts               # cn() 类名合并工具
├── components/
│   ├── ui/                    # 基础控件（Button/Input/Textarea/Badge/Switch/Select/Tabs/UnderlineTabBar/Dialog/ConfirmDialog/DropdownMenu/Tooltip/SegmentedControl/EmptyState/sliding-indicator）
│   ├── workspace/             # 编码台拆分子模块（WorkspaceLeftRail / WorkspaceBottomDock）
│   ├── problems/              # 题库拆分子模块（ProblemModals）
│   ├── AppShell.tsx           # 路由级持久化侧栏外壳（ShellDepthContext 防嵌套、垂直滑块指示条、Fixed-wide/narrow/Fluid 栅格）
│   ├── ErrorBoundary.tsx      # 全局与局部紧凑异常恢复边界
│   ├── CodeEditor.tsx         # Monaco 编辑器与 DiffEditor（含加载失败重试）
│   ├── DebugUnderstandPane.tsx # 调试帧回放（命中断点自动暂停）、变量/调用栈/断点与 AI 走查（带竞态取消）
│   ├── ExcalidrawBoard.tsx    # Excalidraw 懒加载画板、revision 快照回滚与卸载刷盘
│   ├── MarkdownView.tsx       # react-markdown + GFM + KaTeX（样式随组件按需加载）
│   ├── CommandPalette.tsx     # ⌘K 命令面板（缓存 Fuse 检索）
│   ├── QuickCapture.tsx       # ⌘J 四合一快速新建弹窗
│   ├── ModuleGuard.tsx        # 模块停用守卫
│   └── PageHeader.tsx         # 统一页头
├── pages/                     # 9 个懒加载路由页面（由 App.tsx PersistentShellLayout 承载并空闲预取）
└── styles/
    └── index.css              # Tailwind v4、Atlassian Design System 全套语义 Token、4 层海拔与 Monaco 样式
```

## 2. 状态管理与性能优化设计

系统将「平台外观与模块配置」与「学习业务存档」彻底分离，并均采用细粒度订阅机制：

1. **配置仓库（`useConfigStore`，键名 `fancode-config-v1`）**
   - 作为主题、强调色、圆角、密度、学习目标、编辑器参数、编译/AI 接口与模块开关的**唯一事实来源**（旧 `fancode-theme` 双写已彻底移除）。
   - `applyConfigToDom` 根据相对亮度动态推导 `--accent`、`--accent-ink`（相对当前表面 >= 4.6:1）、`--on-accent`（`#ffffff` 或 `#000000`，>= 4.58:1）、`--code-size`/`--code-lh`、`[data-radius]` 与 `[data-density]`。
   - `index.html` 的 `<head>` 同步脚本使用完全一致的算法在首屏渲染前注入变量，消除主题闪烁，并由 `theme-tokens.test.tsx` 与 `index-html.test.ts` 自动化校验。
2. **业务状态引擎（`src/lib/store/`，键名 `fancode-state-v2`）**
   - `StoreProvider` 为每次挂载创建独立的 Zustand vanilla store 实例，通过 `useStoreSelector` / `useStoreShallow` 隔离高频编辑与无关页面重渲染。
   - 通过单调递增的 `persistedRevision` 触发 `250ms` 防抖落盘，并在 `pagehide` / `visibilitychange` 时即时刷盘。
   - `repairPersistedState` 校验 `ProblemEntry` 全部字段，并为旧存档自动补齐 `templates` 与 `studySessions`。
3. **壳层持久挂载与重资源按需拆分**
   - `src/App.tsx` 通过 `PersistentShellLayout` 在路由切换期间保持侧栏不卸载，并利用空闲回调预取常用页面分包。
   - 全部 9 个页面路由均 `React.lazy` 懒加载；`CommandPalette` 与 `QuickCapture` 仅打开时挂载；`katex.min.css` 随 `MarkdownView` 按需加载；`monaco-loader.ts` 仅引入核心、`cpp` 与 `markdown`；`ExcalidrawBoard` 按需加载。

## 3. 后端执行与 AI 服务契约

### 3.1 本地编译运行服务（`server/` & `src/services/execution.ts`）

运行 `npm run server` 启动默认监听 `http://127.0.0.1:3456` 的零依赖 Node.js 服务，并在「设置 → 后端执行与 AI 接口」切换为「后端 API」（内置超时：健康检查 5s，执行 15s）：

- **健康检查**：`GET {apiBaseUrl}/api/health`
  - 探测本机 `g++` / `clang++` 与 `gdb` / `lldb-dap`，返回 `BackendHealth`。
- **多文件编译运行**：`POST {apiBaseUrl}/api/execute`
  - 请求体 `ExecuteRequest`：`problemId`、`code`、`entryFile?`、`files?`（`Array<{ path, content }>`）、`language`、`compiler`、`flags`、`timeLimitMs`、`memLimitMb`、`stdin`、`cases`、`singleCaseId?`。
  - 服务端校验相对路径防穿越、标志白名单过滤、在隔离临时目录内通过 `execFile` 参数数组联编并逐例执行，超时强制 `SIGKILL` 并清理临时目录，返回 `verified: true` 的 `ExecuteResponse`。
- **离线诚实预检**：`local-browser` 模式调用 `checkCppSyntax` 静态检查，用例一律标为 `skipped`、`verified: false`、`passed: 0`，不计入通过率与完成状态。

### 3.2 AI 代码分析接口（`src/services/ai.ts` & `POST /api/ai/chat`）

- 支持四类限定任务：`walkthrough`、`diagnose`、`complexity`、`parse-problem`。
- 支持两种在线模式：
  1. **本地服务代理（推荐）**：开启 `useLocalProxy` 后请求 `{localApiBaseUrl}/api/ai/chat`，服务端优先使用环境变量 `OPENAI_API_KEY` 转发，绕开浏览器 CORS 且前端不存明文密钥；
  2. **浏览器直连**：配置 `baseUrl`、`model` 与 `apiKey` 直连 `{baseUrl}/chat/completions`（导出配置时自动剥离 `apiKey`）。
- 均支持外部 `AbortSignal` 取消与 30s 超时；离线或未配置时自动回退本地规则分析。
