# fancode

个人算法练习工作站（纯前端原型）。把读题、编码、画板推演、调试回放与复盘统计放在同一套界面里，数据保存在浏览器本地。

- 仓库：`https://github.com/he9ab2l/fancode`
- 技术栈：React 18 · TypeScript · Vite 6 · React Router 6 · 自研控件（`src/components/ui.tsx`）· Inter Variable

## 页面

| 路由 | 功能 |
| --- | --- |
| `/` | 产品介绍：工作流说明、浅/深色界面预览、页面入口与原型边界 |
| `/overview` | 概览：继续上次练习、核心指标、近一年活跃热力图、学习计划、待办与复习队列 |
| `/workspace` | 工作空间列表：搜索、收藏/需复习筛选、难度排序、新建与删除 |
| `/workspace/:id` | 编码台：文件树与多标签编辑器、题面与复杂度记录、版本快照、用例/输出/诊断/stdin/编译配置，右侧可切换画板、调试与代码辅助 |
| `/problems` · `/problems/:slug` | 题库与题目详情：题单、筛选与收藏、行内编辑、多解法、手动/智能拆解/Markdown 导入、题面全文搜索 |
| `/lists` · `/lists/:name` | 题单：集合索引、完成进度、题单内工作空间列表 |
| `/knowledge` | 知识库总览：分类卡片、模板入口、最近笔记 |
| `/notes` · `/notes/:id` | 笔记：分类与标签检索、新建/编辑/删除、代码片段插入编码台、题目与画板关联 |
| `/templates` | 模板库：快速输入输出、并查集、二分、BFS 队列等代码片段 |
| `/stats` · `/stats/skills` · `/stats/review` · `/stats/history` | 统计：总览与热力图、算法/数据结构覆盖、复习队列、完成趋势与操作历史 |
| `/manage` | 管理：工作空间状态、题单维护、标签统计 |
| `/settings` | 设置：主题与字号、保存策略、学习目标、JSON 备份恢复、快捷键 |
| `/playground` | 演草室：独立多文件、分组、标签拖拽、行级对照 Diff、版本保存 |

全局：`⌘K` 命令面板、`⌘J` 快速记录、`⌘B` 切换编码台左栏、`⌘Enter` 运行、浅/深色主题、JSON 全量备份与恢复（存储键 `fancode-state-v2`）、移动端底部导航。

## 文档

- `docs/design-system.md`：视觉规范（Quiet Precision：配色、布局、组件、字体、图标、动效、禁止项、验收）
- `docs/features.md`：功能清单与代码位置
- `docs/page-design.md`：信息架构、路由与各页要点
- `docs/known-issues.md`：已知问题与待决策

## 本地运行

```bash
npm install --include=dev
npm run dev       # http://127.0.0.1:5180/
npm test          # vitest run
npm run build     # tsc -b && vite build
npm run preview   # http://127.0.0.1:5181/
```

## 原型边界

- 运行、编译结果、调试帧与 Trace 均为本地模拟，未接入真实 g++/clang、沙箱或调试器。
- 代码辅助基于本地规则与题目内置摘要，不调用模型服务。
- 智能拆解是文本启发式解析，不保证复杂题面的结构准确。
- 无账号、后端与跨设备同步；数据仅存于当前浏览器的 localStorage，可通过设置导出/导入 JSON。
- 编辑器是带高亮与折叠的轻量实现，不是 Monaco/语言服务器。
