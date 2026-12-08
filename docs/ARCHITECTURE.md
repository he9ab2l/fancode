# 架构与接口契约

## 1. 目录职责分层

```text
src/
├── core/                  # 纯 TypeScript 配置模型、模块注册表与 DOM 主题同步（无 React 耦合）
│   ├── modules.ts         # 13 个模块的元信息与分类注册表 (MODULE_REGISTRY)
│   ├── config.ts          # AppConfig 结构、6 组强调色预设、applyConfigToDom
│   └── config.test.ts     # 配置默认、模块锁定与导航排序单元测试
├── stores/
│   └── useConfigStore.ts  # Zustand + persist 配置仓库（键名 fancode-config-v1，含导航拖拽排序 reorderNavModule）
├── services/              # 与后端编译器 / AI 模型通信的独立接口层
│   ├── types.ts           # ExecuteRequest / ExecuteResponse / AiAssist* / BackendHealth
│   ├── execution.ts       # checkBackendHealth / executeCode（含本地预检兜底）
│   ├── ai.ts              # runAiAssist（OpenAI 兼容接口 + 离线规则分析兜底）
│   └── execution.test.ts  # 服务契约与静态检查单元测试
├── lib/                   # 业务状态与工具库
│   ├── data.ts            # 领域类型定义与初始题目/笔记/任务/代码模板种子数据
│   ├── state-ops.ts       # 纯函数：ID 生成、不可变操作与安全类型断言
│   ├── store.tsx          # React Context 业务状态容器（键名 fancode-state-v2，memo 化 context 与模板持久化）
│   └── utils.ts           # cn()、平台快捷键格式化 formatShortcut() 与 prefersReducedMotion()
├── components/
│   ├── ui/                # 统一基础控件（Button/Badge/Input/Select/Switch/Tabs/Dialog/DropdownMenu/Tooltip/SegmentedControl/useSlidingIndicator）
│   ├── ErrorBoundary.tsx  # 路由级错误兜底与骨架加载态
│   ├── AppShell.tsx       # 1:1 连续拖拽收起/展开侧栏、纵向滑动高亮、移动端抽屉、全局快捷键挂载
│   ├── CodeEditor.tsx     # Monaco Editor + Vite 本地 Worker + 防抖 ResizeObserver + CodeDiffViewer
│   ├── DebugUnderstandPane.tsx # 调试帧回放、变量/断点检查与 AI 四段式诊断
│   ├── ExcalidrawBoard.tsx# Excalidraw 懒加载画板、快照管理与深色视图适配
│   ├── MarkdownView.tsx   # react-markdown + GFM + KaTeX 渲染器（memo 化）
│   ├── CommandPalette.tsx # cmdk 全局命令与模糊检索（关闭态零订阅）
│   ├── QuickCapture.tsx   # Ctrl+J / ⌘J 四模式快速创建弹窗（关闭态零订阅）
│   ├── ModuleGuard.tsx    # 模块开关守卫
│   └── PageHeader.tsx     # 标准页头与横向滑动下划线标签栏
├── pages/                 # 各业务路由页面（Landing/Overview/WorkspaceList/Workspace/Problems/Notes/Playground/Stats/Settings）
└── styles/
    └── index.css          # Tailwind v4 入口、浅/深色 CSS 变量、圆角与密度档位
```

## 2. 模块化与可配置系统

系统刻意将「平台与外观配置」和「题库/笔记业务存档」拆为两套独立存储，保证切换界面风格或导入模块方案时不会污染学习记录：

1. **模块注册（`src/core/modules.ts`）**
   - `ModuleId` 枚举覆盖 7 个路由页面、4 个工作台工具和 2 个全局辅助入口。
   - `nav` 类模块由 `getOrderedNavModules(config)` 动态过滤并排序后渲染至侧栏。
   - 任何高耦合功能均用 `<ModuleGuard moduleId="...">` 或 `isModuleEnabled(config, id)` 保护。
2. **动态外观引擎（`src/core/config.ts` -> `applyConfigToDom`）**
   - 修改 `themeMode`、`accentPreset`、`customAccentHex`、`radius`、`density`、`codeFontSize`、`codeLineHeight` 后，即时同步以下 DOM 属性与 CSS 变量：
     - `document.documentElement.dataset.theme`（`light` | `dark`）与 `.dark` class
     - `dataset.radius`（`sharp` | `balanced` | `soft`）与 `dataset.density`（`compact` | `comfortable`）
     - `--accent`、`--accent-ink`、`--on-accent`（`--accent-ink` 按模式向黑/白混合至 ≥4.6:1；`--on-accent` 在白/黑中取对比度更高者，保证按钮文字 ≥4.5:1）
     - `--code-size`、`--code-lh`
   - 在 `index.html` 的 `<head>` 同步脚本读取 `fancode-config-v1`（唯一真源）并在首屏渲染前完成主题、强调色与几何标记注入，避免页面首帧闪烁。
3. **预设强调色（`ACCENT_PRESETS`）**
   - `emerald`（翡翠绿 `#10a37f`）、`graphite`（极简石墨 `#18181b` / `#e4e4e7`）、`cobalt`（精密钴蓝）、`indigo`（克制靛蓝）、`amber`（暖琥珀）、`rose`（深玫红），以及任意 6 位 HEX `custom`。

## 3. 业务状态与自愈持久化

- 存储容器：`src/lib/store.tsx`，使用 `localStorage` 键名 `fancode-state-v2`。Context value 经 `useMemo` 稳定化，避免无关状态更新触发大树重渲染。
- 写入策略：编辑代码、笔记、画板场景、代码模板与任务时采用 `250ms` 防抖序列化，并在 `pagehide` / `visibilitychange` 时经 `stateRef` 强制 flush（监听器仅挂载一次），防止快速关闭标签页丢数据。
- 状态修复（`repairPersistedState`）：加载本地存档或执行 JSON 导入时，校验数组结构、补全缺失字段（含 `templates` 默认种子）、过滤脏记录并确保每题至少保留一个文件（空 `main.cpp`）、一个占位用例与一块空画板，并把 `activeFileId` / `activeBoardId` 校正到实际存在的条目。
- 版本与运行：编码台与演草室均支持手动/快捷键（`Ctrl+S` / `⌘S`）写入不可变源码快照，运行记录写入 `ProblemEntry.runHistory` 并持久化 `isoDate`。

## 4. 前后端与 AI 服务契约

### 4.1 后端执行服务（`src/services/execution.ts`）

在「设置 → 后端执行与 AI 接口」切换为 `api-server` 并填写地址（默认 `http://127.0.0.1:3456`）后，前端按以下 HTTP 契约通信：

- **健康检查**：`GET {apiBaseUrl}/api/health`
  - 返回 `BackendHealth`：`{ ok: boolean, statusText: string, compilers?: string[], debugger?: string | null }`
- **编译运行**：`POST {apiBaseUrl}/api/execute`
  - 请求体 `ExecuteRequest`：包含 `problemId`、`code`、`language`（如 `C++20`）、`compiler`、`flags`、`timeLimitMs`、`memLimitMb`、`stdin`、`cases`、`singleCaseId?`。
  - 响应体 `ExecuteResponse`：包含 `mode`（`'api-server' | 'local-preview'`）、`verified`、`compileOk`、`compileCommand`、`diagnostics`、`stdout`、`stderr`、`passed`、`total`、`ms`、`mem`、`caseResults` 与 `notice`。`verified: false` 表示用例未被真实执行。

未配置服务端（`local-browser` 模式）时，`executeCode` 只跑词法与括号配对等静态检查：语法通过则返回 `verified: false`、`passed: 0`，每条用例 `status: 'skipped'`、`actual: '—'`。store 据此把运行记录标为 `skipped`，不写通过率、不把题目置为「已完成」，运行面板明确提示未执行用例。

### 4.2 AI 诊断接口（`src/services/ai.ts`）

- 任务类型 `AiTaskKind` 严格限定为 `'walkthrough' | 'diagnose' | 'complexity' | 'parse-problem'`。
- 在配置中提供 `provider: 'openai-compatible'`、`baseUrl`、`model` 与 `apiKey` 时，向 `{baseUrl}/chat/completions` 发送结构化上下文提示词（包含题面、源码、光标行、最近 stderr 及失败样例）。
- 未配置 Key 时自动退回 `offline-heuristic` 模式，结合静态代码扫描与题目内置要点返回纯分析结果。
