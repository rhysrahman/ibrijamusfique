import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { handle } from '../netlify/lib/api.mjs';
import { sample } from '../netlify/lib/journal-sample.mjs';

const memory = () => {
  const m = new Map();
  return {
    m,
    list: async ({ prefix }) => ({ blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }),
    get: async k => (m.has(k) ? structuredClone(m.get(k).data) : null),
    getWithMetadata: async k => m.get(k) ?? null,
    set: async (k, data, o) => { m.set(k, { data, metadata: o?.metadata ?? {} }); },
    setJSON: async (k, data) => { m.set(k, { data, metadata: {} }); },
  };
};
const her = { email: 'Editor@example.com' }; // no confirmedAt, as when getUser() falls back to the token
const make = (user = her, origin = true) => ({ store: memory(), editors: ['editor@example.com'], getUser: async () => user, checkOrigin: () => { if (!origin) throw new Error(); } });
const call = (d, method, path, body) => handle(new Request(`https://x.test/api/${path}`, { method, body: body === undefined || body instanceof Uint8Array ? body : JSON.stringify(body) }), d);
const post = { date: '2026-12-24', text: 'Hello', photos: [] };

test('only a listed editor from this site can write', async () => {
  for (const [d, status] of [[make(null), 401], [make({ email: 'a@b.co' }), 403], [make(her, false), 403]]) {
    assert.equal((await call(d, 'PUT', 'posts/a', post)).status, status);
    assert.equal((await call(d, 'DELETE', 'posts/a')).status, status);
    assert.equal((await call(d, 'PUT', 'career', [])).status, status);
    assert.equal((await call(d, 'POST', 'images', new Uint8Array([255, 216, 255]))).status, status);
    assert.equal(d.store.m.size, 0);
  }
});
test('a post is saved, read by anyone, and hidden when deleted', async () => {
  const d = make();
  assert.equal((await call(d, 'PUT', 'posts/a', { ...post, extra: 1 })).status, 200);
  const anyone = { ...d, getUser: async () => null };
  const { posts } = await (await call(anyone, 'GET', 'content')).json();
  assert.equal(posts[0].text, 'Hello'); assert.equal(posts[0].extra, undefined);
  await call(d, 'DELETE', 'posts/a');
  assert.equal((await (await call(anyone, 'GET', 'content')).json()).posts[0].deleted, true);
});
test('bad posts, photo addresses and files are refused', async () => {
  const d = make();
  assert.equal((await call(d, 'PUT', 'posts/a', { ...post, date: 'soon' })).status, 400);
  assert.equal((await call(d, 'PUT', 'posts/a', { ...post, text: ' ' })).status, 400);
  assert.equal((await call(d, 'PUT', 'posts/A..B', post)).status, 404);
  const r = await (await call(d, 'PUT', 'posts/a', { ...post, photos: [{ src: 'https://evil.test/x.js', w: 1, h: 1 }, { src: '/api/images/abc', w: 1, h: 1 }] })).json();
  assert.deepEqual(r.photos.map(p => p.src), ['/api/images/abc']);
  assert.equal((await call(d, 'POST', 'images', new TextEncoder().encode('<svg onload=1>'))).status, 415);
});
test('photos come back with their real type', async () => {
  const d = make();
  const { src } = await (await call(d, 'POST', 'images', new Uint8Array([255, 216, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).json();
  assert.equal((await call(d, 'GET', src.slice(5))).headers.get('content-type'), 'image/jpeg');
});
test('career roles get unique ids', async () => {
  const r = await (await call(make(), 'PUT', 'career', [{ company: 'A', roles: [{ title: 'B' }, { title: 'B', battery: '2026' }] }])).json();
  assert.deepEqual(r[0].roles.map(x => x.id), ['a-b', 'a-b-2']);
  assert.equal((await call(make(), 'PUT', 'career', [])).status, 400);
});
test('journal entries are sent only to a listed account', async () => {
  for (const [user, status] of [[null, 401], [{ email: 'a@b.co' }, 403]]) {
    const r = await call(make(user), 'GET', 'journal');
    assert.equal(r.status, status);
    assert.deepEqual(Object.keys(await r.json()), ['error']);
  }
  const r = await call(make(), 'GET', 'journal');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal((await r.json()).days.length, sample.days.length);
});
test('no journal entry is in the public files', () => {
  const site = new URL('../site/', import.meta.url);
  const all = readdirSync(site, { recursive: true }).filter(f => /\.(html|js|json|css)$/.test(f)).map(f => readFileSync(new URL(f, site), 'utf8')).join('');
  for (const d of [...sample.days, ...sample.notes]) {
    assert.ok(!all.includes(d.text.slice(0, 40)));
    if (d.title) assert.ok(!all.includes(d.title));
  }
});
