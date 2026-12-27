# 开发、测试与扩展指南

## 1. 环境与常用命令

- **Node.js**：建议使用 Node 22+。
- **常用脚本**：

```bash
npm install --include=dev   # 安装运行时与开发测试依赖
npm run dev                 # http://127.0.0.1:5180/ 启动 Vite HMR 开发服务
npm run server              # http://127.0.0.1:3456/ 启动本地 C/C++ 编译运行与 AI 代理服务
npm test                    # 运行全部 Vitest 单元测试、服务端测试与全路由集成测试
npm run build               # 执行 tsc -b 严格类型检查并生成 dist/ 生产包
npm run preview             # http://127.0.0.1:5181/ 本地预览 dist/ 构建产物
```

> 若在受限网络或不同镜像源环境安装依赖，可使用 `npm ci --replace-registry-host=always --include=dev`。

## 2. 构建分包与性能策略

项目集成了 Monaco Editor、Excalidraw、Recharts 与 KaTeX，核心优化措施如下：

1. **按需加载 Monaco ESM（`src/lib/monaco-loader.ts`）**：跳过全量 `monaco-editor` 入口（含 70+ 语言与 TS/HTML/CSS/JSON 语言服务），只引入 `editor.api`、核心编辑/Diff 能力以及 `cpp` / `markdown` 语言定义，显著降低编辑器包体。
2. **壳层持久挂载与重资源延迟加载**：
   - `App.tsx` 通过 `PersistentShellLayout` 保持侧栏跨路由不卸载并空闲预取路由分包；
   - 全部 9 个页面路由通过 `React.lazy` 分包；
   - `CommandPalette`（`cmdk` + `fuse.js`）与 `QuickCapture` 在 `AppShell` 中仅于打开时懒加载挂载；
   - `katex/dist/katex.min.css` 仅在 `MarkdownView` 渲染时加载，不再拖慢首屏入口；
   - `ExcalidrawBoard` 仅在点击「画板」后加载，并保留其内部按需语言/图形子分包。
3. **Vite 分块（`vite.config.ts`）**：`react`、`radix`、`monaco`、`charts`、`markdown`、`search` 按职责拆包，业务页面迭代不影响基础依赖缓存。
4. **细粒度状态订阅**：基于 `zustand/vanilla` 的 `useStoreSelector` / `useStoreShallow` 与 `useConfigStore` selector 组合，隔离高频编辑输入与壳层/无关组件重渲染；各列表页缓存 `Fuse` 搜索实例。

## 3. 测试体系

基于 **Vitest 2 + jsdom + Node 环境 + fast-check**（入口配置在 `src/test-setup.ts`；测试环境下 Monaco 与 Excalidraw 自动降级为可测轻量控件）。

现有 **15 个测试文件，共 82 条测试用例**：

| 测试文件 | 验证重点 |
| --- | --- |
| `src/core/config.test.ts` (5) | 默认配置、锁定模块不可禁用、导航排序与隐藏、DOM 变量同步、导出脱敏与导入保底密钥 |
| `src/core/index-html.test.ts` (1) | `index.html` 首屏注入的强调色预设与 `ACCENT_PRESETS` 一致 |
| `src/core/theme-css.test.ts` (4) | 浅/深色/浮层表面 WCAG AA >= 4.5:1 对比度校验与全站 TSX `text-[length:var(--text-*)]` 静态守卫 |
| `src/core/theme-tokens.test.tsx` (5) | 首屏脚本同步、任意预设/自定义强调色对比度校验、`StoreProvider` 主题隔离与 `cn()` 合并回归 |
| `src/lib/state-ops.test.ts` (9) | 单调 `stampId`、题目/用例 ID 递增不复用、基于 `fast-check` 的随机不变量测试 |
| `src/lib/store.test.ts` (9) | `repairPersistedState` 残缺/脏数据自愈修复与 `loadInitialState` 往返等价 |
| `src/lib/store.actions.test.ts` (8) | 题目/文件/跨目录移动/用例/解法/题单/模板/专注时长/演草室快照 CRUD 及多文件后端负载校验 |
| `src/lib/store.persistence.test.tsx` (3) | 连续编辑 250ms 防抖合写、`pagehide` 即时刷盘与导入 JSON 自愈流程 |
| `src/lib/store.run.test.tsx` (2) | 本地预检只写 `skipped` 不改完成状态；后端不可用时报错入面板且不写历史 |
| `src/services/syntax.test.ts` (4) | 词法感知 C/C++ 预检忽略字符串/注释内括号、检测未闭合符号与 `.size()` 告警 |
| `src/services/execution.test.ts` (5) | 编译器命令归一化（防 `gcc++`/`g++++`）、本地预检不伪造通过、`api-server` 与健康检查 |
| `src/services/ai.test.ts` (4) | `parseRawProblemText` 题面解析、离线 4 类任务、直连 `openai-compatible` 与本地代理 `/api/ai/chat` |
| `src/App.test.tsx` (7) | 全部 9 个页面路由、子标签页与路由驱动切换、模块开关与 `ModuleGuard` 拦截、旧路由重定向 |
| `src/App.interactions.test.tsx` (8) | 端到端交互流：落地页预览、概览任务、命令面板/快速新建懒挂载、编码台预检/画板/计时器/断点自动暂停、演草室运行、模板 CRUD 与设置页深色对比度 |
| `server/runner.test.ts` (8) | 真实 `g++` 单文件与多文件 `#include` 联编、编译报错诊断、死循环超时 TLE、标志白名单、HTTP 端到端与 CORS 校验 |

> 修改代码后请按顺序执行 `npx tsc -b`、`npm test` 与 `npm run build`（`tsconfig.json` 开启了 `strict`、`noUnusedLocals` 与 `noUnusedParameters`）。

## 4. 常见扩展方式

### 4.1 新增可配置功能模块

1. 在 `src/core/modules.ts` 添加 `ModuleId` 与 `MODULE_REGISTRY` 元信息；
2. 若为独立路由页面，在 `src/App.tsx` 懒加载注册并在页面外层包裹 `<ModuleGuard moduleId="...">`；
3. 若为局部功能，用 `useConfigStore((s) => isModuleEnabled(s.config, 'your-module-id'))` 控制显隐；
4. 若为 `nav` 模块，同时在 `src/components/AppShell.tsx` 的 `MODULE_ICONS` 中补充图标。

### 4.2 启动与使用本地 C++ 编译与 AI 代理服务

直接运行 `npm run server`（可选传入 `PORT=3456` 与 `OPENAI_API_KEY=...` 环境变量），随后在「设置 → 后端执行与 AI 接口」切换为「后端 API」并点击「检测连接」即可：

- `GET /api/health` → `{ ok: true, statusText, compilers, debugger }`
- `POST /api/execute` → 接收 `ExecuteRequest`（支持单文件与多文件树联编），返回 `ExecuteResponse`
- `POST /api/ai/chat` → 可选本地转发至 OpenAI 兼容模型接口（隐藏浏览器侧 API Key 并规避 CORS）
