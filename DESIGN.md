# fancode 设计体系规范（DESIGN.md）

> 本文档是 **fancode** 前端视觉、布局、排版与交互的**唯一权威设计规范**。所有新建或修改页面的设计与实现，必须先阅读本文档并调用 `fancode-design-system` Skill，严格使用本文定义的 Design Tokens，**禁止随意书写零散的间距、圆角、字号、阴影与组件尺寸**。

---

## 1. 六大官方设计体系对比与选型结论

结合 **fancode** 的产品定位（个人 C/C++ 算法学习、代码编写、白板推演、知识沉淀与统计工作台）、目标用户（长时间专注读题、编码、调试与复盘的开发者/算法学习者）及技术栈（React 18 + TypeScript + Vite + Tailwind CSS v4 + Radix UI + Monaco + Excalidraw + Zustand），完整研读并评估以下六套官方设计规范：

| 设计体系 | 核心优势 | 与 fancode 的契合度与冲突点 | 评估结果 |
| --- | --- | --- | --- |
| **Apple Human Interface Guidelines** | 清晰的信息层级、渐进披露与阅读秩序 | 强依赖 macOS/iOS 原生控件与 Liquid Glass / 半透明材质，与本仓库「禁用毛玻璃、跨平台 Web 高密度工作台」原则直接冲突 | 不采用 |
| **Google Material Design 3** | 自适应窗口尺寸分级、动态色彩与明确层级 | M3 Expressive 偏向移动端情感化大圆角、35 种装饰形状及按钮悬停抬升阴影，信息密度偏低，不适合冷静克制的桌面 IDE | 不采用 |
| **Microsoft Fluent 2** | 4px 全局间距刻度、12 栏栅格与桌面生产力定位 | 视觉深度强依赖 Mica/Acrylic 亚克力材质与多层阴影体系（`shadow2`–`shadow64`），与扁平低噪表面约束存在冲突 | 不采用 |
| **IBM Carbon Design System** | 2x Grid（8px 最小单元）、生产型字阶与高密度数据表 | 零圆角大型企业控制台气质偏冷硬，16 栏 2x 断点（672/1056/1312/1584）与 Tailwind 标准断点不对齐 | 不采用 |
| **Atlassian Design System (ADS)** | 专为「代码 + 任务/题目 + 文档 + 白板」开发协作工作台打造；基于 **Inter Variable + JetBrains Mono**；**8px 基准（4px 子网格）**；**4 层扁平表面海拔模型（Sunken/Default/Raised/Overlay）**；`Fixed-wide / Fixed-narrow / Fluid` 三类栅格；语义 Token 与 `+2px` 焦点环规范 | **与 fancode 的产品形态、字体栈、Tailwind v4 + Radix 无头组件架构、扁平低噪美学 100% 同构** | **最终选定（唯一主体系）** |
| **Ant Design** | 中文 14px 基准阅读舒适、表格等宽数字与中后台组件丰富 | 面向强耦合 CSS-in-JS 的企业 ERP/CRUD 表单场景，24 栏与默认边框卡片容易导致视觉过重 | 不采用 |

### 选型决策

**fancode 唯一采用 Atlassian Design System (ADS) 作为核心设计体系**，并在不产生跨体系冲突的前提下融入面向中文技术阅读的 WCAG AA 自动化对比度保障与 CJK 行宽约束（`min(65ch, 42ic)`）。

---

## 2. 核心设计规则（源自 Atlassian Design System）

### 2.1 栅格布局系统（Grid System）

ADS 严格区分**外壳区域（侧边导航、顶部栏、浮动层）**与**主内容区（Main Content Area）**。栅格仅作用于主内容区，且**依据完整视口宽度（viewport width）切换断点**，不因侧栏折叠与否改变断点行为。

fancode 严格采用 ADS 定义的三类页面栅格模式：

| 栅格类型 | 最大宽度（含外边距） | 对应 CSS 类 / 容器 | 适用页面 |
| --- | --- | --- | --- |
| **Full-wide（默认）** | 撑满主画布（`100%`，由壳层左右留白 `24/32px` 控制） | `.fc-grid-wide`（`max-w-full`） | 概览（`/overview`）、题库与题单（`/problems`、`/lists`、`/manage`）、工作空间列表（`/workspace`）、知识库（`/notes`、`/templates`）、统计（`/stats`） |
| **Fixed-narrow（长文/表单）** | 内容区上限 `920px`（桌面左右边距各 `24/32px`） | `.fc-grid-narrow`（`max-w-[920px]`） | 设置页（`/settings`）、单栏表单页 |
| **Fluid（全宽工作台）** | 无上限（`100%` 撑满视口） | `AppShell flush` | 编码台 IDE（`/workspace/:id`）、演草室（`/playground`）、全屏 Excalidraw 画板 |

- **列数与栏间距**：桌面 `12` 列（gutter `16px` / `--space-200`）、平板 `6` 列（gutter `12px` / `--space-150`）、手机 `2` 列（gutter `12px` / `--space-150`）。
- **禁止溢出**：内容容器严格对齐列边界，严禁负边距破坏外边距或让元素溢入 gutter。

### 2.2 间距刻度（Spacing Scale）

严格采用 **8px 基准单元（`--space-100 = 8px`）+ 4px 子网格**。所有 `margin`、`padding`、`gap` 必须落入以下离散刻度，**严禁出现 `3px`、`5px`、`7px`、`9px`、`10px`、`11px`、`14px`、`18px`、`22px` 等刻度外硬编码数值**：

| Token | 基准倍率 | rem | px | Tailwind 对应 | 典型场景 |
| --- | --- | --- | --- | --- | --- |
| `--space-0` | `0x` | `0` | `0px` | `0` | 无间距 |
| `--space-025` | `0.25x` | `0.125rem` | `2px` | `0.5` | 微调内边距（Segmented 轨道内缝、紧凑徽章竖向垫片） |
| `--space-050` | `0.5x` | `0.25rem` | `4px` | `1` | 紧密关联元素（标签与说明文字、图标与角标、列表微缝） |
| `--space-075` | `0.75x` | `0.375rem` | `6px` | `1.5` | 图标与按钮文案间距、紧凑行间微缝 |
| `--space-100` | `1x` | `0.5rem` | `8px` | `2` | 按钮组间距、表单字段内缝、触发器与弹层间距、Flush 分栏外缝 |
| `--space-150` | `1.5x` | `0.75rem` | `12px` | `3` | 控件横向内边距、移动端栅格 Gutter、紧凑卡片内边距 |
| `--space-200` | `2x` | `1rem` | `16px` | `4` | 桌面端栅格 Gutter、移动端页面外边距、常规容器内边距 |
| `--space-250` | `2.5x` | `1.25rem` | `20px` | `5` | 弹窗内边距、中等区块内边距 |
| `--space-300` | `3x` | `1.5rem` | `24px` | `6` | 紧凑密度区块间距（Section Gap）、页头底距 |
| `--space-400` | `4x` | `2rem` | `32px` | `8` | 舒适密度区块间距、桌面端页面外边距 |
| `--space-500` | `5x` | `2.5rem` | `40px` | `10` | 大分区垂直呼吸间距 |
| `--space-600` | `6x` | `3rem` | `48px` | `12` | 落地页章节分隔、顶栏基准高度 |
| `--space-800` | `8x` | `4rem` | `64px` | `16` | 落地页 Hero 上下留白 |
| `--space-1000` | `10x` | `5rem` | `80px` | `20` | 落地页最大节奏间隔 |

### 2.3 组件对齐与尺寸规则（Component Alignment & Sizing）

1. **宏观对列、微观用 Token**：只有顶层内容容器（面板、表格、列表区、统计区）对齐 12 栏栅格；按钮、输入框、图标、徽章等细粒度控件**绝不强行对齐宏栅格列**，一律由父级 Flex/Grid 搭配 Space Tokens 管理间距。
2. **同行控件统一高度阶梯（严格 4px 倍数）**：
   - `--control-xs`: `28px`（`h-7`）— 工具栏微按钮、密集行内操作、迷你下拉框
   - `--control-sm`: `32px`（`h-8`）— **工作台默认控件高度**（`Button sm`、`Input`、`Select`、`SegmentedControl` 总高、侧栏导航行统一 `32px`，同行排布时垂直中线与上下边缘完全平齐！）
   - `--control-md`: `36px`（`h-9`）— 页头强调按钮、表单主提交按钮
   - `--control-lg`: `40px`（`h-10`）— 落地页主行动按钮、大型搜索框
3. **图文对齐**：图标居中对齐、正文一律左对齐；含数字统计或编号列时必须加 `.num`（`tabular-nums`）并右对齐或固定等宽列宽，消除列抖动。
4. **结构化基准尺寸（8px 网格）**：
   - 桌面侧栏默认展开宽度：`184px`（`23 × 8px`，支持 `156–280px` 拖拽调节，双击恢复默认）；折叠宽度：`56px`（`7 × 8px`）。
   - 工具栏 / 移动端顶栏首行高度：`44px`（带安全区）或 `48px`（`6 × 8px`）；编码台次级工具条高度：`40px`（`5 × 8px`）。
5. **焦点环几何规范（ADS Focus Ring）**：
   - 所有可交互元素保留 `:focus-visible`，统一 `2px solid var(--accent)`、`outline-offset: 2px`，使焦点环外轮廓圆角自然贴合组件本身圆角（`radius + 2px`）。

### 2.4 视觉层级（Typography, Color, Elevation）

#### 排版字阶（Typography — 4px 行高网格）

字体栈严格锁定为：
- **UI 正文**：`--font-sans`（`Inter Variable` → 系统中文无衬线）
- **代码与等宽数字**：`--font-mono`（`JetBrains Mono Variable` → 系统等宽）

禁止在页面中手写 `text-[11.5px]`、`text-[12.5px]`、`text-[13.5px]`、`text-[21px]` 等非标字号，一律使用以下离散字阶 Token：

| Token | 字号 | 行高（4px 对齐） | 字重 | 字距 | 用途 |
| --- | --- | --- | --- | --- | --- |
| `--text-micro` | `11px` | `16px` | `500` | `0.01em` | 快捷键 `<kbd>`、紧凑徽章、微型状态角标 |
| `--text-xs` | `12px` | `16px` | `400 / 500` | `0` | 辅助说明、时间戳、表头标签、次级控件文字 |
| `--text-sm` | `13px` | `20px` | `430 / 500` | `0` | 工作台默认控件、导航项、列表行主文本（紧凑密度正文） |
| `--text-base` | `14px` | `20px` | `430 / 500` | `0` | ADS 标准正文、Markdown 题面与笔记（行高 `1.7`）、舒适密度正文 |
| `--text-md` | `16px` | `24px` | `600` | `-0.015em` | 区块小标题（H2）、弹窗标题、详情副标题 |
| `--text-lg` | `20px` | `28px` | `600` | `-0.025em` | 标准页面主标题（`PageHeader` H1） |
| `--text-xl` | `24px` | `32px` | `600` | `-0.03em` | 统计 KPI 核心大数、专题引导标题 |
| `--text-display` | `clamp(2rem, 3.8vw, 2.75rem)` | `1.12` | `600` | `-0.035em` | 落地页 Hero 主标题 |

- 标题（`h1`–`h3`）强制 `text-wrap: balance`；段落（`p`）强制 `text-wrap: pretty`。
- 行内代码（`.fc-prose code`）光学缩放为 `0.86em`，防止等宽字体在正文中显得过粗。

#### 色彩与 WCAG AA 对比度（Color & Accessibility）

| 语义角色 | CSS Token | 浅色模式 | 深色模式 | 对比度约束 |
| --- | --- | --- | --- | --- |
| 沉降背景（Sunken） | `--surface-sunken` / `--bg` | `#f5f6f8` | `#0b0c0e` | 外层壳画布、信息槽、代码块底 |
| 默认表面（Default） | `--surface-default` / `--surface` | `#ffffff` | `#121316` | 主工作区、编辑器与画板底 |
| 抬升表面（Raised） | `--surface-raised` / `--surface-2` | `#f0f1f4` | `#1a1b20` | 选中态、悬停态、分段轨道、独立浮动栏 |
| 浮层表面（Overlay） | `--surface-overlay` | `#ffffff` | `#1f2128` | 弹窗、下拉菜单、命令面板、Tooltip（深色模式下更亮以表达海拔） |
| 强交互面 | `--surface-3` | `#e4e6eb` | `#262830` | 强悬停、开关底轨、图表底色 |
| 主文字 | `--ink` | `#101216` | `#f2f3f6` | AAA（> 13:1） |
| 次正文 | `--ink-2` | `#3a3d46` | `#d2d4dc` | AAA（> 9:1） |
| 辅助文字 | `--muted` | `#5c606d` | `#9ca0ad` | AA（>= 5.5:1） |
| 弱辅助文字 | `--faint` | `#6d717e` | `#8b8f9c` | AA（>= 4.6:1，自动测试兜底） |
| 发丝边框 | `--line` | `rgba(16, 18, 22, 0.09)` | `rgba(255, 255, 255, 0.09)` | 极轻结构线 |
| 交互边框 | `--line-2` | `rgba(16, 18, 22, 0.16)` | `rgba(255, 255, 255, 0.16)` | 控件悬停与引用线 |
| 成功语义 | `--ok` / `--ok-soft` | `#15803d` | `#22c55e` | 仅用于真实通过/完成态，AA >= 4.5:1 |
| 警告语义 | `--warn` / `--warn-soft` | `#a15206` | `#f59e0b` | 仅用于警示/中等难度，AA >= 4.5:1 |
| 错误语义 | `--bad` / `--bad-soft` | `#cf222e` | `#f87171` | 仅用于报错/危险操作，AA >= 4.5:1 |
| 信息语义 | `--info` / `--info-soft` | `#1d4ed8` | `#60a5fa` | 提示与静态预检说明，AA >= 4.5:1 |

- **强调色自动对比度引擎（`src/core/config.ts` + `index.html`）**：无论选择 6 套预设还是自定义 HEX，`resolveOnAccent` 自动比较白/黑对比度确保按钮文字 >= 4.58:1，`resolveAccentInk` 自动朝暗/亮方向混色直至与当前表面对比度 >= 4.6:1，且 `index.html` 首屏内联脚本与运行时共享完全一致的算法，由 `theme-tokens.test.tsx` 与 `theme-css.test.ts` 自动化守护。

#### 四层海拔与 Z-Index 体系（Elevation & Layering）

严禁滥用阴影或嵌套边框卡片，严格对应 ADS 四层海拔与 Z-Index 阶梯：

| 海拔层级 | 表面 Token | 阴影 Token | Z-Index Token | 典型组件 |
| --- | --- | --- | --- | --- |
| **0. Sunken** | `--surface-sunken`（`--bg`） | 无 | `0` | 应用外壳底布、内嵌信息井、代码块容器 |
| **1. Default** | `--surface-default`（`--surface`） | 无（必要时仅 `1px solid var(--line)`） | `0` | 标准页面主画布、平铺列表、平铺表单区 |
| **2. Raised** | `--surface-raised`（或 `--surface`） | `--shadow-raised`（极轻 1px+2px 阴影） | `--z-sticky (100)` / `--z-nav (200)` | 独立分栏工作台卡片、分段滑块激活项、吸顶工具条 |
| **3. Overlay** | `--surface-overlay` | `--shadow-overlay` | `--z-popover (400)` / `--z-backdrop (500)` / `--z-modal (510)` / `--z-tooltip (800)` | 下拉菜单、Select 弹层、Modal 弹窗、ConfirmDialog、CommandPalette、Tooltip |

### 2.5 圆角规范（Radius Scale）

基准档位 `balanced` 严格对齐 ADS 标准圆角（均为偶数 px），另提供 `sharp` 与 `soft` 两套按比例缩放的偏好档位：

| Token | `sharp` | `balanced`（默认，ADS 标准） | `soft` | 用途 |
| --- | --- | --- | --- | --- |
| `--radius-xs` | `2px` | `2px` | `4px` | 微型徽章、复选框、`<kbd>` |
| `--radius-sm` | `2px` | `4px` | `6px` | 紧凑按钮、标签、Tooltip、列表内嵌项 |
| `--radius-md` | `4px` | `6px` | `8px` | 按钮、输入框、选择框、导航项 |
| `--radius-lg` | `6px` | `8px` | `12px` | 页内容器、下拉菜单、局部面板 |
| `--radius-xl` | `8px` | `12px` | `16px` | 应用主画布、Modal 弹窗、大型工作台分栏 |
| `--radius-full` | `9999px` | `9999px` | `9999px` | 开关轨道、状态圆点、滚动条滑块 |

### 2.6 留白与视觉密度原则（Whitespace & Density）

1. **内紧外松（Proximity）**：同组关联元素用 `4px–8px`（`--space-050` / `--space-100`）；同区块内相邻卡片/行用 `12px–16px`（`--space-150` / `--space-200`）；不同逻辑区块之间用 `24px–32px`（`--density-section-gap`），以空间节奏代替水平分隔线。
2. **杜绝卡片套盒**：标准页面在桌面端已位于 `AppShell` 单个 `--radius-xl` 的 `--surface` 主画布内；页内分区优先使用留白 + 区块标题，或至多一层极轻 `--surface-sunken`（`bg-[var(--bg)]/70`）沉降底块，绝不再套第二层带阴影或重边框卡片。
3. **长文阅读行宽**：Markdown 题面、笔记正文与说明段落严格受控在 `max-width: min(65ch, 42ic)`，保证中英文混排每行 32–42 汉字 / 60–65 字符的最佳扫视舒适度。
4. **双档位真实密度（`[data-density]`）**：
   - `compact`（默认）：`--density-shell-px: 24px`、`--density-shell-py: 20px`、`--density-section-gap: 24px`、`--density-pad: 12px`、`--density-gap: 12px`、`--density-row-py: 8px`、`--ui-text-base: 13px`。
   - `comfortable`：`--density-shell-px: 32px`、`--density-shell-py: 28px`、`--density-section-gap: 32px`、`--density-pad: 16px`、`--density-gap: 16px`、`--density-row-py: 12px`、`--ui-text-base: 14px`。

### 2.7 响应式断点规则（Responsive Breakpoints）

以 ADS 视口分级为蓝本，与 Tailwind CSS v4 标准断点无损对齐：

| 设备等级 | 视口范围 | Tailwind 前缀 | 列数 | Gutter | 主区外边距 | 导航与工作台适配行为 |
| --- | --- | --- | --- | --- | --- | --- |
| **Mobile** | `320px – 639px` | 默认（`< sm`） | `2` | `12px` | `16px` | 顶部紧凑双行导航栏（或导航抽屉）；编码台/演草室切换为单栏分段视图（代码 / 文件 / 辅助）；所有网格自动收拢为 1–2 列，无横向滚动溢出 |
| **Tablet Small** | `640px – 767px` | `sm:` | `6` | `12px` | `16px` | KPI 与快捷卡片扩展为 2 列，弹窗宽度收敛至 `calc(100vw - 32px)` |
| **Tablet** | `768px – 1023px` | `md:` | `6` | `16px` | `24px` | 列表+详情可按需并排或保持上下流，保持顶部导航以释放水平编码空间 |
| **Desktop** | `1024px – 1279px` | `lg:` | `12` | `16px` | `24px / 32px` | 启用左侧固定导航栏（`224px` / 折叠 `56px`）与 `--radius-xl` 主画布容器；编码台展开三栏可拖拽分栏 |
| **Desktop Wide** | `1280px – 1535px` | `xl:` | `12` | `16px` | `32px` | 标准页面受 `Fixed-wide (1232px)` 居中约束，防止文本拉长失衡；编码台全宽扩展 |
| **Ultra-Wide** | `1536px+` | `2xl:` | `12` | `16px` | `32px` | 保持最大内容宽度约束，视觉焦点集中 |

### 2.8 动效规范（Motion）

- 统一缓动曲线：`--m-ease: cubic-bezier(0.22, 1, 0.36, 1)`，仅过渡显式属性（`background-color`、`border-color`、`color`、`transform`、`opacity`），**严禁 `transition: all`**。
- 节奏阶梯：按压 `--m-press: 100ms`；微交互悬停 `--m-in: 120ms`；弹层/滑块开启 `--m-state: 180ms`；弹窗开启 `--m-sheet: 200ms`；关闭一律快于开启 `--m-close: 120ms`。
- 全站尊重 `@media (prefers-reduced-motion: reduce)`。

---

## 3. 严禁违规清单（Anti-Drift Checklist）

每次开发或评审前端代码时，以下行为均视为**违规，必须立即修正**：

1. **禁止散落硬编码字号**：禁止新增 `text-[10.5px]`、`text-[11.5px]`、`text-[12.5px]`、`text-[13.5px]`、`text-[15px]`、`text-[21px]` 等任意字号；一律使用 Tailwind v4 显式长度前缀 `text-[length:var(--text-sm)]`（涵盖 `--text-micro` 至 `--text-xl`，严禁省略 `length:` 前缀，否则 Tailwind v4 会将其编译为 `color:`）或对应标准标尺。
2. **禁止散落硬编码圆角**：禁止 `rounded-[5px]`、`rounded-[7px]`、`rounded-[10px]`、`rounded-[12px]` 等写死像素；一律使用 `--radius-xs` 至 `--radius-full` 语义变量（如 `rounded-[var(--radius-md)]`）。
3. **禁止非标间距与组件高度**：禁止 `h-6.5`、`p-[11px]`、`gap-[13px]`、`pb-3.5` 等破坏 4px/8px 网格的值；控件高度严格取 `h-7 (28px)` / `h-8 (32px)` / `h-9 (36px)` / `h-10 (40px)`。
4. **禁止跨体系视觉混搭**：禁止毛玻璃（`backdrop-blur`）、重发光阴影、Emoji 充当图标、卡片内嵌套带边框卡片、同区出现多个主强调实心按钮。
5. **禁止 `transition-all`** 及未经 `ConfirmDialog` 确认的破坏性删除/重置操作。
6. **禁止绕过视觉渲染验证**：新建或大幅调整页面布局后，必须在真实浏览器中渲染检查**桌面端（1440×900）+ 移动端（390×844）**与**浅色 + 深色模式**的对齐、留白、对比度与横向溢出情况。
