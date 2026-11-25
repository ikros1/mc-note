import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { DATA_VERSION, ENCHANTMENTS } from '../data/enchantments.js';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS enchantments (
    id            TEXT PRIMARY KEY,
    name_zh       TEXT NOT NULL,
    name_en       TEXT NOT NULL,
    pinyin        TEXT NOT NULL,
    initial       TEXT NOT NULL CHECK (length(initial) = 1),
    max_level     INTEGER NOT NULL CHECK (max_level BETWEEN 1 AND 10),
    category      TEXT NOT NULL,
    effect        TEXT NOT NULL,
    since_version TEXT NOT NULL,
    editions      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS collection (
    enchantment_id TEXT PRIMARY KEY
      REFERENCES enchantments(id) ON DELETE CASCADE,
    obtained       INTEGER NOT NULL DEFAULT 0 CHECK (obtained IN (0, 1)),
    obtained_at    TEXT,
    updated_at     TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_enchantments_order
    ON enchantments(initial, pinyin);

  CREATE INDEX IF NOT EXISTS idx_collection_obtained_at
    ON collection(obtained_at DESC);

  CREATE TABLE IF NOT EXISTS app_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

function migrate(db) {
  db.exec(SCHEMA);
  db.exec('PRAGMA user_version = 1;');
}

function seed(db) {
  const upsertEnchantment = db.prepare(`
    INSERT INTO enchantments (
      id, name_zh, name_en, pinyin, initial, max_level,
      category, effect, since_version, editions
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name_zh = excluded.name_zh,
      name_en = excluded.name_en,
      pinyin = excluded.pinyin,
      initial = excluded.initial,
      max_level = excluded.max_level,
      category = excluded.category,
      effect = excluded.effect,
      since_version = excluded.since_version,
      editions = excluded.editions
  `);

  const ensureCollectionRow = db.prepare(`
    INSERT INTO collection (enchantment_id, obtained, obtained_at, updated_at)
    VALUES (?, 0, NULL, ?)
    ON CONFLICT(enchantment_id) DO NOTHING
  `);

  const writeMeta = db.prepare(`
    INSERT INTO app_meta (key, value)
    VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');

  try {
    for (const enchantment of ENCHANTMENTS) {
      upsertEnchantment.run(
        enchantment.id,
        enchantment.nameZh,
        enchantment.nameEn,
        enchantment.pinyin,
        enchantment.initial,
        enchantment.maxLevel,
        enchantment.category,
        enchantment.effect,
        enchantment.since,
        enchantment.editions,
      );
      ensureCollectionRow.run(enchantment.id, now);
    }

    writeMeta.run('data_version', DATA_VERSION);
    writeMeta.run('seeded_at', now);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);

  try {
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);

    migrate(db);
    seed(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
