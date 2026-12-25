/* The private journal: its own storage, which no public page or blog code reads.
   Only the owner's account can reach it. Keys: month/<yyyy-mm>, goals, him, file/<uuid>-<part>.
   A recording also passes through /speech on its way to be written down; that step stores and logs nothing. */
import { sample } from './journal-sample.mjs';

const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (body, status = 200) => Response.json(body, { status, headers });
const fail = (status, error) => json({ error }, status);
const MAX_PART = 3_200_000, MAX_SPEECH = 2_600_000;
const KEY = /^(goals|him|month\/\d{4}-(0[1-9]|1[0-2])|file\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-\d{1,3})$/;

export async function handleJournal(req, { store, getUser, checkOrigin, owner, editors, speech }) {
  const user = await getUser();
  if (!user) return fail(401, 'Please sign in.');
  const email = (user.email || '').trim().toLowerCase();
  const isOwner = owner.includes(email);
  if (!isOwner && !editors.includes(email)) return fail(403, 'That account cannot open this journal.');

  const key = new URL(req.url).pathname.replace(/^\/journal-api\//, '');
  const { method } = req;
  if (method !== 'GET') { try { checkOrigin(req); } catch { return fail(403, 'Request blocked.'); } }
  const body = async max => {
    if (Number(req.headers.get('content-length')) > max) return null;
    const data = await req.arrayBuffer();
    return data.byteLength && data.byteLength <= max ? data : null;
  };

  if (key === 'speech' && method === 'POST') {
    if (!speech) return fail(503, 'Turning speech into text is not switched on yet.');
    const audio = await body(MAX_SPEECH);
    if (!audio) return fail(413, 'That piece of the recording is too large.');
    try { return json({ text: await speech(audio) }); }
    catch (x) { return fail(502, x.message === 'limit' ? 'Today\'s free allowance for writing down recordings is used up. Try again tomorrow.' : 'The recording could not be written down just now.'); }
  }

  /* Other editors of the website see the made-up sample and cannot reach the store at all. */
  if (!isOwner) return key === 'open' && method === 'GET' ? json({ demo: true, ...sample }) : fail(403, 'That account cannot open this journal.');

  if (key === 'open' && method === 'GET') {
    const [{ blobs: months }, others] = await Promise.all([store.list({ prefix: 'month/' }), Promise.all(['goals', 'him'].map(async k => ((await store.getMetadata(k)) ? [k] : [])))]);
    return json({ docs: [...months.map(b => b.key), ...others.flat()] });
  }
  if (!KEY.test(key)) return fail(404, 'Not found');

  if (method === 'GET') {
    const found = await store.getWithMetadata(key, { type: 'arrayBuffer' });
    if (!found) return fail(404, 'Not found');
    return new Response(found.data, { headers: { ...headers, 'content-type': 'application/octet-stream', 'x-tag': found.etag ?? '' } });
  }
  if (method === 'PUT') {
    const data = await body(MAX_PART);
    if (!data) return fail(413, 'That is too large to save.');
    if (!key.startsWith('file/')) { try { JSON.parse(new TextDecoder().decode(data)); } catch { return fail(400, 'That could not be read.'); } }
    /* Never overwrite something this device has not seen, or two devices could undo each other. */
    const tag = req.headers.get('x-tag');
    const { modified, etag } = await store.set(key, data, tag ? { onlyIfMatch: tag } : { onlyIfNew: true });
    return modified ? json({ tag: etag ?? '' }) : fail(412, 'This was changed on another device.');
  }
  if (method === 'DELETE' && key.startsWith('file/')) {
    await store.delete(key);
    return json({ ok: true });
  }
  return fail(404, 'Not found');
}

/* Workers AI keeps neither the audio nor the text of a plain request:
   https://developers.cloudflare.com/workers-ai/platform/data-usage/ */
export const cloudflareSpeech = (account, token, fetcher = fetch) => (account && token ? async audio => {
  const r = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/@cf/openai/whisper-large-v3-turbo`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ audio: Buffer.from(audio).toString('base64'), language: 'en', vad_filter: true, condition_on_previous_text: false }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!r.ok) { console.error('Speech service answered', r.status); throw new Error(r.status === 429 ? 'limit' : 'failed'); }
  const { result } = await r.json();
  if (typeof result?.text !== 'string') throw new Error('failed');
  return result.text.trim();
} : null);
