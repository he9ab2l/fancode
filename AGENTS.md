# fancode 工程与界面协作守则

本文件约束日常迭代与 AI 代理修改本仓库时的统一标准，避免回退到冗杂代码或模板化界面。

## 1. 界面、排版与交互

- **先读规范再改界面**：每次新建或修改前端页面、布局或 UI 组件前，**必须先阅读根目录 [DESIGN.md](DESIGN.md) 并调用 `fancode-design-system` Skill**；完成后必须在浏览器中实际渲染并截图检查桌面/移动端对齐、留白、视觉层级与对比度，发现问题立即自动修正。
- **唯一设计体系与 Token 纪律**：全站唯一采用 Atlassian Design System 体系（`Fixed-wide 1232px` / `Fixed-narrow 800px` / `Fluid` 三类栅格、8px 基准 / 4px 子网格间距、4 层扁平海拔与 4px 对齐字阶）。严禁随意写死非标字号（如 `11.5px`/`12.5px`/`13.5px`/`21px`）、非标圆角（`rounded-[12px]` 等）或非标控件高度，统一使用 `src/styles/index.css` 中的语义 Design Tokens。
- **少分隔线、多亲密间距**：关联文字收紧（如标签与说明 `4px`），区块间拉开（`24–32px`）。不要在标准页面内部再叠套第二层带边框卡片。
- **单区单主按钮**：同一操作区域只保留一个实心强调按钮；多选项/筛选使用 `SegmentedControl`、`Select` 或 `UnderlineTabBar`。
- **克制徽章与图标**：列表行不堆叠多枚边框胶囊；全站统一 `lucide-react` 单线图标，禁止 Emoji 图标与毛玻璃遮罩。
- **排版纪律**：标题启用 `text-wrap: balance` 与负字距，长正文控制在 `min(65ch, 42ic)`，所有数值/编号/时间加 `.num`（`tabular-nums`）。
- **动效纪律**：仅过渡显式属性，禁用 `transition: all`；弹层遵守“开 180–200ms、关 120ms”的 `var(--m-ease)` 节奏，并保留 `prefers-reduced-motion` 降级。
- **可访问性**：不移除未替代的 `:focus-visible` 焦点环；表单控件必须配 `<label htmlFor>` 或 `aria-label`；弹窗必含 `<DialogDescription>`；删除/重置等破坏性操作统一经 `ConfirmDialog` 确认。

## 2. 文案与诚实边界

- 使用直接、平实的中文界面文案，不堆砌营销形容词，不在链接后机械附加 `→`，不暴露内部开发术语或参考产品名。
- **绝不伪造判题结果**：无真实编译后端时，静态预检结果必须保持 `verified: false`、用例标为 `skipped`，不计入通过率与题目完成状态。
- 错误状态必须用语义错误色与明确修复指引呈现，不混用绿色成功提示。

## 3. 架构与性能底线

- 配置与业务数据严格分库：`useConfigStore`（`fancode-config-v1`）唯一负责外观与模块开关；`src/lib/store/`（`fancode-state-v2`）负责学习存档。
- 新增页面与重组件优先使用 `useStoreSelector` / `useStoreShallow` 与 `useConfigStore` selector，避免订阅整个 store 引发大范围重渲染。
- 禁止全量 `import('monaco-editor')` 或在 `src/main.tsx` 急切引入 `katex.min.css`；新增重依赖必须按需懒加载并用 `ErrorBoundary` 兜底。
- 所有改动交付前须通过 `npx tsc -b`、`npm test` 与 `npm run build`。
