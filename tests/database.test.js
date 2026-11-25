import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { openDatabase } from '../src/db/database.js';
import { createEnchantmentsRepository } from '../src/modules/enchantments/repository.js';

test('SQLite persists collection marks across restarts', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mc-note-db-'));
  const dbPath = path.join(directory, 'ledger.db');
  let db = null;

  t.after(async () => {
    db?.close();
    await fs.rm(directory, { recursive: true, force: true });
  });

  db = openDatabase(dbPath);
  let repo = createEnchantmentsRepository(db);

  assert.equal(repo.list().length, 43);
  assert.equal(repo.list().filter((item) => item.obtained).length, 0);
  assert.equal(repo.summary().percent, 0);

  const marked = repo.setObtained('protection', true);
  assert.equal(marked.obtained, true);
  assert.ok(marked.obtainedAt, '打标后应写入时间');
  assert.equal(repo.setObtained('does_not_exist', true), null);

  const summary = repo.summary();
  assert.equal(summary.obtained, 1);
  assert.equal(summary.remaining, 42);
  assert.equal(summary.percent, 2);
  assert.equal(summary.recent.length, 1);
  assert.equal(summary.recent[0].nameZh, '保护');

  const armor = summary.categories.find((category) => category.id === 'armor');
  assert.equal(armor.obtained, 1);
  assert.equal(armor.total, 12);

  db.close();
  db = null;

  // Reopen the file: seed must not reset an existing collection row.
  db = openDatabase(dbPath);
  repo = createEnchantmentsRepository(db);

  const persisted = repo.getById('protection');
  assert.equal(persisted.obtained, true);
  assert.equal(persisted.obtainedAt, marked.obtainedAt);
  assert.equal(repo.summary().obtained, 1);

  const unmarked = repo.setObtained('protection', false);
  assert.equal(unmarked.obtained, false);
  assert.equal(unmarked.obtainedAt, null);
  assert.equal(repo.summary().obtained, 0);
});
