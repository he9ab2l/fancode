# fancode

面向 C / C++ 刷题与算法推演的个人代码工作台。把读题、编码、手绘白板、调试轨迹回放、公式笔记与训练统计收拢在简洁克制的本地桌面界面中，数据保存在浏览器本地，可按需接入后端编译服务与 OpenAI 兼容模型接口。

- 仓库：`https://github.com/he9ab2l/fancode`
- 设计规范：全站采用 **Atlassian Design System** 统一设计体系，详见根目录 [DESIGN.md](DESIGN.md) 与内置前端设计检查 Skill（`.agents/skills/fancode-design-system/SKILL.md`）。

## 核心能力

- **模块化可调工作台**：通过 [模块注册表](src/core/modules.ts) 与持久化配置仓库 `useConfigStore`（`fancode-config-v1`），在「设置」中随时启停 13 个模块（`workspace` 与 `settings` 为必选锁定模块）、调整侧栏顺序、设定每日/每周专注与题量目标、导出/导入不含密钥的配置文件。
- **外观与编辑器定制**：支持浅色 / 深色 / 跟随系统、6 套动态 WCAG AA 对比度推导强调色（含任意自定义 HEX）、3 档圆角（锐利 / 均衡 / 柔和）、2 档真实生效的界面密度（紧凑 / 舒适），以及代码字号、行高、行号与折叠开关。
- **三栏可拖拽编码台（`/workspace/:id`）**：基于按需裁剪的本地 Monaco ESM，支持多文件与目录移动、自定义代码模板插入、专注学习计时器、断点槽位与命中自动暂停、版本快照与 Diff 对比、可就地编辑样例的底部抽屉，以及按需展开的 `Excalidraw` 画板与调试轨迹 / AI 走查面板。
- **演草室、题库、知识库与统计**：演草室支持多文件、分组、独立编译运行与可折叠输出/标准输入/诊断抽屉；题库支持检索、题单增删改与归属切换、多解法编辑存档、批量管理与文本拆解录入；知识库支持 Markdown + KaTeX 笔记与自定义模板 CRUD；统计页基于真实题库、专注时长与运行记录汇总，不包含模拟图表。
- **本地编译后端与诚实边界**：内置零依赖 Node.js 编译服务 `server/`（`npm run server`，监听 `127.0.0.1:3456`），支持真实 `g++`/`clang++` 多文件联编、超时隔离与本地 AI 代理转发（`POST /api/ai/chat`）；未接入后端时，[execution.ts](src/services/execution.ts) 仅做词法感知静态预检，用例标为 `skipped`，绝不伪造通过率。

## 技术栈

| 领域 | 方案 | 说明 |
| --- | --- | --- |
| 框架与路由 | React 18 · TypeScript 5.7 · Vite 6 · React Router 6 | 严格模式、持久化侧栏壳层、路由级懒加载与 `ErrorBoundary` |
| 样式与控件 | Tailwind CSS v4 · Radix UI · `lucide-react` · CVA | Atlassian Design System 语义 Token、4 层扁平海拔、GPU 滑动指示条与 WCAG AA 自动对比度 |
| 状态与存储 | Zustand (`useConfigStore` + 细粒度 `createWorkspaceStore`) | 配置与业务数据隔离、细粒度 Selector、250ms 防抖与 `pagehide` 落盘 |
| 编码与对比 | `monaco-editor` + `@monaco-editor/react` | 本地 Worker、按需加载 `cpp`/`markdown`、`DiffEditor` |
| 思维画板 | `@excalidraw/excalidraw` | 点击时懒加载、按画板 `revision` 恢复快照、卸载自动刷盘 |
| 笔记与检索 | `react-markdown` · `remark-gfm` · `remark-math` · `rehype-katex` · `cmdk` · `fuse.js` | KaTeX 样式按需随笔记加载；命令面板打开时懒挂载 |
| 本地后端与测试 | Node.js 22 原生 `http` · `recharts` · Vitest 2 · jsdom · `fast-check` | 15 个测试文件、82 条用例覆盖状态机、设计 Token、本地编译服务、全部 9 个页面与端到端交互 |

## 文档导航

| 文档 | 说明 |
| --- | --- |
| [设计体系与 Token 规范](DESIGN.md) | 6 套官方规范选型结论、Atlassian 栅格/间距/字阶/海拔/断点与完整 Design Tokens |
| [产品功能与边界](docs/PRODUCT.md) | 全部路由、13 个模块清单、交互规则与明确不做的边界 |
| [架构与接口契约](docs/ARCHITECTURE.md) | 前后端目录分层、Zustand 状态引擎、持久化修复、`executeCode` / `/api/ai/chat` 契约 |
| [视觉、排版与动效规范](docs/UI.md) | 表面色彩、4px 字阶与 `length:` 规则、密度 Token、动效与文案守则 |
| [开发、测试与扩展指南](docs/DEVELOPMENT.md) | 常用脚本、分包与性能优化、82 条 Vitest 测试清单与扩展方式 |
| [功能开发路线](docs/ROADMAP.md) | Phase 1–2（F1–F8）已完成记录与 Phase 3–4（F9–F15）待开发规划 |
| [协作守则](AGENTS.md) | 供开发者与 AI 代理共同遵循的 UI、视觉自检、文案、架构与验收清单 |

## 快速开始

```bash
npm install --include=dev
npm run dev       # 本地前端开发服务：http://127.0.0.1:5180/
npm run server    # 可选：启动本地 C/C++ 编译运行与 AI 代理服务（http://127.0.0.1:3456/）
npm test          # 运行 15 个测试文件 / 82 条 Vitest 用例
npm run build     # TypeScript 类型检查 + Vite 生产构建
npm run preview   # 本地预览生产产物：http://127.0.0.1:5181/
```

## 默认快捷键

| 快捷键 | 动作 |
| --- | --- |
| `⌘ / Ctrl + K` | 打开全局命令面板（搜索页面、题目、笔记或触发指令） |
| `⌘ / Ctrl + J` | 打开快速新建弹窗（笔记 / 学习任务 / 源码文件 / 画板） |
| `⌘ / Ctrl + B` | 展开或收起编码台左侧栏 |
| `⌘ / Ctrl + S` | 保存当前源码快照（编码台 / 演草室） |
| `⌘ / Ctrl + Enter` | 运行当前代码（编码台 / 演草室） |
