import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApp } from '../src/app.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(projectRoot, 'public');

let app;
let directory;
let baseUrl;

before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mc-note-api-'));
  app = createApp({
    dbPath: path.join(directory, 'api.db'),
    publicDir,
    logger: { error() {} },
  });

  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${app.server.address().port}`;
});

after(async () => {
  await app?.close();
  await fs.rm(directory, { recursive: true, force: true });
});

test('GET /api/enchantments returns the sorted catalog', async () => {
  const response = await fetch(`${baseUrl}/api/enchantments`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);

  const payload = await response.json();
  assert.equal(payload.items.length, 43);
  assert.equal(payload.categories.length, 11);
  assert.equal(payload.dataVersion, '1.21.11');
  assert.equal(payload.items[0].nameZh, '绑定诅咒');
  assert.equal(payload.items.at(-1).nameZh, '忠诚');

  for (let index = 1; index < payload.items.length; index += 1) {
    const previous = payload.items[index - 1];
    const current = payload.items[index];
    assert.ok(previous.initial <= current.initial);
  }
});

test('PATCH marks an enchantment and summary reflects the write', async () => {
  const response = await fetch(`${baseUrl}/api/enchantments/protection`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ obtained: true }),
  });

  assert.equal(response.status, 200);
  const updated = await response.json();
  assert.equal(updated.id, 'protection');
  assert.equal(updated.obtained, true);
  assert.ok(updated.obtainedAt);

  const summaryResponse = await fetch(`${baseUrl}/api/summary`);
  const summary = await summaryResponse.json();

  assert.equal(summary.obtained, 1);
  assert.equal(summary.percent, 2);
  assert.equal(summary.recent[0].id, 'protection');
  assert.equal(summary.categories.find((category) => category.id === 'armor').obtained, 1);

  const unmarkResponse = await fetch(`${baseUrl}/api/enchantments/protection`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ obtained: false }),
  });
  const unmarked = await unmarkResponse.json();

  assert.equal(unmarked.obtained, false);
  assert.equal(unmarked.obtainedAt, null);
  assert.equal((await (await fetch(`${baseUrl}/api/summary`)).json()).obtained, 0);
});

test('PATCH validates payloads, existence and content type', async () => {
  const invalidBody = await fetch(`${baseUrl}/api/enchantments/protection`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ obtained: 'yes' }),
  });
  assert.equal(invalidBody.status, 400);
  assert.equal((await invalidBody.json()).code, 'INVALID_PAYLOAD');

  const missing = await fetch(`${baseUrl}/api/enchantments/not_real`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ obtained: true }),
  });
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'ENCHANTMENT_NOT_FOUND');

  const wrongType = await fetch(`${baseUrl}/api/enchantments/protection`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'text/plain' },
    body: 'true',
  });
  assert.equal(wrongType.status, 415);
});

test('unknown API routes return JSON 404 and health works', async () => {
  const notFound = await fetch(`${baseUrl}/api/nope`);
  assert.equal(notFound.status, 404);
  assert.equal((await notFound.json()).code, 'API_NOT_FOUND');

  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.database, 'sqlite');
  assert.equal(body.enchantments, 43);
});

test('static app shell and assets are served with security headers', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');

  const html = await response.text();
  assert.match(html, /附魔手账/);
  assert.match(html, /id="module-nav"/);

  const script = await fetch(`${baseUrl}/js/modules/enchantments.js`);
  assert.equal(script.status, 200);
  assert.match(await script.text(), /toggleObtained/);

  const css = await fetch(`${baseUrl}/css/app.css`);
  assert.equal(css.status, 200);
  assert.match(await css.text(), /\.enchant-card/);

  const traversal = await fetch(`${baseUrl}/..%2fpackage.json`);
  assert.equal(traversal.status, 404);
});

test('HEAD requests do not include a body', async () => {
  const response = await fetch(`${baseUrl}/`, { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});
