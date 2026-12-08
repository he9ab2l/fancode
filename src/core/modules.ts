import { formatShortcut } from '../lib/utils'

export type ModuleId =
  | 'overview'
  | 'workspace'
  | 'problems'
  | 'playground'
  | 'notes'
  | 'stats'
  | 'settings'
  | 'tool-canvas'
  | 'tool-debug'
  | 'tool-ai'
  | 'tool-templates'
  | 'util-palette'
  | 'util-capture'

export type ModuleCategory = 'nav' | 'workspace' | 'utility'

export interface ModuleDefinition {
  id: ModuleId
  label: string
  description: string
  category: ModuleCategory
  route?: string
  defaultEnabled: boolean
  locked?: boolean
  defaultOrder: number
}

/**
 * 模块注册表：页面路由、侧栏顺序、工作台工具与全局效率入口的唯一配置源。
 * 用户可在设置页动态开关与排序，关闭后导航、入口与对应页面自动停用。
 */
export const MODULE_REGISTRY: ModuleDefinition[] = [
  {
    id: 'overview',
    label: '概览',
    description: '继续上次练习、今日待办、复习队列与核心状态摘要',
    category: 'nav',
    route: '/overview',
    defaultEnabled: true,
    defaultOrder: 10,
  },
  {
    id: 'workspace',
    label: '编码台',
    description: 'Monaco 编辑器、题面、测试用例运行与辅助推演工作区',
    category: 'nav',
    route: '/workspace',
    defaultEnabled: true,
    locked: true,
    defaultOrder: 20,
  },
  {
    id: 'problems',
    label: '题库',
    description: '题目检索、筛选、题单集合、批量管理与多格式导入',
    category: 'nav',
    route: '/problems',
    defaultEnabled: true,
    defaultOrder: 30,
  },
  {
    id: 'playground',
    label: '演草室',
    description: '独立多文件草稿与 Monaco 左右对照 Diff',
    category: 'nav',
    route: '/playground',
    defaultEnabled: true,
    defaultOrder: 40,
  },
  {
    id: 'notes',
    label: '知识库',
    description: 'Markdown/KaTeX 笔记、错题复盘与可复用算法模板',
    category: 'nav',
    route: '/notes',
    defaultEnabled: true,
    defaultOrder: 50,
  },
  {
    id: 'stats',
    label: '统计',
    description: '基于真实运行与完成记录的训练统计与薄弱分布',
    category: 'nav',
    route: '/stats',
    defaultEnabled: true,
    defaultOrder: 60,
  },
  {
    id: 'settings',
    label: '设置',
    description: '外观配色、模块化开关、布局密度与后端/AI 连接配置',
    category: 'nav',
    route: '/settings',
    defaultEnabled: true,
    locked: true,
    defaultOrder: 90,
  },
  {
    id: 'tool-canvas',
    label: 'Excalidraw 画板',
    description: '在编码台右侧打开开源手绘白板进行算法推演',
    category: 'workspace',
    defaultEnabled: true,
    defaultOrder: 100,
  },
  {
    id: 'tool-debug',
    label: '调试与代码理解',
    description: '单步执行时间轴、调用栈、变量变化表与断点联动',
    category: 'workspace',
    defaultEnabled: true,
    defaultOrder: 110,
  },
  {
    id: 'tool-ai',
    label: 'AI 副驾驶',
    description: '非对话式工具：逐行逻辑走查、报错定位与复杂度分析',
    category: 'workspace',
    defaultEnabled: true,
    defaultOrder: 120,
  },
  {
    id: 'tool-templates',
    label: '快速代码模板',
    description: '在编码台文件树侧栏显示一键插入常用模板',
    category: 'workspace',
    defaultEnabled: true,
    defaultOrder: 130,
  },
  {
    id: 'util-palette',
    label: `命令面板 (${formatShortcut('K')})`,
    description: '全局模糊搜索页面、题目、笔记与快捷指令',
    category: 'utility',
    defaultEnabled: true,
    defaultOrder: 200,
  },
  {
    id: 'util-capture',
    label: `快速新建 (${formatShortcut('J')})`,
    description: '随手创建笔记、学习任务、代码文件或画板',
    category: 'utility',
    defaultEnabled: true,
    defaultOrder: 210,
  },
]

export function getModuleDef(id: ModuleId): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((m) => m.id === id)
}
