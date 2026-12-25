import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { handleJournal, cloudflareSpeech } from '../netlify/lib/journal.mjs';
import { sample } from '../netlify/lib/journal-sample.mjs';
import { cut, wav, tidy, peaks } from '../site/js/journal-audio.js';

const memory = () => {
  const m = new Map(); let n = 0;
  return {
    m,
    list: async ({ prefix }) => ({ blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }),
    getMetadata: async k => m.get(k) ?? null,
    getWithMetadata: async k => m.get(k) ?? null,
    set: async (k, data, { onlyIfNew, onlyIfMatch } = {}) => {
      if (onlyIfNew ? m.has(k) : m.get(k)?.etag !== onlyIfMatch) return { modified: false };
      m.set(k, { data, etag: `"${++n}"` }); return { modified: true, etag: `"${n}"` };
    },
    delete: async k => { m.delete(k); },
  };
};
const make = (email = 'Owner@example.com', extra = {}) => ({ store: memory(), owner: ['owner@example.com'], editors: ['owner@example.com', 'editor@example.com'], getUser: async () => email && { email }, checkOrigin: () => {}, speech: async () => 'Hello', ...extra });
const call = (d, method, path, body, headers) => handleJournal(new Request(`https://x.test/journal-api/${path}`, { method, headers, body: body && !(body instanceof Uint8Array) ? JSON.stringify(body) : body }), d);
const FILE = 'file/01234567-89ab-cdef-0123-456789abcdef-0';

test('only the owner can reach what is stored', async () => {
  const d = make();
  await call(d, 'PUT', 'month/2026-12', { days: { '2026-12-25': { text: 'secret' } } });
  await call(d, 'PUT', FILE, new Uint8Array([1, 2]));
  const before = JSON.stringify([...d.store.m.keys()]);
  for (const [email, status] of [[null, 401], ['stranger@example.com', 403], ['editor@example.com', 403]]) {
    const who = { ...make(email), store: d.store };
    for (const [m, p, b] of [['GET', 'month/2026-12'], ['GET', FILE], ['GET', 'goals'], ['PUT', 'month/2026-12', { days: {} }], ['DELETE', FILE]]) {
      const r = await call(who, m, p, b);
      assert.equal(r.status, status);
      assert.ok(!(await r.text()).includes('secret'));
    }
  }
  assert.equal(JSON.stringify([...d.store.m.keys()]), before);
});
test('another website editor gets the made-up sample, never real entries', async () => {
  const d = make('editor@example.com', {});
  d.store.list = d.store.getWithMetadata = () => { throw new Error('touched the store'); };
  const r = await (await call(d, 'GET', 'open')).json();
  assert.equal(r.demo, true); assert.equal(r.days.length, sample.days.length);
  assert.equal((await (await call(make(), 'GET', 'open')).json()).demo, undefined);
});
test('an older copy never replaces a newer one', async () => {
  const d = make();
  const { tag } = await (await call(d, 'PUT', 'goals', { goals: [] })).json();
  assert.equal((await call(d, 'PUT', 'goals', { goals: [1] })).status, 412);
  assert.equal((await call(d, 'PUT', 'goals', { goals: [1] }, { 'x-tag': tag })).status, 200);
  assert.equal((await call(d, 'PUT', 'goals', { goals: [2] }, { 'x-tag': tag })).status, 412);
  const r = await call(d, 'GET', 'goals');
  assert.deepEqual(await r.json(), { goals: [1] }); assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual((await (await call(d, 'GET', 'open')).json()).docs, ['goals']);
});
test('odd names, other origins, bad documents and huge files are refused', async () => {
  const d = make();
  for (const p of ['month/2026-13', 'file/x', '..%2fpost', 'career', 'post/a']) assert.equal((await call(d, 'PUT', p, { a: 1 })).status, 404);
  assert.equal((await call(d, 'PUT', 'goals', new Uint8Array([1]))).status, 400);
  assert.equal((await call(d, 'PUT', FILE, new Uint8Array(3_300_000))).status, 413);
  assert.equal((await call(make(undefined, { checkOrigin: () => { throw new Error(); } }), 'PUT', 'goals', { goals: [] })).status, 403);
  assert.equal(d.store.m.size, 0);
});
test('speech is sent in English and is never stored', async () => {
  const d = make();
  assert.deepEqual(await (await call(d, 'POST', 'speech', new Uint8Array([1]))).json(), { text: 'Hello' });
  assert.equal(d.store.m.size, 0);
  assert.equal((await call(make(undefined, { speech: null }), 'POST', 'speech', new Uint8Array([1]))).status, 503);
  assert.equal(cloudflareSpeech('', ''), null);
  let sent;
  const ok = cloudflareSpeech('acc', 'tok', async (url, o) => { sent = { url, ...o, body: JSON.parse(o.body) }; return Response.json({ result: { text: ' Hi. ' } }); });
  assert.equal(await ok(new Uint8Array([1, 2, 3]).buffer), 'Hi.');
  assert.match(sent.url, /accounts\/acc\/ai\/run\/@cf\/openai\/whisper-large-v3-turbo$/);
  assert.equal(sent.body.audio, 'AQID'); assert.equal(sent.body.language, 'en');
  await assert.rejects(cloudflareSpeech('a', 't', async () => new Response('', { status: 429 }))(new ArrayBuffer(1)), /limit/);
});
test('long recordings are cut in quiet places and lose nothing', () => {
  const d = new Float32Array(16000 * 150).fill(0.5);
  d.fill(0, 16000 * 55, 16000 * 56);
  const parts = cut(d);
  assert.equal(parts.reduce((n, p) => n + p.length, 0), d.length);
  assert.ok(parts[0].length >= 16000 * 55 && parts[0].length <= 16000 * 56);
  assert.ok(parts.every(p => p.length <= 16000 * 60 && wav(p).byteLength < 2_600_000));
  assert.equal(peaks(d).length, 64);
});
test('tidying drops the ums and rewords nothing', () => {
  assert.equal(tidy('So, um, we went out. uh he said ba ba. My umbrella broke.'), 'So, we went out. He said ba ba. My umbrella broke.');
});
test('no sample entry is in the public files', () => {
  const site = new URL('../site/', import.meta.url);
  const all = readdirSync(site, { recursive: true }).filter(f => /\.(html|js|json|css)$/.test(f)).map(f => readFileSync(new URL(f, site), 'utf8')).join('');
  for (const d of sample.days) assert.ok(!all.includes(d.text.slice(0, 40)));
});
