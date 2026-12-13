import { DatabaseSync } from 'node:sqlite';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { loadWorkspace } from '../src/config-loader.js';

const digest = (text) => createHash('sha256').update(text).digest();
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonical(value[key])])
  );
}
const fingerprint = (value) => digest(JSON.stringify(canonical(value))).toString('hex');
const limit = 2 * 1024 * 1024;

export function createStorage({ file, seed, token, mode = 'readonly' }) {
  if (!['readonly', 'open', 'protected'].includes(mode))
    throw new Error('DASHLY_MODE must be readonly, open or protected');
  if (mode === 'readonly') {
    // The browser reads the mounted file directly. Never open or initialize SQLite.
    return createServer((req, res) => {
      const status = req.url !== '/storage.json' ? 404 : req.method === 'GET' ? 200 : 405;
      res.writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        Allow: 'GET',
      });
      res.end(JSON.stringify({ mode }));
    });
  }
  if (mode === 'protected' && (!token || token.trim().length < 24))
    throw new Error('DASHLY_TOKEN requires at least 24 characters');
  const db = new DatabaseSync(file);
  db.exec(
    'CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL, baseline TEXT NOT NULL, revision INTEGER NOT NULL)'
  );
  const get = db.prepare('SELECT * FROM workspace WHERE id=1');
  function snapshot() {
    let hash = 'invalid',
      value;
    try {
      const raw = readFileSync(seed);
      if (raw.length > limit) throw new Error('Seed too large');
      value = JSON.parse(raw.toString());
      loadWorkspace(value);
      hash = fingerprint(value);
      if (!get.get())
        db.prepare('INSERT OR IGNORE INTO workspace VALUES(1,?,?,1)').run(
          JSON.stringify(value),
          hash
        );
    } catch (error) {
      if (error.code === 'ERR_SQLITE_ERROR') throw error;
    }
    const row = get.get();
    if (!row) throw new Error('Valid seed required for initialization');
    const config = JSON.parse(row.body);
    return {
      config,
      seedConfig: hash !== row.baseline && hash !== 'invalid' ? value : undefined,
      hash,
      revision: row.revision,
      etag: '"' + row.revision + '-' + hash + '"',
      drift: hash === 'invalid' ? 'invalid' : hash === row.baseline ? 'none' : 'changed',
      edited: fingerprint(config) !== row.baseline,
    };
  }
  const server = createServer(async (req, res) => {
    function reply(status, body) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    try {
      if (req.url !== '/storage.json') return reply(404, 'Unknown path');
      if (req.method === 'GET') {
        return reply(200, { mode, ...snapshot() });
      }
      if (req.method !== 'PUT') return reply(405, 'Unsupported method');
      if (
        mode === 'protected' &&
        !timingSafeEqual(digest(req.headers.authorization || ''), digest('Bearer ' + token))
      )
        return reply(403, 'Invalid write token');
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > limit) return reply(413, 'Configuration exceeds 2 MiB');
        chunks.push(chunk);
      }
      let config;
      try {
        config = JSON.parse(Buffer.concat(chunks).toString());
        loadWorkspace(config);
      } catch (error) {
        return reply(400, error.message);
      }
      const { etag, revision, hash, drift } = snapshot();
      if (req.headers['if-match'] !== etag)
        return reply(412, 'Configuration changed. Download your draft and reload.');
      if (drift === 'invalid') return reply(409, 'Repair the seed before saving.');
      if (drift === 'changed' && req.headers['x-accept-seed'] !== 'reviewed')
        return reply(409, 'Review the changed seed before saving.');
      const result = db
        .prepare(
          'UPDATE workspace SET body=?, baseline=?, revision=revision+1 WHERE id=1 AND revision=?'
        )
        .run(JSON.stringify(config), hash, revision);
      if (!result.changes) return reply(412, 'Reload to review newer edits.');
      reply(200, { revision: revision + 1 });
    } catch {
      reply(503, 'Storage unavailable');
    }
  });
  server.on('close', () => db.close());
  return server;
}
