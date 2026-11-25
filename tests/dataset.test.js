import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CATEGORIES,
  CATEGORY_BY_ID,
  DATA_VERSION,
  ENCHANTMENTS,
  sortEnchantments,
} from '../src/data/enchantments.js';

test('dataset contains every vanilla enchantment and valid metadata', () => {
  assert.equal(ENCHANTMENTS.length, 43);
  assert.equal(DATA_VERSION, '1.21.11');

  const ids = new Set(ENCHANTMENTS.map((item) => item.id));
  assert.equal(ids.size, ENCHANTMENTS.length, '附魔 id 必须唯一');

  for (const item of ENCHANTMENTS) {
    assert.match(item.id, /^[a-z0-9_]+$/);
    assert.ok(item.nameZh.length > 0, `${item.id} 缺少中文名`);
    assert.ok(item.nameEn.length > 0, `${item.id} 缺少英文名`);
    assert.equal(item.initial, item.pinyin[0].toUpperCase(), `${item.id} 首字母不匹配`);
    assert.match(item.pinyin, /^[a-z]+( [a-z]+)*$/, `${item.id} 拼音格式错误`);
    assert.ok(Number.isInteger(item.maxLevel) && item.maxLevel >= 1);
    assert.ok(item.maxLevel <= 5, `${item.id} 最高等级超出预期`);
    assert.ok(CATEGORY_BY_ID.has(item.category), `${item.id} 分类不存在`);
    assert.ok(item.effect.length > 0);
    assert.match(item.since, /^\d+\.\d+(\.\d+)?$/);
    assert.ok(['Java · 基岩', '仅 Java'].includes(item.editions));
  }

  assert.equal(CATEGORIES.length, 11);
  assert.equal(
    CATEGORIES.reduce((sum, category) => {
      return sum + ENCHANTMENTS.filter((item) => item.category === category.id).length;
    }, 0),
    ENCHANTMENTS.length,
  );
});

test('pinyin sorting is stable and grouped by initial A–Z', () => {
  const sorted = sortEnchantments(ENCHANTMENTS);
  const initials = [...new Set(sorted.map((item) => item.initial))].join('');

  assert.equal(initials, 'BCDFHJKLMNPQSTWXYZ');
  assert.equal(sorted[0].nameZh, '绑定诅咒');
  assert.equal(sorted.at(-1).nameZh, '忠诚');

  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];

    assert.ok(
      previous.initial < current.initial ||
        (previous.initial === current.initial && previous.pinyin <= current.pinyin),
      `${previous.nameZh} 应排在 ${current.nameZh} 之前`,
    );
  }

  const byInitial = (initial) =>
    sorted.filter((item) => item.initial === initial).map((item) => item.nameZh);

  assert.deepEqual(byInitial('B'), ['绑定诅咒', '保护', '爆炸保护', '冰霜行者']);
  assert.deepEqual(byInitial('C'), ['冲击', '穿刺', '穿透']);
  assert.deepEqual(byInitial('H'), [
    '海之眷顾',
    '横扫之刃',
    '火矢',
    '火焰保护',
    '火焰附加',
  ]);
  assert.deepEqual(byInitial('J'), [
    '激流',
    '击退',
    '节肢杀手',
    '荆棘',
    '经验修补',
    '精准采集',
  ]);
  assert.deepEqual(byInitial('S'), [
    '深海探索者',
    '时运',
    '摔落保护',
    '水下呼吸',
    '水下速掘',
  ]);
  assert.deepEqual(byInitial('X'), ['效率', '消失诅咒', '迅捷潜行']);
  assert.deepEqual(byInitial('T'), ['弹射物保护', '突进']);
});

test('important max levels match vanilla rules', () => {
  const levels = Object.fromEntries(
    ENCHANTMENTS.map((item) => [item.id, item.maxLevel]),
  );

  assert.equal(levels.protection, 4);
  assert.equal(levels.projectile_protection, 4);
  assert.equal(levels.feather_falling, 4);
  assert.equal(levels.sharpness, 5);
  assert.equal(levels.power, 5);
  assert.equal(levels.unbreaking, 3);
  assert.equal(levels.mending, 1);
  assert.equal(levels.density, 5);
  assert.equal(levels.breach, 4);
  assert.equal(levels.wind_burst, 3);
  assert.equal(levels.lunge, 3);
  assert.equal(levels.sweeping_edge, 3);
});
