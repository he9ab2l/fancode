# fancode

个人算法练习工作站（纯前端原型）。把读题、编码、画板推演、调试回放与复盘统计放在同一套界面里，数据保存在浏览器本地。

- 仓库：`https://github.com/he9ab2l/fancode`
- 技术栈：React 18 · TypeScript · Vite 6 · React Router 6 · Glisse · Geist Variable

## 页面

| 路由 | 功能 |
| --- | --- |
| `/` | 产品介绍：工作流说明、浅/深色界面预览、页面入口与原型边界 |
| `/overview` | 概览：继续上次练习、核心指标、近一年活跃热力图、学习计划、待办与复习队列 |
| `/workspace` | 编码台：文件树与多标签编辑器、题面与复杂度记录、版本快照、用例/输出/诊断/stdin/编译配置，右侧可切换画板、调试与代码辅助 |
| `/problems` | 题库：题单、筛选与收藏、行内编辑、多解法、手动/智能拆解/Markdown 导入、题面全文搜索 |
| `/playground` | 演草室：独立多文件、分组、标签拖拽、行级对照 Diff、版本保存 |
| `/notes` | 知识库：分类与标签检索、笔记新建/编辑/删除、代码片段插入编码台、题目与画板关联 |
| `/stats` | 统计：学习时长、全年热力图、24 小时活跃分布、算法与数据结构覆盖、完成趋势、优先复习 |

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
npm run build     # tsc -b && vite build
npm run preview   # http://127.0.0.1:5181/
```

## 原型边界

- 运行、编译结果、调试帧与 Trace 均为本地模拟，未接入真实 g++/clang、沙箱或调试器。
- 代码辅助基于本地规则与题目内置摘要，不调用模型服务。
- 智能拆解是文本启发式解析，不保证复杂题面的结构准确。
- 无账号、后端与跨设备同步；数据仅存于当前浏览器的 localStorage，可通过设置导出/导入 JSON。
- 编辑器是带高亮与折叠的轻量实现，不是 Monaco/语言服务器。
