/* Where days, goals, recordings and photos are kept. `remote` saves to Ibrija's private storage;
   `sample` keeps everything in memory and forgets it when the page closes. Both offer the same functions.
   Documents: month/<yyyy-mm> { days: { date: day } }, goals { goals: [] }, him { name, born }. */
import { refreshSession } from './vendor/identity.js';
const PART = 3_000_000;
const empty = name => (name === 'goals' ? { goals: [] } : name === 'him' ? { name: '', born: '' } : { days: {} });

export const call = async (path, options = {}) => {
  await refreshSession().catch(() => null);
  let r;
  try { r = await fetch(`/journal-api/${path}`, options); }
  catch { throw new Error('There is no connection right now. Please try again.'); }
  if (r.ok) return r;
  const { error } = await r.json().catch(() => ({}));
  throw Object.assign(new Error(error || 'Something went wrong. Please try again.'), { status: r.status });
};
const speech = async wav => (await (await call('speech', { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: wav })).json()).text;

export const remote = names => {
  const docs = new Map(), tags = new Map();
  let queue = Promise.resolve();
  const load = async name => {
    try {
      const r = await call(name);
      docs.set(name, await r.json()); tags.set(name, r.headers.get('x-tag'));
    } catch (x) {
      if (x.status !== 404) throw x;
      docs.set(name, empty(name)); tags.delete(name);
    }
  };
  /* Applies `edit` to the newest copy. If another device saved first, fetches that and applies it again. */
  const change = async (name, edit) => {
    for (let i = 0; i < 5; i++) {
      const next = structuredClone(docs.get(name) ?? empty(name));
      edit(next);
      try {
        const r = await call(name, { method: 'PUT', headers: { 'content-type': 'application/json', ...(tags.get(name) && { 'x-tag': tags.get(name) }) }, body: JSON.stringify(next) });
        docs.set(name, next); tags.set(name, (await r.json()).tag);
        return;
      } catch (x) {
        if (x.status !== 412) throw x;
        await load(name);
      }
    }
    throw new Error('This could not be saved because another device is saving too. Please try again.');
  };
  return {
    docs, speech,
    ready: () => Promise.all(names.map(load)),
    change: (name, edit) => { const p = queue.then(() => change(name, edit)); queue = p.catch(() => {}); return p; },
    async addFile(blob) {
      const id = crypto.randomUUID(), parts = Math.ceil(blob.size / PART);
      for (let i = 0; i < parts; i++) await call(`file/${id}-${i}`, { method: 'PUT', body: await blob.slice(i * PART, (i + 1) * PART).arrayBuffer() });
      return { id, parts, type: blob.type };
    },
    file: async ({ id, parts, type }) => new Blob(await Promise.all(Array.from({ length: parts }, async (_, i) => (await call(`file/${id}-${i}`)).arrayBuffer())), { type }),
    async removeFile({ id, parts }) { await Promise.all(Array.from({ length: parts }, (_, i) => call(`file/${id}-${i}`, { method: 'DELETE' }))); },
  };
};

export const sample = ({ days, goals, him }, dateOf) => {
  const docs = new Map(), files = new Map();
  const addFile = async blob => { const id = crypto.randomUUID(); files.set(id, blob); return { id, parts: 1, type: blob.type }; };
  return {
    docs, speech, addFile,
    async ready() {
      for (const { ago, secs, said, photos, ...d } of days) {
        const date = dateOf(ago), m = `month/${date.slice(0, 7)}`;
        if (!docs.has(m)) docs.set(m, empty(m));
        const pictures = [];
        for (const { svg, ...p } of photos) {
          const f = await addFile(new Blob([svg.replace('<svg', '<svg width="1600" height="1200"')], { type: 'image/svg+xml' }));
          pictures.push({ ...p, full: f, thumb: f, w: 1600, h: 1200 });
        }
        docs.get(m).days[date] = { ...d, notes: [{ secs, said }], photos: pictures };
      }
      docs.set('goals', { goals: goals.map((g, i) => ({ id: `g${i}`, text: g.text, by: dateOf(-g.in), done: g.done == null ? '' : dateOf(g.done), dropped: false, why: [] })) });
      docs.set('him', { name: him.name, born: dateOf(him.ago) });
    },
    async change(name, edit) { const next = structuredClone(docs.get(name) ?? empty(name)); edit(next); docs.set(name, next); },
    file: async ({ id }) => files.get(id),
    removeFile: async ({ id }) => { files.delete(id); },
  };
};
