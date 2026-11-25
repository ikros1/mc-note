# 附魔手账 · MC Enchantment Ledger

一个 Minecraft 原版附魔书最高等级收集手账。网页端按**中文拼音首字母 A–Z** 排列 43 种附魔，点击卡片即可记录「已获取该最高等级」，数据写入本地 **SQLite**，刷新、重启都不会丢。

项目使用**模块注册表**组织前端页面和服务端接口，附魔书记录只是顶栏菜单里的一个模块，后续可以直接扩展「总览」「里程碑」之外的新功能。

![附魔书图鉴界面预览（示例标记状态）](docs/enchantments-preview.png)

## 启动

环境要求：**Node.js 22.13+**（使用内置 `node:sqlite`，无需安装任何第三方依赖）。

```bash
cd mc-note
npm start
```

打开 **http://127.0.0.1:7391**。端口刻意避开了 3000 / 5173 / 8080 等常见开发端口。

> 不需要先执行 `npm install`，项目没有第三方运行时依赖。

常用配置：

```powershell
# 换一个端口
$env:PORT=7411; npm start

# 允许局域网访问（默认只监听 127.0.0.1）
$env:HOST='0.0.0.0'; npm start

# 指定数据库文件
$env:DB_PATH='D:\mc-note-data\ledger.db'; npm start
```

默认数据库：`data/mc-note.db`。

## 功能

- **43 种原版附魔**，含 Java 1.21.11 新增的长矛附魔「突进」。
- **拼音首字母分组**：B / C / D / F / H / J / K / L / M / N / P / Q / S / T / W / X / Y / Z，组内按完整拼音排序。
- **最高等级**：以罗马数字显示每种附魔的最高等级（如保护 IV、锋利 V、经验修补 I）。
- **收集打标**：每张卡片底部一个独立打标按钮，已获取后显示绿色「已收录」状态、收录日期，并同步顶部进度。
- **搜索**：支持中文、英文、拼音与效果关键词，例如 `保护`、`protection`、`baohu`。
- **筛选**：按盔甲 / 剑 / 弓 / 弩 / 三叉戟 / 长矛 / 重锤 / 工具 / 钓鱼竿 / 通用 / 诅咒筛选，或只看未获取。
- **字母索引**：点击拼音索引即可跳到对应分组。
- **数据持久化**：每次打标通过 REST API 写入 SQLite；服务重启、页面刷新后状态保留。
- **模块化顶栏**：附魔书 / 总览 / 里程碑三个模块，均由注册表自动生成菜单。新增模块只需要注册，不需要改顶栏模板。
- **响应式布局**：桌面三列、平板两列、手机单列；已做键盘焦点、屏幕阅读器提示与 reduced-motion 适配。

## 项目结构

```text
mc-note/
├─ src/
│  ├─ server.js                 # HTTP 服务入口，默认 127.0.0.1:7391
│  ├─ app.js                    # 路由、静态资源、安全响应头
│  ├─ config.js                 # PORT / HOST / DB_PATH
│  ├─ data/enchantments.js      # 附魔数据、中文拼音、分类、数据版本
│  ├─ db/database.js            # SQLite schema、迁移、幂等 seed
│  ├─ lib/                      # 轻量 router / http / static
│  └─ modules/
│     ├─ index.js               # 服务端模块注册表
│     ├─ system.js              # /api/health
│     └─ enchantments/
│        ├─ routes.js           # 目录 / 进度 / 打标 API
│        └─ repository.js       # SQLite 查询与事务写入
├─ public/
│  ├─ index.html
│  ├─ css/app.css
│  └─ js/
│     ├─ app.js                 # hash 路由、模块生命周期、顶栏、toast
│     ├─ api.js
│     ├─ icons.js
│     ├─ utils.js
│     └─ modules/
│        ├─ registry.js         # 前端模块注册表（顶栏来源）
│        ├─ enchantments.js     # 附魔书模块
│        ├─ overview.js         # 总览模块
│        └─ milestones.js       # 里程碑模块
├─ tests/
│  ├─ dataset.test.js
│  ├─ database.test.js
│  └─ api.test.js
├─ data/                        # 运行时 SQLite 文件（已 gitignore）
└─ docs/enchantments-preview.png
```

## 数据库

启动时自动建表，并对 43 条附魔做幂等 upsert。**已收集状态单独存在 `collection` 表**，因此更新附魔文案或版本数据不会重置手账。

```sql
CREATE TABLE enchantments (
  id            TEXT PRIMARY KEY,
  name_zh       TEXT NOT NULL,
  name_en       TEXT NOT NULL,
  pinyin        TEXT NOT NULL,
  initial       TEXT NOT NULL,
  max_level     INTEGER NOT NULL,
  category      TEXT NOT NULL,
  effect        TEXT NOT NULL,
  since_version TEXT NOT NULL,
  editions      TEXT NOT NULL
);

CREATE TABLE collection (
  enchantment_id TEXT PRIMARY KEY REFERENCES enchantments(id),
  obtained       INTEGER NOT NULL DEFAULT 0,
  obtained_at    TEXT,
  updated_at     TEXT NOT NULL
);
```

SQLite 使用 WAL 模式；默认文件位于 `data/mc-note.db`（可能同时出现 `-wal` / `-shm` 文件）。

备份时先停止服务，复制 `data/mc-note.db` 即可。

## REST API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/enchantments` | 返回按拼音排序的附魔目录、分类和 `dataVersion` |
| `GET` | `/api/summary` | 返回总数、已收集数、百分比、分类进度、最近 6 条收录 |
| `PATCH` | `/api/enchantments/:id` | 请求体 `{ "obtained": true \| false }`，写入或取消打标 |
| `GET` | `/api/health` | SQLite 连接与数据条目健康检查 |

示例：

```bash
curl http://127.0.0.1:7391/api/enchantments
curl -X PATCH http://127.0.0.1:7391/api/enchantments/protection \
  -H "Content-Type: application/json" \
  -d "{\"obtained\": true}"
```

错误统一返回 `{ "error": "...", "code": "..." }`，并带对应 HTTP 状态码。

## 新增一个模块

### 1. 前端页面模块

新建 `public/js/modules/notes.js`：

```js
export default {
  id: 'notes',
  async mount(root, context) {
    root.innerHTML = '<section class="panel"><h1>新模块</h1></section>';
  },
  unmount() {
    // 取消 fetch、移除事件监听等
  },
};
```

在 `public/js/modules/registry.js` 注册：

```js
{
  id: 'notes',
  navLabel: '随记',
  title: '随记',
  icon: 'book',
  description: '记录其他 Minecraft 内容',
  load: () => import('./notes.js'),
}
```

顶栏会自动出现新入口，并与 hash 路由 `#/notes` 绑定，无需修改 `public/index.html`。

### 2. 可选：服务端模块

新建路由模块并加入 `src/modules/index.js` 的 `serverModules` 数组：

```js
export const notesModule = {
  id: 'notes',
  register({ router, db }) {
    router.get('/api/notes', (req, res) => {
      // 使用已有 db / repo，或新增数据表
    });
  },
};
```

前端 `app.js` 会自动处理模块的 loading、失败重试、顶栏激活态和旧模块卸载。

## 测试

```bash
npm test
```

测试覆盖：

- 43 条数据的字段完整性、分类完整性、拼音首字母与排序顺序
- 关键附魔最高等级（保护 IV、锋利 V、密度 V、突进 III 等）
- SQLite 打标后关闭、重新打开数据库仍保留状态
- API 排序、打标、取消打标、参数校验、404/415 错误
- 静态页面、CSP 安全头、路径穿越防护、HEAD 请求

## 数据说明

- 数据覆盖至 **Java 1.21.11 / Bedrock 1.21.130**，包含 1.21 的密度、破甲、风爆，以及 1.21.11 的长矛附魔突进。
- 「横扫之刃」标注为仅 Java 版；其余标注为 Java / 基岩通用。
- 附魔中文名与最高等级核对自 [Minecraft Wiki：Enchantment](https://minecraft.wiki/w/Enchantment) 与 [Lunge](https://minecraft.wiki/w/Lunge)。
- 如需增删附魔或调整版本，编辑 `src/data/enchantments.js` 后重启服务即可；已有收集状态不会被覆盖。

## 安全与使用边界

- 默认只监听 `127.0.0.1`，面向个人本地使用，没有账号体系。
- 若设置 `HOST=0.0.0.0` 暴露到局域网，建议在反向代理层加访问控制。
- 已启用 CSP、`X-Content-Type-Options`、`X-Frame-Options`、Referrer-Policy 等基础安全头；前端不使用 CDN 或内联脚本。
