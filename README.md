# fancode

面向 C / C++ 刷题与算法推演的个人代码工作台。把读题、编码、手绘白板、调试轨迹回放、公式笔记与训练统计收拢在简洁克制的本地桌面界面中，数据保存在浏览器本地，可按需接入后端编译服务与 OpenAI 兼容模型接口。

- 仓库：`https://github.com/he9ab2l/fancode`
- 设计与文案基准：参考 `cuvii.dev` 界面排版原则（内紧外松亲密间距、光学字重与舒适行宽）与 `taste-skill` 反模板设计/文案规范。

## 核心能力

- **模块化可调工作台**：通过 [模块注册表](src/core/modules.ts) 与持久化配置仓库 `useConfigStore`（`fancode-config-v1`），在「设置」中随时启停 13 个模块（`workspace` 与 `settings` 为必选锁定模块）、调整侧栏顺序、导出/导入不含密钥的配置文件。
- **外观与编辑器定制**：支持浅色 / 深色 / 跟随系统、6 套对比度校准强调色（含自定义 HEX）、3 档圆角（锐利 / 均衡 / 柔和）、2 档真实生效的界面密度（紧凑 / 舒适），以及代码字号、行高、行号与折叠开关。
- **三栏可折叠编码台（`/workspace/:id`）**：基于按需裁剪的本地 Monaco ESM（仅加载编辑器核心与 C/C++ / Markdown 语言定义），支持断点槽位与调试行高亮、版本快照与并排 Diff 对比、可拖拽/键盘调高的底部运行抽屉，以及按需展开的 `Excalidraw` 画板与调试轨迹 / AI 走查面板。
- **演草室、题库、知识库与统计**：自由草稿区支持多文件、分组、并排对比与快照恢复；题库支持检索、题单、批量管理、多解法存档与文本拆解录入；知识库支持 Markdown + KaTeX 公式编辑预览与常用模板；统计页基于当前题库与时间倒序的运行记录实时汇总，不包含模拟图表。
- **前后端解耦与诚实边界**：未接入编译后端时，[execution.ts](src/services/execution.ts) 仅执行词法感知的 C/C++ 静态语法预检，不执行用例、不伪造通过率、不推进题目完成状态；配置后端服务或 OpenAI 兼容接口后，自动切换为真实判题与在线逐行走查。

## 技术栈

| 领域 | 方案 | 说明 |
| --- | --- | --- |
| 框架与路由 | React 18 · TypeScript 5.7 · Vite 6 · React Router 6 | 严格模式、路由级懒加载、全局/局部 `ErrorBoundary` |
| 样式与控件 | Tailwind CSS v4 · Radix UI · `lucide-react` · CVA | 中性无边框外壳、无毛玻璃、校准动效曲线与焦点环 |
| 状态与存储 | Zustand (`useConfigStore` + 细粒度 `createWorkspaceStore`) | 配置与业务数据隔离、细粒度 Selector、250ms 防抖与 `pagehide` 落盘 |
| 编码与对比 | `monaco-editor` + `@monaco-editor/react` | 本地 Worker、按需加载 `cpp`/`markdown`、`DiffEditor` |
| 思维画板 | `@excalidraw/excalidraw` | 点击时懒加载、按画板 `revision` 恢复快照、卸载自动刷盘 |
| 笔记与检索 | `react-markdown` · `remark-gfm` · `remark-math` · `rehype-katex` · `cmdk` · `fuse.js` | KaTeX 样式按需随笔记加载；命令面板打开时懒挂载 |
| 图表与测试 | `recharts` · Vitest 2 · jsdom · `fast-check` | 12 个测试文件、57 条用例覆盖状态机、服务层、全部 9 个页面与端到端交互 |

## 文档导航

| 文档 | 说明 |
| --- | --- |
| [产品功能与边界](docs/PRODUCT.md) | 全部路由、13 个模块清单、交互规则与明确不做的边界 |
| [架构与接口契约](docs/ARCHITECTURE.md) | 目录分层、Zustand 状态引擎、持久化修复、`executeCode` / `runAiAssist` 契约 |
| [视觉、排版与动效规范](docs/UI.md) | 表面色彩、Cuvii 排版字阶与行宽、密度 Token、`taste-skill` 动效与文案守则 |
| [开发、测试与扩展指南](docs/DEVELOPMENT.md) | 常用脚本、分包与性能优化、Vitest 测试清单、模块与后端扩展方式 |
| [功能开发路线](docs/ROADMAP.md) | 尚未开发或待闭环的功能清单、分阶段方案设计与交付验收标准 |
| [协作守则](AGENTS.md) | 供开发者与 AI 代理共同遵循的 UI、文案、架构与验收清单 |

## 快速开始

```bash
npm install --include=dev
npm run dev       # 本地开发服务：http://127.0.0.1:5180/
npm test          # 运行 Vitest 单元测试与全路由冒烟测试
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
| `⌘ / Ctrl + Enter` | 运行当前题目测试用例（编码台内） |
