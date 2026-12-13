import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createStorage } from '../storage/store.js';

test('seed, authenticated saves, restart, stale writes and explicit drift resolution', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'dashly-'));
  const seed = join(dir, 'config.json');
  const token = 'test-only-credential-do-not-use';
  const options = { mode: 'protected', seed, file: join(dir, 'workspace.db'), token };
  const data = JSON.parse(readFileSync('examples/education.json', 'utf8'));
  let server, url;
  async function start() {
    server = createStorage(options);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = 'http://127.0.0.1:' + server.address().port + '/storage.json';
  }
  async function stop() {
    server.close();
    await once(server, 'close');
  }
  t.after(async () => {
    if (server?.listening) await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  const read = async () => (await fetch(url)).json();
  async function put(body, state, extra = {}) {
    return (
      await fetch(url, {
        method: 'PUT',
        body: JSON.stringify(body),
        headers: { authorization: 'Bearer ' + token, 'if-match': state.etag, ...extra },
      })
    ).status;
  }
  await start();
  assert.equal((await fetch(url)).status, 503);
  writeFileSync(seed, JSON.stringify(data));
  const initial = await read();
  assert.deepEqual(initial.config, data);
  assert.equal(initial.drift, 'none');
  writeFileSync(seed, JSON.stringify(Object.fromEntries(Object.entries(data).reverse()), null, 2));
  assert.equal((await read()).etag, initial.etag);
  assert.equal(await put(data, initial, { authorization: 'wrong' }), 403);
  assert.equal(await put({}, initial), 400);
  const saved = structuredClone(data);
  saved.dashboard.title = 'Saved';
  assert.equal(await put(saved, initial), 200);
  assert.equal(await put(data, initial), 412);
  await stop();
  await start();
  const active = await read();
  assert.deepEqual(active.config, saved);
  assert.equal(active.edited, true);
  data.dashboard.title = 'Changed seed';
  writeFileSync(seed, JSON.stringify(data));
  assert.equal(await put(saved, active), 412);
  const changed = await read();
  assert.deepEqual(changed.seedConfig, data);
  assert.equal(changed.drift, 'changed');
  assert.deepEqual(changed.config, saved);
  assert.equal(await put(data, changed), 409);
  assert.equal(await put(data, changed, { 'x-accept-seed': 'reviewed' }), 200);
  assert.equal((await read()).drift, 'none');
  writeFileSync(seed, '{');
  const invalid = await read();
  assert.equal(invalid.drift, 'invalid');
  assert.deepEqual(invalid.config, data);
  assert.equal(await put(saved, invalid), 409);
});

test('readonly is the default, never opens a database and rejects writes', async (t) => {
  const server = createStorage({ token: 'even-a-token-does-not-enable-writes' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/storage.json';
  assert.deepEqual(await (await fetch(url)).json(), { mode: 'readonly' });
  assert.equal((await fetch(url, { method: 'PUT', body: '{}' })).status, 405);
  assert.throws(() => createStorage({ mode: 'typo' }), /DASHLY_MODE/);
  assert.throws(() => createStorage({ mode: 'protected' }), /DASHLY_TOKEN/);
});

test('open mode saves without credentials and enforces revision checks', async (t) => {
  const server = createStorage({ mode: 'open', seed: 'examples/education.json', file: ':memory:' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/storage.json';
  const { mode, etag, config } = await (await fetch(url)).json();
  assert.equal(mode, 'open');
  config.dashboard.title = 'Open save';
  const put = () =>
    fetch(url, { method: 'PUT', body: JSON.stringify(config), headers: { 'if-match': etag } });
  assert.equal((await put()).status, 200);
  assert.equal((await put()).status, 412);
  assert.equal((await (await fetch(url)).json()).config.dashboard.title, 'Open save');
});
