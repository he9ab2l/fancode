# fancode

个人算法学习与代码工作台（Modular Algorithm & Code Workbench）。面向日常 C / C++ 刷题与算法推演，把读题、Monaco 编码、Excalidraw 思维画板、执行轨迹理解、知识笔记与真实复盘统计收拢在克制统一的桌面工作流中。

- 仓库：`https://github.com/he9ab2l/fancode`
- 主干开发分支：`dev`
- 设计原则：`Minimalism · Precision · Clarity · Functional · Refined · Consistency`

## 核心特性

- **模块化可调节架构**：通过 [模块注册表](src/core/modules.ts) 与持久化配置仓库 `useConfigStore`（存储键 `fancode-config-v1`），在「设置」中按关键词实时检索配置、启停 13 个功能模块、拖拽或按钮调整导航顺序，并导入/导出配置 JSON。
- **外观与编辑器实时定制**：支持浅色 / 深色 / 跟随系统、6 套强调色预设（含自定义 HEX）、3 档圆角（`sharp` / `balanced` / `soft`）、2 档密度（`compact` / `comfortable`）、代码字号 / 行高 / 行号 / 折叠以及品牌标题与默认入口页调节。
- **聚焦型工作台（`/workspace/:id`）**：基于 `@monaco-editor/react` + 本地 Vite Worker 打包的 C/C++ 编辑器（自定义合并 `ResizeObserver` 防拖拽掉帧、支持断点槽位、语法检查标记、内联目录建文件、自定义代码模板、版本快照与 `DiffEditor` 对照）；按需展开底部用例抽屉、`Excalidraw` 思维画板、结构化调试轨迹与离线/接口 AI 走查。
- **真实统计与自愈本地持久化**：基于当前题目与真实运行记录（`RunHistoryItem`）汇总进度、来源分布、练习深度与刷题记录，零伪造曲线；业务数据存储于 `localStorage` 键 `fancode-state-v2`，支持 250ms 防抖写入、`pagehide` 刷新保底、脏数据自愈修复与全量 JSON 备份恢复。
- **丝滑交互与低延迟动效**：侧边栏支持 `58px–300px` 全程 1:1 连续拖拽收起/展开（图标零位移、文字线性淡入淡出），导航栏与标签页均带 GPU 滑动指示器，快捷键按操作系统自动显示 `Ctrl+`（Windows/Linux）或 `⌘`（macOS）。
- **前后端与 AI 解耦契约**：执行入口（`src/services/execution.ts`）与代码诊断入口（`src/services/ai.ts`）均面向标准化接口设计，当前开箱即用本地静态预检/离线分析模式（预检不执行用例、不伪造通过率），可一键切换连接后端执行服务或 OpenAI 兼容模型接口。

## 技术栈

| 领域 | 选用开源方案 | 说明 |
| --- | --- | --- |
| 框架与路由 | React 18 · TypeScript 5.7 · Vite 6 · React Router 6 | 严格模式、`noUnusedLocals`、分包打包 |
| 样式与控件 | Tailwind CSS v4 · Radix UI · `lucide-react` · CVA | 克制中性表面、GPU 滑动指示器、无毛玻璃/重阴影 |
| 状态与配置 | Zustand (`persist`) + React Context (`fancode-state-v2`) | 配置与业务数据分离存储、独立导入导出 |
| 代码编辑与对比 | `monaco-editor` + `@monaco-editor/react` | 自定义浅/深主题、防抖布局观测、`DiffEditor`、纯文本测试兜底 |
| 思维画板 | `@excalidraw/excalidraw` | 懒加载分包、JSON 场景快照与恢复 |
| 笔记与公式 | `react-markdown` · `remark-gfm` · `remark-math` · `rehype-katex` | GFM 表格与 KaTeX 数学公式渲染 |
| 命令与检索 | `cmdk` + `fuse.js` | `Ctrl+K` / `⌘K` 全局命令面板与模糊检索（关闭时零订阅） |
| 数据图表 | 轻量原生 SVG / CSS 图表 | 零额外图表运行时开销，覆盖完成环形、难度/来源分布与近期活跃柱图 |
| 测试验证 | Vitest 2 · jsdom · `fast-check` | 状态机不变量、主题对比度、持久化防抖与页面冒烟测试 |

## 文档体系

| 文档 | 内容说明 |
| --- | --- |
| [产品功能与边界说明](docs/PRODUCT.md) | 全部路由、13 个模块清单、交互规则与明确裁减项 |
| [架构与接口契约](docs/ARCHITECTURE.md) | 目录分层、配置系统、持久化模型、`executeCode` / `runAiAssist` 契约 |
| [视觉与交互规范](docs/UI.md) | 无硬边框外壳 + 圆角浮层布局、CSS Token、字号密度、禁用清单 |
| [开发、测试与扩展指南](docs/DEVELOPMENT.md) | 脚本命令、Vitest 用例、打包分包策略、扩展新模块与已知边界 |

## 快速开始

```bash
npm install --include=dev
npm run dev       # 启动本地开发服务：http://127.0.0.1:5180/
npm test          # 运行 Vitest 单元测试与冒烟测试
npm run build     # TypeScript 类型检查 + Vite 生产构建
npm run preview   # 本地预览构建产物：http://127.0.0.1:5181/
```

## 默认快捷键

| 快捷键 | 动作 |
| --- | --- |
| `⌘ / Ctrl + K` | 打开全局命令面板（跳转页面、题目、笔记或触发指令） |
| `⌘ / Ctrl + J` | 打开快速新建弹窗（笔记 / 任务 / 题目文件 / 画板） |
| `⌘ / Ctrl + B` | 展开 / 收起编码台左侧题面与文件栏 |
| `⌘ / Ctrl + S` | 保存当前源码文件版本快照（编码台内） |
| `⌘ / Ctrl + Enter` | 运行当前题目测试用例（编码台内） |
