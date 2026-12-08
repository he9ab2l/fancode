# 开发、测试与扩展指南

## 1. 环境与常用脚本

- **Node.js**：建议使用 Node 20+（项目已在 Node 26 + Windows 环境下验证所有测试与构建）。
- **常用命令**：

```bash
npm install --include=dev   # 安装依赖与 vitest / typescript 开发工具
npm run dev                 # http://127.0.0.1:5180/ 启动本地 Vite HMR 服务
npm test                    # 运行全部 Vitest 单元测试与页面集成测试
npm run build               # 执行 tsc -b 严格检查并生成 dist/ 生产包
npm run preview             # http://127.0.0.1:5181/ 预览 dist/ 产物
```

## 2. 打包分包策略（`vite.config.ts`）

项目集成 Monaco Editor、Excalidraw、KaTeX 等大型开源库，因此构建配置做了以下性能优化：

1. **手动分块（`manualChunks`）**：`react`、`monaco`、`excalidraw`、`markdown` 四组第三方库独立拆包，业务页面改版不影响核心大库浏览器缓存；统计页已改为零依赖原生 SVG/CSS 图表，避免冗余图表包体积。
2. **按需懒加载**：`ExcalidrawBoard` 使用动态组件加载；仅当用户在编码台主动点击「画板」按钮时才拉取对应 chunk。
3. **本地 Monaco Workers 与防抖布局**：`CodeEditor.tsx` 直接动态加载 `monaco-editor` 与 `monaco-editor/editor/editor.worker.js?worker`（不依赖外部 CDN），并关闭 `automaticLayout` 改用合并防抖 `ResizeObserver`，防止拖拽分栏时每帧重排卡顿。

## 3. 测试体系

使用 **Vitest + jsdom + fast-check**，入口预置在 `src/test-setup.ts`（提供稳定的 `localStorage`、窗口几何与滚动桩；Monaco 与 Excalidraw 在 `import.meta.env.MODE === 'test'` 下自动降级为可测控件）。

现有 10 个测试文件（共 45 条用例）：

| 测试文件 | 验证重点 |
| --- | --- |
| `src/core/config.test.ts` | 默认配置完整性、锁定模块不可禁用、导航按钮与拖拽排序（`reorderNavModule`）、CSS DOM 变量同步、导出不含 API Key |
| `src/core/index-html.test.ts` | 首屏 HTML 脚本结构与配置键名完整性检查 |
| `src/core/theme-tokens.test.tsx` | `index.html` 首屏脚本与 `config.ts` 逐项一致（主题/`.dark`/三个强调色 token/字号 token）、`StoreProvider` 不再二次写主题、各预设对比度 ≥4.5 |
| `src/core/theme-css.test.ts` | 直接解析 `index.css` 源文件，校验浅色 `--faint/--ok/--warn/--muted` ≥4.5 |
| `src/services/execution.test.ts` | 无后端时本地预检逻辑、语法标记报错、预检结果不伪造通过（`verified: false` + `skipped`） |
| `src/lib/state-ops.test.ts` | 纯函数 ID 自增与冲突防护、基于 `fast-check` 的随机边界性质检验 |
| `src/lib/store.test.ts` | 题目/笔记/任务/画板 CRUD、存档 JSON 损坏自愈修复 (`repairPersistedState`)、唯一题目防删 |
| `src/lib/store.run.test.tsx` | 本地预检只记 `skipped`、不改题目完成状态；执行服务异常落到运行面板且不写历史 |
| `src/lib/store.persistence.test.tsx` | 连续编辑 250ms 防抖合写与 `pagehide` 即时落盘保证 |
| `src/App.test.tsx` | 关键路由真实挂载渲染、旧路径与 `/stats/review` 重定向、`ModuleGuard` 停用拦截、设置页模块调节校验、题库 tab 随路由切换 |

> 修改代码后建议按顺序运行 `npm test` 与 `npm run build`（`tsc -b` 开启了 `strict`、`noUnusedLocals` 与 `noUnusedParameters`）。

## 4. 常见扩展方式

### 4.1 新增可配置功能模块

1. 在 `src/core/modules.ts` 添加 `ModuleId` 联合类型与 `MODULE_REGISTRY` 元信息定义。
2. 若为独立路由页面，在 `src/App.tsx` 挂载路由，并在页面最外层包裹 `<ModuleGuard moduleId="...">`。
3. 若为局部工具，在渲染前判断 `isModuleEnabled(config, 'your-module-id')`。
4. 系统会自动将其纳入 `/settings` 开关列表、`getOrderedNavModules`（若 `category === 'nav'`）以及 `fancode-config-v1` 导入导出合并逻辑。

### 4.2 接入真实本地 C++ 编译运行后端

前端已在 `src/services/execution.ts` 预留好标准接口调用：启动监听于 `http://127.0.0.1:3456`（或任意自定义端口）的服务端实现以下两个路由，然后在应用 `/settings` 切换运行模式为 `后端编译运行 (API)` 并点「检测连接」即可切换真实判题：

- `GET /api/health` -> 返回 `{ ok: true, statusText, compilers: ['clang++', 'g++'], debugger: 'lldb-dap' }`
- `POST /api/execute` -> 接收 `ExecuteRequest` 返回 `ExecuteResponse`

## 5. 已知边界与注意事项

- `deleteProblem` 在题库仅剩最后一题时静默不删除，保证工作区永远有可展示的默认实体。
- `repairPersistedState` 在检测到重复或缺失 ID 时会对题目重编号；极少数手工篡改的旧存档可能出现题目 ID 与笔记引用编号需要重新关联的情况。
- 毫秒级时间戳生成的临时 ID 仅用于交互创建；批量自动导入脚本应使用显式错开时间戳或 `stampId` / 递增序列。
