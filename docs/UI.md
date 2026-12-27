# 视觉、排版与动效规范

> 本文件为 [DESIGN.md](../DESIGN.md)（Atlassian Design System 唯一设计体系主规范）的精简速查版。每次修改或新建前端页面前，必须先阅读 [DESIGN.md](../DESIGN.md) 并调用 `fancode-design-system` Skill。

## 1. 核心设计原则（Atlassian Design System）

1. **三类标准页面栅格**：
   - `Full-wide`（`100%` 撑满主画布，`.fc-grid-wide`）：概览、题库、知识库、统计、工作空间列表；
   - `Fixed-narrow`（`920px`，`.fc-grid-narrow`）：设置与线性表单页；
   - `Fluid`（`AppShell flush`）：编码台、演草室与白板全屏工作区。
2. **8px 基准 / 4px 子网格间距，少分隔线**：关联内容收紧（标签与说明隔 `4px`），区块之间放宽（`24–32px`）；禁止随意写死非标像素高度或间距。
3. **4 层扁平海拔，杜绝卡片套盒**：仅使用 `--surface-sunken`（`--bg`）、`--surface-default`（`--surface`）、`--surface-raised`（`--surface-2`）与 `--surface-overlay` 四层表面；标准页面在桌面端收入单个 `12px` 圆角 `--surface` 容器内，内部不再叠套第二层带边框卡片。
4. **单区单主按钮与克制视觉**：同一操作区域最多保留一个实心强调按钮；全站统一 `lucide-react` 单线图标，禁用 Emoji 图标与毛玻璃遮罩（`backdrop-blur`）。

## 2. 色彩与 WCAG AA 对比度 Token（`src/styles/index.css`）

### 2.1 四层表面与中性文字色阶

| Token | 浅色模式 | 深色模式 | 用途 |
| --- | --- | --- | --- |
| `--surface-sunken` / `--bg` | `#f5f6f8` | `#0b0c0e` | 外层壳画布、轻背景信息块、代码块底色 |
| `--surface-default` / `--surface` | `#ffffff` | `#121316` | 主工作表面、Monaco 与 Excalidraw 画布底色 |
| `--surface-raised` / `--surface-2` | `#f0f1f4` | `#1b1d23` | 选中项、悬停态、分段控件轨道 |
| `--surface-overlay` | `#ffffff` | `#22252d` | 弹窗、下拉菜单与弹出面板（深色提亮区分层级） |
| `--surface-3` | `#e4e6eb` | `#272a32` | 强悬停、开关关闭轨道、图表未完成柱 |
| `--ink` | `#101216` | `#f4f5f7` | 主标题与核心正文 |
| `--ink-2` | `#3a3d46` | `#d0d2da` | 次级正文、代码预览与图表图例文本 |
| `--muted` | `#5c606d` | `#9a9da8` | 辅助说明与标签（浅/深色均满足 WCAG AA） |
| `--faint` | `#6d717e` | `#8b8f9c` | 快捷键提示、行号、弱辅助信息（在 `--surface-overlay` 上亦 >= 4.5:1） |

### 2.2 动态 WCAG AA 强调色引擎（`src/core/config.ts` & `index.html`）

- 6 套预设（`emerald`、`graphite`、`cobalt`、`indigo`、`amber`、`rose`）及任意自定义 HEX 均通过 `resolveOnAccent`（`#ffffff` vs `#000000`，任意色相下对比度 >= 4.58:1）与 `resolveAccentInk`（自动混色直至相对当前表面 >= 4.6:1）动态计算，由 `theme-tokens.test.tsx` 与 `theme-css.test.ts` 自动守护。

## 3. 排版字阶、控件高度与圆角/密度档位

- **字体栈**：`Inter Variable` + 系统中文无衬线 + `JetBrains Mono Variable`（正文字重 `--font-weight-body: 430`）。
- **4px 网格字阶（Tailwind v4 显式长度前缀）**：
  - 统一使用 `text-[length:var(--text-micro)]`（11px/16px）、`text-[length:var(--text-xs)]`（12px/16px）、`text-[length:var(--text-sm)]`（13px/20px）、`text-[length:var(--text-base)]`（14px/20px）、`text-[length:var(--text-md)]`（16px/24px）、`text-[length:var(--text-lg)]`（20px/28px）、`text-[length:var(--text-xl)]`（24px/32px）、`text-[length:var(--text-display)]`。
  - **严格禁止省略 `length:` 前缀**（Tailwind v4 会将无前缀的 CSS 变量 `text-[...]` 编译为 `color:`）；由 `theme-css.test.ts` 静态扫描守卫。
  - Markdown 正文（`.fc-prose`）限定行宽 `min(65ch, 42ic)`；所有数字、编号、计时器、用例比与快捷键使用 `.num`（`tabular-nums`）。
- **标准控件高度**：严格采用 `h-7 (28px)` / `h-8 (32px)` / `h-9 (36px)` / `h-10 (40px)`，同一工具栏相邻控件保持一致高度。
- **圆角档位（`[data-radius]`）**：`sharp`（`2/2/4/6/8px`）、`balanced`（ADS 默认：`2/4/6/8/12px`）、`soft`（`4/6/8/12/16px`）。
- **密度档位（`[data-density]`）**：`compact`（紧凑）与 `comfortable`（舒适）通过 `--density-shell-px/py`、`--density-section-gap`、`--density-row-py` 驱动全局留白节奏。

## 4. 动效、编辑反馈与可访问性

- **动效曲线与节奏**：统一使用 `--m-ease: cubic-bezier(0.22, 1, 0.36, 1)` 与 GPU 滑动指示条（`sliding-indicator.tsx`），仅过渡显式属性，严禁 `transition-all`；弹层遵守「开 180–200ms、关 120ms」，保留 `prefers-reduced-motion` 降级。
- **Monaco 断点与调试视觉**：`.fc-bp-glyph`（实心红点）、`.fc-bp-glyph.is-disabled`（空心灰环）、`.fc-debug-active-line`（执行高亮行）与 `.fc-debug-glyph`（行首箭头）。
- **可访问性**：保留 `:focus-visible` 焦点环；表单控件配 `htmlFor` 或 `aria-label`；弹窗必含 `<DialogDescription>`；危险删除与重置统一经 `ConfirmDialog` 确认；分栏与底部抽屉分隔条支持鼠标拖拽与键盘方向键调宽/调高。

## 5. 文案守则

- 直接陈述动作与事实，不在按钮或链接后机械附加 `→`，不堆砌营销词，不暴露内部开发术语或参考产品名。
- 错误状态必须用语义错误色（`--bad`）与明确修复说明呈现，不混用绿色成功提示。
