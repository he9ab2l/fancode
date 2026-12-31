# fancode

极简 **Winc 桌面风格**的个人云端 IDE 与编程学习工作台。

面向桌面浏览器随时随地写代码、刷算法、做笔记与画图推演，用克制的双浮岛界面、原汁原味 Winc 夜航/晴昼低眩光配色与异步 IndexedDB 大容量存储，把注意力 100% 还给代码与思考。

## 核心特性

- **Winc 三层浮岛桌面外壳**：`frame` 静谧底色 + `6px` 浮岛留白，侧栏与主工作区共享同色 `card` 表面，单行 `40px` 轻胶囊标签栏、`26px` 底部状态栏，告别传统多页面网站感。
- **原汁原味 Winc 配色体系**：深色「Winc 夜航」（`#15171C / #1B1E24 / #23272E`）与浅色「Winc 晴昼」（`#E9EBEF / #FBFBFC / #FFFFFF`），正文 ≥ 7:1（WCAG AAA）对比度，Monaco 编辑器同步采用 Winc OKLCH 均衡语法色。
- **侧栏 4 分段统一工作区**：
  - **文件**：多语言项目与文件夹（C/C++、Python、TypeScript/JavaScript、Go、Rust、Java、Shell、SQL、Markdown 等）。
  - **题库**：算法题筛选、错题/复习状态、**AI 粘贴文本一键拆解建题**，点开即呈「题面 | 代码」双栏。
  - **笔记**：Markdown + KaTeX 公式（支持源码/分栏/预览 3 态切换）、Excalidraw 思维白板、一键插入代码模板。
  - **统计**：基于真实题目与运行记录的 12 周活跃热力图与今日待复习队列（无伪造数据）。
- **按需呼出的克制抽屉**：底部运行/用例/诊断抽屉与右侧 AI 助手默认收起，快捷键随叫随到；`⌘K` 全局命令面板一键跳转与新建。
- **大容量异步存储与安全后端**：工作区数据异步存入 IndexedDB（支持 JSON 导入导出，预留云端同步抽象层）；配套本地运行与 AI 代理后端（`server/`）内置随机 Bearer Token 鉴权、Origin/Host 校验与 SSRF 防护。

## 快速开始

```bash
npm install --include=dev
npm run dev       # 前端开发服务：http://127.0.0.1:5180/
node server/index.mjs  # 可选：启动本地编译运行与 AI 代理服务（终端会打印访问令牌）
npm test          # 运行 Vitest 全量测试
npm run build     # TypeScript 类型检查 + Vite 生产构建
```

## 常用快捷键

| 快捷键 | 动作 |
| --- | --- |
| `⌘ / Ctrl + K` | 打开全局命令面板 |
| `⌘ / Ctrl + B` | 展开 / 收起左侧浮岛 |
| `⌘ / Ctrl + Enter` | 运行当前代码 / 测试用例 |
| `⌘ / Ctrl + I` | 切换右侧 AI 助手 |
| `⌘ / Ctrl + ,` | 打开极简设置 |
