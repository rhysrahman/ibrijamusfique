import { sample } from './journal-sample.mjs';

/* Everything the public pages read and the admin page writes.
   Storage keys: career, post/<id>, image/<id>. */
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, error) => json({ error }, status);
const ID = /^[a-z0-9-]{1,80}$/;
const MAX_IMAGE = 4_000_000;

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const imageSrc = v => (typeof v === 'string' && /^(\/api\/images\/[a-z0-9-]{1,80}|\/?images\/[a-z0-9-]{1,80}\.webp)$/.test(v) ? v : '');
const size = v => (Number.isInteger(v) && v > 0 && v < 20000 ? v : 0);

export function cleanPost(p, id) {
  const date = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(p?.date) ? p.date : '';
  const post = {
    id, date,
    when: text(p?.when, 40), // shown instead of the date when only a rough one is known
    source: text(p?.source, 120), // who wrote it, when the post is one she shared
    title: text(p?.title, 160),
    text: text(p?.text, 20000),
    country: /^[A-Z]{2}$/.test(p?.country) ? p.country : '',
    photos: (Array.isArray(p?.photos) ? p.photos : []).slice(0, 12)
      .map(x => ({ src: imageSrc(x?.src), w: size(x?.w), h: size(x?.h), alt: text(x?.alt, 200) }))
      .filter(x => x.src && x.w && x.h),
  };
  if (!date) return { error: 'Please choose a date.' };
  if (!post.text) return { error: 'Please write something in the post.' };
  return { post };
}

export function cleanCareer(list) {
  if (!Array.isArray(list) || !list.length || list.length > 40) return { error: 'The career list is empty or too long.' };
  const used = new Set();
  const career = [];
  for (const c of list) {
    const company = text(c?.company, 120);
    if (!company) return { error: 'Every workplace needs a name.' };
    const roles = [];
    for (const r of Array.isArray(c.roles) ? c.roles.slice(0, 20) : []) {
      const title = text(r?.title, 160);
      if (!title) return { error: `Every role at ${company} needs a title.` };
      let id = typeof r.id === 'string' && ID.test(r.id) ? r.id : `${company} ${title}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'role';
      while (used.has(id)) id += '-2';
      used.add(id);
      roles.push({ id, title, when: text(r.when, 80), note: text(r.note, 80), text: text(r.text, 3000), battery: /^\d{4}$/.test(r.battery) ? r.battery : '' });
    }
    if (!roles.length) return { error: `${company} needs at least one role.` };
    career.push({ company, place: text(c.place, 120), span: text(c.span, 80), flag: /^(no|se|in)$/.test(c.flag) ? c.flag : '', roles });
  }
  return { career };
}

export function imageType(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  const s = String.fromCharCode(...b.slice(0, 12));
  return s.startsWith('RIFF') && s.endsWith('WEBP') ? 'image/webp' : '';
}

export async function handle(req, { store, getUser, checkOrigin, editors }) {
  const [what, id, extra] = new URL(req.url).pathname.replace(/^\/api\//, '').split('/');
  if (extra !== undefined || (id && !ID.test(id))) return fail(404, 'Not found');
  const { method } = req;

  if (method === 'GET' && what === 'content' && !id) {
    const { blobs } = await store.list({ prefix: 'post/' });
    const [career, ...posts] = await Promise.all([store.get('career', { type: 'json' }), ...blobs.map(b => store.get(b.key, { type: 'json' }))]);
    return json({ career, posts: posts.filter(Boolean) });
  }
  if (method === 'GET' && what === 'images' && id) {
    const found = await store.getWithMetadata(`image/${id}`, { type: 'arrayBuffer' });
    if (!found) return fail(404, 'Not found');
    return new Response(found.data, { headers: { 'content-type': found.metadata.type, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } });
  }

  /* From here on, only a signed-in editor. */
  const user = await getUser();
  if (!user) return fail(401, 'Please sign in.');
  /* user.confirmedAt is not checked: getUser() omits it when it falls back to the token's claims,
     and Identity only issues tokens to people who have confirmed their address. */
  if (!editors.includes((user.email || '').trim().toLowerCase())) return fail(403, `You are signed in as ${user.email || 'an account with no email address'}, which cannot edit the website.`);
  if (method === 'GET' && what === 'me') return json({ email: user.email });
  /* The journal demo: made-up entries only. The real journal needs its own list of who may open it. */
  if (method === 'GET' && what === 'journal' && !id) return json(sample);

  try { checkOrigin(req); } catch { return fail(403, 'Request blocked.'); }

  if (what === 'images' && method === 'POST' && !id) {
    if (Number(req.headers.get('content-length')) > MAX_IMAGE) return fail(413, 'That photo is too large.');
    const data = await req.arrayBuffer();
    if (data.byteLength > MAX_IMAGE) return fail(413, 'That photo is too large.');
    const type = imageType(new Uint8Array(data.slice(0, 12)));
    if (!type) return fail(415, 'Please use a JPEG, PNG or WebP photo.');
    const key = crypto.randomUUID();
    await store.set(`image/${key}`, data, { metadata: { type } });
    return json({ src: `/api/images/${key}` }, 201);
  }
  if ((what === 'posts' && id && method === 'PUT') || (what === 'career' && !id && method === 'PUT')) {
    let body;
    try { body = await req.json(); } catch { return fail(400, 'That could not be read.'); }
    const { error, post, career } = what === 'posts' ? cleanPost(body, id) : cleanCareer(body);
    if (error) return fail(400, error);
    await store.setJSON(what === 'posts' ? `post/${id}` : 'career', post || career);
    return json(post || career);
  }
  if (what === 'posts' && id && method === 'DELETE') {
    /* A marker, so that a post that ships with the site stays hidden too. */
    await store.setJSON(`post/${id}`, { id, deleted: true });
    return json({ ok: true });
  }
  return fail(404, 'Not found');
}
