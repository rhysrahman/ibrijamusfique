import { login, logout, getUser, handleAuthCallback, acceptInvite, requestPasswordRecovery, updateUser, refreshSession } from './vendor/identity.js';
import { esc, niceDate, splitPost, loadContent } from './content.js';
import { PLACES } from './places.js';
const $ = id => document.getElementById(id);
const app = $('app');
let toastTimer;
const toast = t => { $('toast').textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 5000); };

const api = async (path, options = {}) => {
  await refreshSession().catch(() => null);
  const r = await fetch(`/api/${path}`, options);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || 'Something went wrong. Please try again.'), { status: r.status });
  return body;
};
const put = (path, data) => api(path, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });

/* Runs a form's action once at a time and shows what went wrong beside it. */
const onSubmit = (form, run) => form.addEventListener('submit', async e => {
  e.preventDefault();
  const b = form.querySelector('[type=submit]'), err = form.querySelector('.err');
  b.disabled = true; err.textContent = '';
  try { await run(); } catch (x) { err.textContent = x.message; }
  b.disabled = false;
});

/* Signing in */
const signIn = (message = '') => {
  $('out').hidden = true;
  app.innerHTML = `<form class="panel narrow" id="f"><h1>Sign in</h1><p class="hint">${esc(message) || 'Sign in to edit ibrija.com.'}</p><br>
<label for="email">Email</label><input id="email" type="email" autocomplete="username" required>
<label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required>
<p class="err" role="alert"></p><div class="acts"><button class="go" type="submit">Sign in</button><button class="plain" type="button" id="forgot">Forgot password</button></div></form>`;
  onSubmit($('f'), async () => { await login($('email').value.trim(), $('password').value); await start(); });
  $('forgot').onclick = async () => {
    if (!$('email').reportValidity()) return;
    try { await requestPasswordRecovery($('email').value.trim()); toast('Check your email for a link to set a new password.'); }
    catch (x) { toast(x.status === 429 ? 'An email was sent recently. Please check your inbox or try again in 15 minutes.' : x.message); }
  };
};
const choosePassword = (title, save) => {
  app.innerHTML = `<form class="panel narrow" id="f"><h1>${title}</h1><p class="hint">Use at least 10 characters.</p><br>
<label for="password">New password</label><input id="password" type="password" autocomplete="new-password" minlength="10" required>
<p class="err" role="alert"></p><button class="go" type="submit">Save password</button></form>`;
  onSubmit($('f'), async () => { await save($('password').value); await start(); });
};

/* Dashboard */
let data, tab = 'posts';
const start = async () => {
  if (!await getUser()) return signIn();
  try { await api('me'); }
  catch (x) {
    if (x.status !== 403 && x.status !== 401) throw x;
    await logout().catch(() => {});
    return signIn(x.message);
  }
  $('out').hidden = false;
  data = await loadContent();
  if (!data.online) throw new Error('The saved content could not be loaded, so editing is off for now. Please reload the page.');
  dashboard();
};
$('out').onclick = async () => { await logout().catch(() => {}); signIn(); };
const dashboard = () => {
  dirty = false;
  app.innerHTML = `<h1>Edit your website</h1><div class="tabs"><button class="plain" type="button" data-tab="posts" aria-pressed="${tab === 'posts'}">Blog posts</button><button class="plain" type="button" data-tab="career" aria-pressed="${tab === 'career'}">Career</button></div><div id="body"></div>`;
  app.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { if (leave()) { tab = b.dataset.tab; dashboard(); } }; });
  (tab === 'posts' ? postList : careerEditor)();
};

/* Leaving with unsaved changes takes a second press. */
let dirty = false, warned = 0;
const leave = () => {
  if (!dirty || Date.now() - warned < 5000) { warned = 0; return true; }
  warned = Date.now();
  toast('You have unsaved changes. Press again to leave without saving.');
  return false;
};
app.addEventListener('input', () => { dirty = !!$('body') || !!$('post'); });
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
/* Deleting takes a second press too. */
const twice = (b, label, run) => {
  let armed = false;
  const first = b.textContent;
  b.onclick = () => {
    if (armed) return run();
    armed = true; b.textContent = label;
    setTimeout(() => { armed = false; b.textContent = first; }, 4000);
  };
};

const postList = () => {
  $('body').innerHTML = `<button class="go" type="button" id="new">Write a new post</button>${data.posts.map(p => `<div class="panel item">${p.photos[0] ? `<img src="${esc(p.photos[0].src)}" alt="">` : ''}<div><strong>${esc(splitPost(p).head)}</strong><span class="hint">${esc(p.when || niceDate(p.date))}</span></div><button class="plain" type="button" data-id="${esc(p.id)}">Edit</button></div>`).join('') || '<p class="panel">No posts yet.</p>'}`;
  $('new').onclick = () => {
    const d = new Date();
    postEditor({ id: '', date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, title: '', text: '', country: '', photos: [] });
  };
  $('body').querySelectorAll('[data-id]').forEach(b => { b.onclick = () => postEditor(structuredClone(data.posts.find(p => p.id === b.dataset.id))); });
};

/* Phones take very large photos: shrink them here before sending. */
const shrink = async file => {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error(`"${file.name}" could not be opened. Please use a JPEG or PNG photo.`); }
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86)), w: c.width, h: c.height };
};

const postEditor = p => {
  const isNew = !p.id;
  const names = PLACES.map(([c, n]) => [c, n]).sort((a, b) => a[1].localeCompare(b[1]));
  app.innerHTML = `<button class="plain" type="button" id="back">Back to posts</button>
<form class="panel" id="post"><h2>${isNew ? 'New post' : 'Edit post'}</h2><br>
<label for="text">What would you like to share? <small>Leave an empty line between paragraphs.</small></label><textarea id="text" rows="12" required>${esc(p.text)}</textarea>
<label for="title">Title <small>Optional. Without one, your first paragraph becomes the heading.</small></label><input id="title" maxlength="160" value="${esc(p.title)}">
<label for="files">Photos</label><div class="pics" id="pics"></div><input id="files" type="file" accept="image/*" multiple>
<div class="two"><div><label for="date">Date</label><input id="date" type="date" value="${esc(p.date.length === 7 ? p.date + '-01' : p.date)}" required></div>
<div><label for="place">Country <small>Optional. Adds the photos to that country.</small></label><select id="place"><option value="">None</option>${names.map(([c, n]) => `<option value="${c}"${c === p.country ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div>
<p class="err" role="alert"></p>
<div class="savebar acts"><button class="go" type="submit">${isNew ? 'Publish' : 'Save changes'}</button>${isNew ? '' : '<button class="danger" type="button" id="del">Delete post</button>'}</div></form>`;
  scrollTo(0, 0);
  $('back').onclick = () => { if (leave()) dashboard(); };
  const pics = () => {
    $('pics').innerHTML = p.photos.map((x, i) => `<figure><img src="${esc(x.src)}" alt=""><input aria-label="Describe photo ${i + 1}" placeholder="Describe it" maxlength="200" value="${esc(x.alt)}" data-alt="${i}"><button class="danger" type="button" data-rm="${i}">Remove</button></figure>`).join('');
    $('pics').querySelectorAll('[data-alt]').forEach(n => { n.oninput = () => { p.photos[n.dataset.alt].alt = n.value; }; });
    $('pics').querySelectorAll('[data-rm]').forEach(n => { n.onclick = () => { p.photos.splice(+n.dataset.rm, 1); dirty = true; pics(); }; });
  };
  pics();
  const files = $('files'), save = app.querySelector('[type=submit]'), label = save.textContent;
  files.onchange = async () => {
    save.disabled = files.disabled = true; save.textContent = 'Uploading photos...';
    try {
      for (const f of files.files) {
        if (p.photos.length >= 12) throw new Error('A post can have up to 12 photos.');
        const { blob, w, h } = await shrink(f);
        const { src } = await api('images', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: blob });
        p.photos.push({ src, w, h, alt: '' });
        dirty = true; pics();
      }
    } catch (x) { toast(x.message); }
    files.value = ''; save.disabled = files.disabled = false; save.textContent = label;
  };
  onSubmit($('post'), async () => {
    /* A post dated only by month keeps that unless the date was changed. */
    const date = p.date.length === 7 && $('date').value === `${p.date}-01` ? p.date : $('date').value;
    const id = p.id || `${date}-${crypto.randomUUID().slice(0, 8)}`;
    const saved = await put(`posts/${id}`, { ...p, date, when: date === p.date ? p.when : '', title: $('title').value, text: $('text').value, country: $('place').value });
    data.posts = [saved, ...data.posts.filter(x => x.id !== id)].sort((a, b) => b.date.localeCompare(a.date));
    tab = 'posts'; dashboard();
    toast(isNew ? 'Published. It is on your website now.' : 'Saved. Your website is updated.');
  });
  if (!isNew) twice($('del'), 'Press again to delete', async () => {
    try {
      await api(`posts/${p.id}`, { method: 'DELETE' });
      data.posts = data.posts.filter(x => x.id !== p.id);
      dashboard(); toast('Post deleted.');
    } catch (x) { toast(x.message); }
  });
};

const careerEditor = () => {
  const list = structuredClone(data.career);
  const field = (path, label, value, extra = '') => `<div><label for="${path}">${label}</label><input id="${path}" data-f="${path}" value="${esc(value)}" ${extra}></div>`;
  const draw = () => {
    $('body').innerHTML = `<form id="career"><button class="plain" type="button" data-do="addjob">Add a workplace</button>${list.map((c, i) => `<section class="panel"><div class="acts"><h2>${esc(c.company) || 'New workplace'}</h2></div><br>
<div class="two">${field(`${i}.company`, 'Workplace', c.company, 'required maxlength="120"')}${field(`${i}.place`, 'Location', c.place, 'maxlength="120"')}</div>${field(`${i}.span`, 'Type and time there', c.span, 'maxlength="80" placeholder="Full-time • 2 years"')}
${c.roles.map((r, j) => `<div class="role-edit"><div class="two">${field(`${i}.roles.${j}.title`, 'Role', r.title, 'required maxlength="160"')}${field(`${i}.roles.${j}.when`, 'Dates', r.when, 'maxlength="80" placeholder="Aug 2026 - Present"')}</div>
<label for="${i}.roles.${j}.text">What you did</label><textarea id="${i}.roles.${j}.text" data-f="${i}.roles.${j}.text" rows="4">${esc(r.text)}</textarea>
<div class="two">${field(`${i}.roles.${j}.note`, 'Note <small>For example On-site</small>', r.note, 'maxlength="80"')}${field(`${i}.roles.${j}.battery`, 'Year on the battery <small>Empty hides it</small>', r.battery, 'inputmode="numeric" pattern="[0-9]{4}" title="A year, such as 2026"')}</div>
${c.roles.length > 1 ? `<button class="danger" type="button" data-do="rmrole" data-i="${i}" data-j="${j}">Remove this role</button>` : ''}</div>`).join('')}
<br><div class="acts"><button class="plain" type="button" data-do="addrole" data-i="${i}">Add a role</button>${i ? `<button class="plain" type="button" data-do="up" data-i="${i}">Move up</button>` : ''}${list.length > 1 ? `<button class="danger" type="button" data-do="rmjob" data-i="${i}">Remove workplace</button>` : ''}</div></section>`).join('')}
<div class="savebar acts"><button class="go" type="submit">Save career</button><p class="err" role="alert"></p></div></form>`;
    $('body').querySelectorAll('[data-f]').forEach(n => {
      n.oninput = () => { const k = n.dataset.f.split('.'), last = k.pop(); k.reduce((o, x) => o[x], list)[last] = n.value; };
    });
    const role = () => ({ id: '', title: '', when: '', note: '', text: '', battery: '' });
    const change = f => { f(); dirty = true; draw(); };
    $('body').querySelectorAll('[data-do]').forEach(b => {
      const i = +b.dataset.i, j = +b.dataset.j;
      const run = {
        addjob: () => list.unshift({ company: '', place: '', span: '', flag: '', roles: [role()] }),
        addrole: () => list[i].roles.unshift(role()),
        up: () => list.splice(i - 1, 0, ...list.splice(i, 1)),
        rmrole: () => list[i].roles.splice(j, 1),
        rmjob: () => list.splice(i, 1),
      }[b.dataset.do];
      if (b.dataset.do.startsWith('rm')) twice(b, 'Press again to remove', () => change(run));
      else b.onclick = () => change(run);
    });
    onSubmit($('career'), async () => { data.career = await put('career', list); dashboard(); toast('Saved. Your website is updated.'); });
  };
  draw();
};

try {
  const cb = await handleAuthCallback();
  if (cb) history.replaceState(null, '', location.pathname);
  if (cb?.type === 'invite' && cb.token) choosePassword('Welcome', pw => acceptInvite(cb.token, pw));
  else if (cb?.type === 'recovery') choosePassword('Set a new password', pw => updateUser({ password: pw }));
  else await start();
} catch (x) {
  if (/token|expired|not found/i.test(x.message)) signIn('That link has expired or was already used. Sign in, or press "Forgot password" for a new one.');
  else app.innerHTML = `<div class="panel narrow"><h1>Not ready yet</h1><p>${esc(x.message)}</p></div>`;
}
