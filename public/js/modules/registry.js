/**
 * 前端模块注册表 —— 顶栏菜单由此自动生成。
 * 新增模块：在此数组中加入一项，load() 返回包含 mount/unmount 的模块即可。
 */
export const moduleRegistry = [
  {
    id: 'enchantments',
    navLabel: '附魔书',
    title: '附魔书图鉴',
    icon: 'book',
    description: '按中文拼音首字母整理全部满级附魔',
    load: () => import('./enchantments.js'),
  },
  {
    id: 'overview',
    navLabel: '总览',
    title: '收集总览',
    icon: 'grid',
    description: '查看整体进度、分类完成度与最近收录',
    load: () => import('./overview.js'),
  },
  {
    id: 'milestones',
    navLabel: '里程碑',
    title: '收集里程碑',
    icon: 'trophy',
    description: '用阶段目标记录收藏旅程',
    load: () => import('./milestones.js'),
  },
];

export const DEFAULT_MODULE_ID = 'enchantments';

export function findModule(id) {
  return moduleRegistry.find((module) => module.id === id) ?? null;
}
