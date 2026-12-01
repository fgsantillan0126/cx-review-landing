import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { onRequestGet, onRequestPost, onRequestPut } from '../functions/api/site-content.js';

test('editor access, field limits, conflict protection and published content', async t => {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  database.exec(readFileSync(new URL('../migrations/site-content-001.sql', import.meta.url), 'utf8'));
  const definitions = readFileSync(new URL('../assets/site-content.json', import.meta.url), 'utf8');
  const owner = 'owner@example.com';
  const origin = 'https://cx-review.com.ar';
  const env = {
    CX_SITE_EDITOR_EMAIL: owner,
    RESEND_API_KEY: 'test-key',
    ASSETS: { fetch: async () => new Response(definitions) },
    CONTACT_DB: {
      prepare(sql) {
        const statement = database.prepare(sql);
        const query = (...params) => ({
          first: async () => statement.get(...params),
          run: async () => ({ meta: statement.run(...params) })
        });
        return { ...query(), bind: query };
      }
    }
  };
  let code;
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, 'https://api.resend.com/emails');
    const message = JSON.parse(request.body);
    assert.deepEqual(message.to, [owner]);
    code = message.text.match(/[a-f0-9]{32}/)[0];
    return Response.json({ id: 'test-email' });
  });
  const request = (method, body, token = code, from = origin) => new Request(origin + '/api/site-content', {
    method,
    headers: { Origin: from, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body && JSON.stringify(body)
  });
  const read = () => onRequestGet({ env });
  const send = (from) => onRequestPost({ env, request: request('POST', null, null, from) });
  const update = (version, values, token) => onRequestPut({ env, request: request('PUT', { version, values }, token) });

  assert.deepEqual(await (await read()).json(), { version: 0, values: {} });
  assert.equal((await send('https://example.com')).status, 403);
  assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 429);
  assert.notEqual(database.prepare('SELECT digest FROM site_editor_access').get().digest, code);
  assert.equal((await update(0, { 'home.title': 'Título editado' }, 'f'.repeat(32))).status, 401);
  assert.equal((await update(0, { unknown: 'Texto' })).status, 400);
  assert.equal((await update(0, { 'home.title': 'X'.repeat(111) })).status, 400);
  assert.equal((await update(0, { 'home.title': 'Título editado' })).status, 200);
  assert.equal((await update(0, { 'home.title': 'Conflicto' })).status, 409);
  assert.equal((await update(1, { 'plans.title': 'Planes editados' })).status, 200);
  assert.deepEqual(await (await read()).json(), { version: 2, values: { 'home.title': 'Título editado', 'plans.title': 'Planes editados' } });
  database.exec('UPDATE site_editor_access SET expires_at = 0');
  assert.equal((await update(2, { 'home.title': 'Vencido' })).status, 401);
});
