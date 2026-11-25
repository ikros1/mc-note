import { CATEGORIES, CATEGORY_BY_ID } from '../../data/enchantments.js';

const SELECT_ITEMS = `
  SELECT
    e.id,
    e.name_zh,
    e.name_en,
    e.pinyin,
    e.initial,
    e.max_level,
    e.category,
    e.effect,
    e.since_version,
    e.editions,
    COALESCE(c.obtained, 0) AS obtained,
    c.obtained_at
  FROM enchantments e
  LEFT JOIN collection c ON c.enchantment_id = e.id
`;

function mapRow(row) {
  const category = CATEGORY_BY_ID.get(row.category);

  return {
    id: row.id,
    nameZh: row.name_zh,
    nameEn: row.name_en,
    pinyin: row.pinyin,
    initial: row.initial,
    maxLevel: row.max_level,
    category: row.category,
    categoryLabel: category?.label ?? row.category,
    effect: row.effect,
    since: row.since_version,
    editions: row.editions,
    obtained: row.obtained === 1,
    obtainedAt: row.obtained_at ?? null,
  };
}

export function createEnchantmentsRepository(db) {
  const listStatement = db.prepare(`
    ${SELECT_ITEMS}
    ORDER BY e.initial ASC, e.pinyin ASC, e.name_zh ASC
  `);

  const getStatement = db.prepare(`
    ${SELECT_ITEMS}
    WHERE e.id = ?
  `);

  const existsStatement = db.prepare('SELECT 1 AS found FROM enchantments WHERE id = ?');

  const markStatement = db.prepare(`
    INSERT INTO collection (enchantment_id, obtained, obtained_at, updated_at)
    VALUES (?, 1, ?, ?)
    ON CONFLICT(enchantment_id) DO UPDATE SET
      obtained = 1,
      obtained_at = CASE
        WHEN collection.obtained = 1 AND collection.obtained_at IS NOT NULL
          THEN collection.obtained_at
        ELSE excluded.obtained_at
      END,
      updated_at = excluded.updated_at
  `);

  const unmarkStatement = db.prepare(`
    INSERT INTO collection (enchantment_id, obtained, obtained_at, updated_at)
    VALUES (?, 0, NULL, ?)
    ON CONFLICT(enchantment_id) DO UPDATE SET
      obtained = 0,
      obtained_at = NULL,
      updated_at = excluded.updated_at
  `);

  function list() {
    return listStatement.all().map(mapRow);
  }

  function getById(id) {
    const row = getStatement.get(id);
    return row ? mapRow(row) : null;
  }

  function setObtained(id, obtained) {
    if (!existsStatement.get(id)) {
      return null;
    }

    const now = new Date().toISOString();

    if (obtained) {
      markStatement.run(id, now, now);
    } else {
      unmarkStatement.run(id, now);
    }

    return getById(id);
  }

  function summary() {
    const items = list();
    const total = items.length;
    const obtainedItems = items.filter((item) => item.obtained);
    const obtained = obtainedItems.length;

    const categories = CATEGORIES.map((category) => {
      const categoryItems = items.filter((item) => item.category === category.id);
      return {
        id: category.id,
        label: category.label,
        total: categoryItems.length,
        obtained: categoryItems.filter((item) => item.obtained).length,
      };
    });

    const recent = obtainedItems
      .filter((item) => item.obtainedAt)
      .sort((left, right) => right.obtainedAt.localeCompare(left.obtainedAt))
      .slice(0, 6)
      .map((item) => ({
        id: item.id,
        nameZh: item.nameZh,
        nameEn: item.nameEn,
        maxLevel: item.maxLevel,
        category: item.category,
        categoryLabel: item.categoryLabel,
        obtainedAt: item.obtainedAt,
      }));

    return {
      total,
      obtained,
      remaining: total - obtained,
      percent: total === 0 ? 0 : Math.round((obtained / total) * 100),
      categories,
      recent,
    };
  }

  return {
    list,
    getById,
    setObtained,
    summary,
  };
}
