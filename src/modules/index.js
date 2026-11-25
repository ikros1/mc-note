import { enchantmentsModule } from './enchantments/routes.js';
import { systemModule } from './system.js';

/**
 * 服务端模块注册表。
 * 新增模块时：创建模块并在此数组中加入即可；前端顶栏由 public/js/modules/registry.js 管理。
 */
export const serverModules = [systemModule, enchantmentsModule];
