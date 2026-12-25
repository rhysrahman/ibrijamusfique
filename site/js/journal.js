/* The private journal: signing in, the pages. This file is public and holds no entries. */
import { login, logout, getUser } from './vendor/identity.js';
import { esc } from './content.js';
import { shrink } from './photo.js';
import { call, remote, sample } from './journal-store.js';
import { startRecording, samples, peaks, seconds, cut, wav, tidy, MAX_SECONDS } from './journal-audio.js';
const $ = id => document.getElementById(id);
const app = $('app'), sheet = $('sheet');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Dates are plain yyyy-mm-dd text, so they never shift with the time zone. */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const at = date => new Date(`${date}T12:00`);
const show = (date, o) => at(date).toLocaleDateString('en-GB', o);
const long = date => show(date, { weekday: 'long', day: 'numeric', month: 'long', ...(date.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) });
const short = date => show(date, { day: 'numeric', month: 'short' });
const daysAgo = n => { const d = at(today()); d.setDate(d.getDate() - n); return iso(d); };
const length = s => (s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

let toastTimer;
const toast = t => { $('toast').textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 6000); };
/* Anything not saved yet: leaving the page asks first. */
let busy = 0;
addEventListener('beforeunload', e => { if (busy || $('edit-form')) e.preventDefault(); });
const working = async run => { busy++; try { return await run(); } finally { busy--; } };

const onSubmit = (form, run) => form.addEventListener('submit', async e => {
  e.preventDefault();
  const b = form.querySelector('[type=submit]'), err = form.querySelector('.err'), label = b.textContent;
  b.disabled = true; b.textContent = 'One moment...'; err.textContent = '';
  try { await run(); } catch (x) { err.textContent = x.message.replace(/^invalid_grant: /, ''); }
  b.disabled = false; b.textContent = label;
});
const twice = (b, label, run) => {
  let armed = false;
  const first = b.textContent;
  b.onclick = () => {
    if (armed) return run();
    armed = true; b.textContent = label;
    setTimeout(() => { armed = false; b.textContent = first; }, 4000);
  };
};

/* ---- Getting in ---- */
const signIn = (message = '') => {
  app.innerHTML = `<form class="gate" id="f"><h1>This journal is private</h1><p>${esc(message) || 'Sign in with the same email and password you use to edit ibrija.com.'}</p>
<label for="email">Email</label><input id="email" type="email" autocomplete="username" required>
<label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required>
<p class="err" role="alert"></p><button class="go" type="submit">Sign in</button><a class="text-link" href="admin.html">Set or reset your password</a></form>`;
  onSubmit($('f'), async () => { await login($('email').value.trim(), $('password').value); await start(); });
};
const signOut = async message => {
  await logout().catch(() => {});
  store = null;
  signIn(message);
};

const start = async () => {
  if (!await getUser()) return signIn();
  let info;
  try { info = await (await call('open')).json(); }
  catch (x) {
    if (x.status === 401 || x.status === 403) return signOut(x.status === 401 ? 'Please sign in again.' : x.message);
    throw x;
  }
  await enter(info.demo ? sample(info, daysAgo) : remote(info.docs), !!info.demo);
};

/* ---- The journal ---- */
let store, demo = false, view = 'days', month, open, exact = false;
const enter = async (s, isDemo = false) => {
  await s.ready();
  store = s; demo = isDemo; urls.clear(); view = 'days'; exact = false;
  open = due() ?? today(); month = open.slice(0, 7);
  page();
};
const entries = () => [...store.docs].flatMap(([k, m]) => (k.startsWith('month/') ? Object.entries(m.days) : [])).sort((a, b) => a[0].localeCompare(b[0]));
const get = date => store.docs.get(`month/${date.slice(0, 7)}`)?.days[date];
const due = () => entries().find(([, d]) => !d.checked)?.[0];
const blank = () => ({ title: '', text: '', first: '', checked: false, notes: [], photos: [] });
/* Every change goes through here: it saves, then redraws. */
const change = (date, edit) => working(() => store.change(`month/${date.slice(0, 7)}`, ({ days }) => {
  const d = days[date] ??= blank();
  edit(d);
  if (!d.text && !d.title && !d.first && !d.notes.length && !d.photos.length) delete days[date];
}));

/* Opened files are kept for as long as the page is, so nothing is fetched twice. */
const urls = new Map();
const urlOf = f => { if (!urls.has(f.id)) { const p = store.file(f).then(b => URL.createObjectURL(b)); p.catch(() => urls.delete(f.id)); urls.set(f.id, p); } return urls.get(f.id); };
const fill = root => {
  const load = async img => { try { img.src = await urlOf(JSON.parse(img.dataset.file)); } catch { img.closest('button')?.classList.add('missing'); } };
  const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { near.unobserve(e.target); load(e.target); } }, { rootMargin: '400px' });
  root.querySelectorAll('img[data-file]').forEach(i => near.observe(i));
};

const titleOf = d => {
  if (d.title) return d.title;
  const s = d.text.split(/[.!?\n]/)[0].trim();
  if (s) return s.length <= 52 ? s : `${s.slice(0, 52).replace(/\s+\S*$/, '')}...`;
  return d.notes.length ? 'A voice note' : d.photos.length ? 'Photos' : 'An empty day';
};
const guess = (seed, n) => { let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return Array.from({ length: n }, () => { h = (h * 1103515245 + 12345) >>> 0; return 20 + (h >>> 16) % 80; }); };
const wave = (list, n) => {
  const w = list.length / n;
  return `<span class="wave" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="height:${Math.max(8, list[Math.floor((i + 0.5) * w)])}%"></i>`).join('')}</span>`;
};
const waveOf = (note, date, n) => wave(note.peaks?.length ? note.peaks : guess(date + note.secs, 64), n);

const VIEWS = [['days', 'Days'], ['goals', 'Goals'], ['album', 'Album'], ['him', 'My son']];
const page = () => {
  app.innerHTML = `${demo ? '<p class="demo"><strong>This is the preview.</strong> Your account cannot open Ibrija\'s journal. These days are made up, and anything you add here disappears when you close the page.</p>' : ''}
<header class="head"><h1>Journal</h1><nav class="switch views" aria-label="Journal">${VIEWS.map(([v, name]) => `<button type="button" data-view="${v}">${name}</button>`).join('')}</nav></header>
<div id="view"></div>
<footer class="foot-links"><a href="admin.html">Edit the public website</a><button type="button" id="out">Sign out</button></footer>`;
  app.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => { if (!leaveEdit()) return; view = b.dataset.view; draw(); }; });
  $('out').onclick = () => leaveEdit() && signOut();
  draw();
};
const draw = () => {
  app.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  if (view !== 'days') return ({ goals: goalsView, album, him: himView })[view]();
  $('view').innerHTML = `<div class="book"><div id="ask"></div><aside><div class="add"><button class="go" type="button" id="talk">Record today</button><button class="plain" type="button" id="snap">Add photos to today</button></div><section id="weeks" aria-label="Your days"></section><section id="soon"></section></aside><article id="day" tabindex="-1"></article></div>`;
  $('talk').onclick = () => leaveEdit() && record(today());
  $('snap').onclick = () => leaveEdit() && addPhotos(today());
  ask(); weeks(); soon(); day();
};
/* Leaving half-written text takes a second press. */
let warned = 0;
const leaveEdit = () => {
  if (!$('edit-form') || Date.now() - warned < 5000) { warned = 0; return true; }
  warned = Date.now(); toast('Your text is not saved yet. Press again to leave without saving.');
  return false;
};
const go = date => {
  if (!leaveEdit()) return;
  $('edit-form')?.remove();
  open = date; month = date.slice(0, 7); exact = false;
  if (view !== 'days') { view = 'days'; draw(); } else { weeks(); day(); }
  $('day').focus({ preventScroll: true });
  const top = $('day').getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * 0.4) scrollTo({ top: top + scrollY - 12, behavior: calm ? 'auto' : 'smooth' });
};
/* After a save: redraw what is on screen, but never over text being written. */
const refresh = () => { if (!store || !$('view')) return; if (view !== 'days') return $('goal')?.value ? undefined : draw(); if ($('weeks')) { ask(); weeks(); soon(); if (!$('edit-form')) day(); } };

const step = n => { const d = at(`${month}-01`); d.setMonth(d.getMonth() + n); month = iso(d).slice(0, 7); weeks(); };
const weeks = () => {
  const focused = document.activeElement?.dataset?.day, now = today(), all = entries();
  const left = all.filter(([, d]) => !d.checked).length;
  const first = (at(`${month}-01`).getDay() + 6) % 7, count = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
  const cells = Array.from({ length: count }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`, d = get(date), place = i ? '' : ` style="grid-column:${first + 1}"`;
    if (date > now) return `<span class="later"${place}><b>${i + 1}</b></span>`;
    const marks = !d ? '' : d.notes.length ? wave(d.notes[0].peaks?.length ? d.notes[0].peaks : guess(date, 64), 7) : '<span class="dot"></span>';
    return `<button type="button" data-day="${date}" class="${d ? (d.checked ? 'done' : 'todo') : 'none'}${date === now ? ' now' : ''}" aria-pressed="${date === open}"${place} aria-label="${long(date)}, ${d ? (d.checked ? 'checked off' : 'not checked off yet') : 'empty'}"><b>${i + 1}</b>${marks}</button>`;
  });
  $('weeks').innerHTML = `<h2>${!all.length ? 'Your first day' : left ? `${left} ${left === 1 ? 'day' : 'days'} to look back on` : 'You are all caught up'}</h2><p class="soft">${all.length ? `${all.length - left} of ${all.length} days checked off` : 'Press record and talk for a minute. That is all it takes.'}</p>
<div class="month"><button type="button" id="prev" aria-label="Earlier month">&lsaquo;</button><strong aria-live="polite">${show(`${month}-01`, { month: 'long', year: 'numeric' })}</strong><button type="button" id="later" aria-label="Later month"${month >= now.slice(0, 7) ? ' disabled' : ''}>&rsaquo;</button></div>
<div class="names" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span>${x}</span>`).join('')}</div><div class="grid">${cells.join('')}</div>`;
  $('prev').onclick = () => { step(-1); $('prev').focus(); };
  $('later').onclick = () => { step(1); ($('later').disabled ? $('prev') : $('later')).focus(); };
  $('weeks').querySelectorAll('[data-day]').forEach(b => { b.onclick = () => go(b.dataset.day); });
  if (focused) $('weeks').querySelector(`[data-day="${focused}"]`)?.focus({ preventScroll: true });
};
/* ---- Goals ---- */
const goals = () => store.docs.get('goals')?.goals ?? [];
const live = g => !g.done && !g.dropped;
/* Past its date, not done, and she has not said why since. */
const missed = g => live(g) && g.by < today() && !g.why.some(w => w.date > g.by);
const byDate = (a, b) => a.by.localeCompare(b.by);
const changeGoal = (id, edit) => working(() => store.change('goals', doc => { const g = doc.goals.find(x => x.id === id); if (g) edit(g); }));
const until = date => { const n = Math.round((at(date) - at(today())) / 864e5); return n < 0 ? `was due ${short(date)}` : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : n < 15 ? `${n} days left` : `by ${short(date)}`; };

const askCard = g => `<div class="ask" data-goal="${esc(g.id)}"><p class="soft">Due ${long(g.by)}</p><h2>${esc(g.text)}</h2><p>Did it happen? If not, say what got in the way. It is saved in today's entry too.</p>
<div class="acts"><button class="go" type="button" data-do="done">Yes, it is done</button><button class="plain" type="button" data-do="say">Not yet, say why</button><button class="plain" type="button" data-do="write">Not yet, write why</button></div></div>`;
const wireGoals = root => root.querySelectorAll('[data-goal]').forEach(card => {
  const g = goals().find(x => x.id === card.dataset.goal);
  const run = {
    done: async () => { await changeGoal(g.id, x => { x.done = today(); }); refresh(); toast('Done. Well done.'); },
    undo: async () => { await changeGoal(g.id, x => { x.done = ''; x.dropped = false; }); refresh(); },
    drop: async () => { await changeGoal(g.id, x => { x.dropped = true; }); refresh(); toast('Let go. You can bring it back below.'); },
    say: () => record(today(), g),
    write: () => form(`<label for="why">What got in the way?</label><textarea id="why" rows="4" required></textarea>`, async () => {
      const text = $('why').value.trim();
      if (!text) throw new Error('Write a few words first.');
      const date = today();
      await change(date, d => { d.text = [d.text, `About my goal "${g.text}": ${text}`].filter(Boolean).join('\n\n'); d.checked = false; });
      await changeGoal(g.id, x => { x.why.push({ date, text }); });
    }),
    move: () => form(`<label for="by">New date</label><input id="by" type="date" min="${today()}" required>`, async () => { const by = $('by').value; await changeGoal(g.id, x => { x.by = by; }); }),
  };
  const form = (fields, save) => {
    card.querySelector('.acts').outerHTML = `<form id="edit-form">${fields}<p class="err" role="alert"></p><div class="acts"><button class="go" type="submit">Save</button><button class="plain" type="button" id="cancel">Cancel</button></div></form>`;
    $('edit-form').querySelector('input,textarea').focus();
    const close = () => { $('edit-form')?.remove(); draw(); };
    $('cancel').onclick = close;
    onSubmit($('edit-form'), async () => { await save(); close(); });
  };
  card.querySelectorAll('[data-do]').forEach(b => {
    if (b.dataset.do === 'delete') twice(b, 'Press again to delete', () => attempt(async () => { await working(() => store.change('goals', doc => { doc.goals = doc.goals.filter(x => x.id !== g.id); })); refresh(); }));
    else b.onclick = () => leaveEdit() && attempt(run[b.dataset.do]);
  });
  card.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => go(b.dataset.day); });
});
const ask = () => {
  const g = goals().filter(missed).sort(byDate)[0];
  if ($('ask').querySelector('#edit-form')) return;
  $('ask').innerHTML = g ? askCard(g) : '';
  wireGoals($('ask'));
};
const soon = () => {
  const list = goals().filter(g => live(g) && !missed(g)).sort(byDate).slice(0, 3);
  $('soon').innerHTML = `<h2>Goals</h2>${list.length ? `<ul class="rows">${list.map(g => `<li><span>${esc(g.text)}</span><span class="soft">${until(g.by)}</span></li>`).join('')}</ul>` : ''}<button class="small" type="button" id="all-goals">${list.length ? 'See all goals' : 'Set a goal'}</button>`;
  $('all-goals').onclick = () => { if (leaveEdit()) { view = 'goals'; draw(); scrollTo(0, 0); } };
};
const goalsView = () => {
  if ($('goal-list') && $('edit-form')) return;
  const all = goals(), late = all.filter(missed).sort(byDate), now = all.filter(g => live(g) && !missed(g)).sort(byDate), past = all.filter(g => !live(g)).sort((a, b) => b.by.localeCompare(a.by));
  const why = g => g.why.map(w => `<p class="why"><button class="small" type="button" data-day="${w.date}">${short(w.date)}</button> ${esc(w.text) || 'You recorded why.'}</p>`).join('');
  $('view').innerHTML = `<form class="new-goal" id="goal-form"><div><label for="goal">What do you want to get done?</label><input id="goal" maxlength="160" required placeholder="Finish the novel by my bed"></div><div><label for="goal-by">By when?</label><input id="goal-by" type="date" min="${today()}" required></div><button class="go" type="submit">Add goal</button><p class="err" role="alert"></p></form>
<div id="goal-list">${late.map(askCard).join('')}
${now.map(g => `<section class="goal" data-goal="${esc(g.id)}"><div><h2>${esc(g.text)}</h2><p class="soft">${until(g.by)}</p>${why(g)}</div><div class="acts"><button class="go" type="button" data-do="done">Done</button><button class="plain" type="button" data-do="move">Change date</button><button class="small" type="button" data-do="drop">Let it go</button></div></section>`).join('')}
${!late.length && !now.length ? '<p class="empty">Set one small goal and a date. When the date comes, your journal asks how it went.</p>' : ''}
${past.length ? `<h2 class="past-title">Behind you</h2>${past.map(g => `<section class="goal past" data-goal="${esc(g.id)}"><div><h3>${esc(g.text)}</h3><p class="soft">${g.done ? `Done on ${long(g.done)}` : 'Let go'}</p>${why(g)}</div><div class="acts"><button class="small" type="button" data-do="undo">Bring it back</button><button class="small" type="button" data-do="delete">Delete</button></div></section>`).join('')}` : ''}</div>`;
  wireGoals($('goal-list'));
  onSubmit($('goal-form'), async () => {
    const g = { id: crypto.randomUUID(), text: $('goal').value.trim(), by: $('goal-by').value, done: '', dropped: false, why: [] };
    if (!g.text) throw new Error('Write the goal first.');
    await working(() => store.change('goals', doc => { doc.goals.push(g); }));
    goalsView(); $('goal').focus();
  });
};

/* ---- One day ---- */
const paragraphs = t => t.split(/\n\s*\n/).filter(p => p.trim()).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const thumb = (p, date, i) => `<button type="button" class="pic" data-date="${date}" data-i="${i}" aria-label="Open ${p.alt ? esc(p.alt) : `photo from ${long(date)}`}"><img alt="" data-file="${esc(JSON.stringify(p.thumb))}"></button>`;
const writing = new Set(); // recordings being written down right now
const day = () => {
  const box = $('day'), date = open, d = get(date), next = due();
  if (!d) {
    box.className = 'todo';
    box.innerHTML = `<p class="date">${long(date)}</p><h2>Nothing here yet</h2><div class="acts start"><button class="go" type="button" id="rec">Record</button><button class="plain" type="button" id="pics">Add photos</button><button class="plain" type="button" id="edit">Write</button></div>`;
  } else {
    const said = d.notes.map(n => n.said).filter(Boolean).join('\n\n'), both = said && said !== d.text;
    if (!both) exact = false;
    box.className = d.checked ? 'done' : 'todo';
    box.innerHTML = `<p class="date">${long(date)}</p><h2>${esc(titleOf(d))}</h2>${d.first ? `<p class="first">${esc(d.first)}</p>` : ''}
${d.notes.map((n, i) => `<div class="voice" data-n="${i}">${n.goal ? `<p class="about">About your goal: ${esc(n.goal.text)}</p>` : ''}${waveOf(n, date, 64)}<div class="acts"><span class="soft">${length(n.secs)}${n.file ? '' : ', a made-up note with no sound'}</span>${n.file ? '<button class="small" type="button" data-play>Play</button><button class="small" type="button" data-rm>Delete recording</button>' : ''}</div>
${!n.file || typeof n.said === 'string' && n.said ? '' : writing.has(n.file.id) ? '<p class="soft" role="status">Writing it down...</p>' : `<p class="soft">${n.said === '' ? 'No words were heard in this one.' : 'Saved, but not written down yet.'} <button class="small" type="button" data-write>${n.said === '' ? 'Try again' : 'Write it down'}</button></p>`}</div>`).join('')}
${both ? `<div class="switch" role="group" aria-label="Version of the text"><button type="button" data-exact="" aria-pressed="${!exact}">Tidied up</button><button type="button" data-exact="1" aria-pressed="${exact}">Word for word</button></div>` : ''}
<div class="words" id="words">${paragraphs(exact ? said : d.text)}</div>
${d.photos.length ? `<div class="pictures n${Math.min(d.photos.length, 3)}">${d.photos.map((p, i) => thumb(p, date, i)).join('')}</div>` : ''}
<div class="acts"><button class="${d.checked ? 'plain' : 'go'}" type="button" id="check">${d.checked ? 'Undo check off' : 'Check off this day'}</button>${d.checked && next ? '<button class="go" type="button" id="next">Next day to look at</button>' : ''}<button class="plain" type="button" id="edit">${d.text ? 'Edit the text' : 'Write'}</button><button class="plain" type="button" id="pics">Add photos</button><button class="plain" type="button" id="rec">Record more</button></div>
<div class="acts end"><span class="soft" role="status">${d.checked ? 'Checked off' : ''}</span><button class="small" type="button" id="del">Delete this day</button></div>`;
    box.querySelectorAll('[data-exact]').forEach(b => { b.onclick = () => { exact = !!b.dataset.exact; day(); $('day').querySelector(`[data-exact="${exact ? 1 : ''}"]`).focus(); }; });
    box.querySelectorAll('.voice').forEach(v => {
      const n = d.notes[v.dataset.n];
      const on = (sel, run) => { const b = v.querySelector(sel); if (b) run(b); };
      on('[data-play]', b => { b.onclick = async () => {
        b.disabled = true;
        try { const src = await urlOf(n.file); b.insertAdjacentHTML('beforebegin', '<audio controls></audio>'); const a = b.previousElementSibling; a.src = src; b.remove(); a.play().catch(() => {}); }
        catch (x) { b.disabled = false; toast(x.message); }
      }; });
      on('[data-rm]', b => twice(b, 'Press again to delete', () => attempt(async () => {
        await change(date, x => { x.notes = x.notes.filter(y => y.file?.id !== n.file.id); });
        refresh(); toast('Recording deleted. Its text is still here.');
        await store.removeFile(n.file);
      })));
      on('[data-write]', b => { b.onclick = () => writeDown(date, n.file); });
    });
    $('check').onclick = () => attempt(async () => {
      const to = !d.checked;
      $('check').disabled = true;
      try { await change(date, x => { x.checked = to; }); } finally { if ($('check')) $('check').disabled = false; }
      refresh();
      ($('next') || $('check'))?.focus({ preventScroll: true });
    });
    if ($('next')) $('next').onclick = () => go(next);
    twice($('del'), 'Press again to delete everything in it', () => attempt(async () => {
      const files = [...d.notes.map(n => n.file), ...d.photos.flatMap(p => [p.full, p.thumb])].filter(Boolean);
      await working(() => store.change(`month/${date.slice(0, 7)}`, ({ days }) => { delete days[date]; }));
      refresh(); toast('Day deleted.');
      for (const f of files) await store.removeFile(f);
    }));
  }
  $('rec').onclick = () => record(date);
  $('pics').onclick = () => addPhotos(date);
  $('edit').onclick = () => edit(date);
  gallery(box);
};
const attempt = async run => { try { await run(); } catch (x) { toast(x.message); } };

const edit = date => {
  const d = get(date) ?? blank();
  $('day').innerHTML = `<form id="edit-form"><p class="date">${long(date)}</p>
<label for="text">What happened</label><textarea id="text" rows="10">${esc(d.text)}</textarea>
<label for="title">Title <small>Optional. Without one, your first sentence is used.</small></label><input id="title" maxlength="120" value="${esc(d.title)}">
<label for="first">Was this a first? <small>Optional, for example First laugh. It joins your son's page.</small></label><input id="first" maxlength="80" value="${esc(d.first ?? '')}">
<p class="err" role="alert"></p><div class="acts"><button class="go" type="submit">Save</button><button class="plain" type="button" id="cancel">Cancel</button></div></form>`;
  $('text').focus();
  const done = () => { $('edit-form')?.remove(); refresh(); $('edit')?.focus(); };
  $('cancel').onclick = done;
  onSubmit($('edit-form'), async () => {
    const [text, title, first] = ['text', 'title', 'first'].map(k => $(k).value.trim());
    await change(date, x => { Object.assign(x, { text, title, first }); });
    done();
  });
};

/* ---- Photos ---- */
const addPhotos = (date, his = false) => {
  const pick = document.createElement('input');
  pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true;
  pick.onchange = () => attempt(() => working(async () => {
    const files = [...pick.files];
    for (const [i, f] of files.entries()) {
      toast(files.length > 1 ? `Saving photo ${i + 1} of ${files.length}...` : 'Saving the photo...');
      const big = await shrink(f), small = await shrink(f, 560);
      const photo = { full: await store.addFile(big.blob), thumb: await store.addFile(small.blob), w: big.w, h: big.h, his };
      await change(date, d => { d.photos.push(photo); d.checked = false; });
      if (!i && !$('edit-form')) { open = date; month = date.slice(0, 7); }
      refresh();
    }
    toast(files.length > 1 ? `${files.length} photos saved.` : 'Photo saved.');
  }));
  pick.click();
};
/* Photos in a book-like layout. The first of every seven is large. */
const spread = list => `<div class="spread">${list.map(([date, d, p, i]) => `<figure>${thumb(p, date, i)}<figcaption><strong>${short(date)}</strong> ${esc(titleOf(d))}</figcaption></figure>`).join('')}</div>`;
const photosOf = his => entries().reverse().flatMap(([date, d]) => d.photos.map((p, i) => [date, d, p, i]).filter(x => !!x[2].his === his));
const group = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); m.set(k, [...(m.get(k) ?? []), x]); } return m; };
/* A look back: the same day a year, a month or a week ago. */
const memory = () => {
  const back = [['A year ago', d => d.setFullYear(d.getFullYear() - 1)], ['A month ago', d => d.setMonth(d.getMonth() - 1)], ['A week ago', d => d.setDate(d.getDate() - 7)]];
  for (const [name, move] of back) { const d = at(today()); move(d); const date = iso(d), e = get(date); if (e) return { name, date, d: e }; }
};
/* One mark for each day of the month, filled when she kept something. */
const kept = m => {
  const count = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(), days = Array.from({ length: count }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`), n = days.filter(get).length;
  return `<p class="soft">${n} ${n === 1 ? 'day' : 'days'} kept</p><div class="kept" aria-hidden="true">${days.map(d => `<i class="${get(d) ? 'on' : d > today() ? 'ahead' : ''}"></i>`).join('')}</div>`;
};
const album = () => {
  const now = today(), mine = get(now)?.photos.filter(p => !p.his) ?? [], back = memory(), list = photosOf(false);
  $('view').innerHTML = `<div class="opening"><section class="today"><p>${long(now)}</p><h2>${mine.length ? 'Today is in the album' : 'What did today look like?'}</h2><button class="go" type="button" id="snap">${mine.length ? 'Add another photo' : 'Add today\'s photo'}</button></section>
${back ? `<button class="back" type="button" id="back">${back.d.photos[0] ? `<img alt="" data-file="${esc(JSON.stringify(back.d.photos[0].thumb))}">` : ''}<span><small>${back.name}</small><strong>${esc(titleOf(back.d))}</strong></span></button>` : ''}</div>
${[...group(list, x => x[0].slice(0, 7))].map(([m, photos]) => `<section class="chapter"><header><h2>${show(`${m}-01`, { month: 'long', year: 'numeric' })}</h2><div>${kept(m)}</div></header>${spread(photos)}</section>`).join('') || '<p class="empty">Every photo you add becomes part of a page here, one page for each month.</p>'}`;
  $('snap').onclick = () => addPhotos(now);
  if (back) $('back').onclick = () => go(back.date);
  gallery($('view'));
};

/* ---- Her son ---- */
const him = () => store.docs.get('him') ?? { name: '', born: '' };
const age = (born, date) => {
  const a = at(born), b = at(date), months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
  if (b < a) return 'Before he was born';
  if (months < 1) return 'His first month';
  if (months < 24) return `${months} ${months === 1 ? 'month' : 'months'} old`;
  return `${Math.floor(months / 12)} years old`;
};
const himView = () => {
  if ($('him-form')) return;
  const { name, born } = him(), list = photosOf(true), firsts = entries().filter(([, d]) => d.first).reverse();
  $('view').innerHTML = `<div class="opening his"><section class="today"><p>${born && born <= today() ? age(born, today()) : 'Watching him grow'}</p><h2>${esc(name || 'My son')}</h2><div class="acts"><button class="go" type="button" id="snap">Add a photo of him</button><button class="plain" type="button" id="about">${born ? 'Name and birthday' : 'Add his name and birthday'}</button></div></section></div>
${firsts.length ? `<section class="firsts"><h2>His firsts</h2><ol>${firsts.map(([date, d]) => `<li><button type="button" data-day="${date}"><time>${short(date)}</time><strong>${esc(d.first)}</strong>${born && born <= date ? `<span class="soft">${age(born, date)}</span>` : ''}</button></li>`).join('')}</ol></section>` : '<p class="soft hint">When you write about a day, you can mark it as a first, such as his first laugh. Those gather here.</p>'}
${[...group(list, x => (born ? age(born, x[0]) : show(x[0], { month: 'long', year: 'numeric' })))].map(([k, photos]) => `<section class="chapter"><header><h2>${k}</h2></header>${spread(photos)}</section>`).join('') || '<p class="empty">Photos of him are kept here, apart from your own album, and grouped by how old he was.</p>'}`;
  $('snap').onclick = () => addPhotos(today(), true);
  $('about').onclick = () => {
    $('about').closest('.today').innerHTML = `<form id="him-form"><label for="name">His name</label><input id="name" maxlength="60" value="${esc(name)}"><label for="born">His birthday</label><input id="born" type="date" max="${today()}" value="${esc(born)}"><p class="err" role="alert"></p><div class="acts"><button class="go" type="submit">Save</button><button class="plain" type="button" id="cancel">Cancel</button></div></form>`;
    $('name').focus();
    const close = () => { $('him-form').remove(); himView(); };
    $('cancel').onclick = close;
    onSubmit($('him-form'), async () => { const next = { name: $('name').value.trim(), born: $('born').value }; await working(() => store.change('him', d => { Object.assign(d, next); })); close(); });
  };
  $('view').querySelectorAll('.firsts [data-day]').forEach(b => { b.onclick = () => go(b.dataset.day); });
  gallery($('view'));
};
const gallery = root => {
  fill(root);
  const pics = [...root.querySelectorAll('.pic')];
  pics.forEach((b, i) => { b.onclick = () => viewer(pics.map(x => [x.dataset.date, get(x.dataset.date).photos[x.dataset.i]]), i); });
};
const viewer = (list, i) => {
  const [date, p] = list[i];
  sheet.className = 'viewer';
  sheet.innerHTML = `<header><strong>${long(date)}</strong><button type="button" id="shut">Close</button></header><div class="stage"><img alt="${esc(p.alt || `Photo from ${long(date)}`)}" style="aspect-ratio:${+p.w}/${+p.h}"></div>
<footer>${list.length > 1 ? '<button class="plain" type="button" id="before">Previous</button><button class="plain" type="button" id="after">Next</button>' : ''}<button class="plain" type="button" id="to-day">Read this day</button><button class="plain" type="button" id="swap">${p.his ? 'Move to my album' : 'Move to my son'}</button><button class="small" type="button" id="rm">Delete photo</button></footer>`;
  urlOf(p.full).then(u => { const img = sheet.querySelector('img'); if (img) img.src = u; }, x => toast(x.message));
  $('shut').onclick = () => sheet.close();
  if (list.length > 1) for (const [id, n] of [['before', -1], ['after', 1]]) $(id).onclick = () => { viewer(list, (i + n + list.length) % list.length); $(id).focus(); };
  $('to-day').onclick = () => { sheet.close(); go(date); };
  $('swap').onclick = () => attempt(async () => {
    await change(date, d => { const x = d.photos.find(y => y.full.id === p.full.id); if (x) x.his = !p.his; });
    sheet.close(); refresh(); toast(p.his ? 'Moved to your album.' : 'Moved to your son\'s page.');
  });
  twice($('rm'), 'Press again to delete', () => attempt(async () => {
    await change(date, d => { d.photos = d.photos.filter(x => x.full.id !== p.full.id); });
    sheet.close(); refresh(); toast('Photo deleted.');
    await store.removeFile(p.full); if (p.thumb.id !== p.full.id) await store.removeFile(p.thumb);
  }));
  if (!sheet.open) sheet.showModal();
};

/* ---- Recording ---- */
const record = async (date, goal) => {
  let rec, timer, dropped = false;
  try { rec = await startRecording(() => finish()); } catch (x) { return toast(x.message); }
  busy++;
  sheet.className = 'recorder';
  sheet.innerHTML = `<header><strong>${date === today() ? 'Today' : long(date)}</strong></header><div class="stage"><p class="clock" id="clock" role="timer">0:00</p><div class="live" id="live" aria-hidden="true">${'<i></i>'.repeat(40)}</div><p class="soft" id="say">${goal ? `What got in the way of "${esc(goal.text)}"?` : 'Recording. Keep this screen open while you talk.'}</p></div>
<footer><button class="go" type="button" id="stop">Stop and save</button><button class="small" type="button" id="drop">Throw away</button></footer>`;
  sheet.oncancel = e => e.preventDefault(); // Escape must not lose a recording
  sheet.showModal(); $('stop').focus();
  const levels = Array(40).fill(0), bars = [...$('live').children];
  timer = setInterval(() => {
    const s = Math.floor(rec.seconds());
    $('clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    levels.push(rec.level()); levels.shift();
    bars.forEach((b, i) => { b.style.height = `${4 + levels[i] * 96}%`; });
    if (s >= MAX_SECONDS) rec.stop();
  }, 100);
  $('stop').onclick = () => rec.stop();
  twice($('drop'), 'Press again to throw it away', () => { dropped = true; rec.stop(); });
  const close = () => { busy--; sheet.oncancel = null; sheet.close(); };
  const finish = async () => {
    clearInterval(timer);
    const blob = await rec.blob;
    if (dropped) return close();
    let sound, file, note;
    const save = async () => {
      $('say').textContent = 'Saving...'; sheet.querySelector('footer').hidden = true;
      try {
        if (!blob.size) throw new Error('Nothing was recorded. Please try once more.');
        sound ??= await samples(blob).catch(() => null);
        file ??= await store.addFile(blob);
        note ??= { file, secs: Math.round(sound ? seconds(sound) : rec.seconds()), peaks: sound ? peaks(sound) : [], ...(goal && { goal: { id: goal.id, text: goal.text } }) };
        await change(date, d => { if (!d.notes.some(n => n.file?.id === file.id)) d.notes.push(note); d.checked = false; });
        if (goal) await changeGoal(goal.id, g => { if (!g.why.some(w => w.file === file.id)) g.why.push({ date, text: '', file: file.id }); });
      } catch (x) {
        $('say').textContent = `${x.message}${blob.size ? ' Your recording is still here.' : ''}`;
        const foot = sheet.querySelector('footer');
        foot.hidden = false;
        foot.innerHTML = `${blob.size ? '<button class="go" type="button" id="retry">Try saving again</button>' : ''}<button class="small" type="button" id="drop">${blob.size ? 'Throw away' : 'Close'}</button>`;
        if (blob.size) { $('retry').onclick = save; twice($('drop'), 'Press again to throw it away', close); } else $('drop').onclick = close;
        return;
      }
      close();
      if (!$('edit-form')) { open = date; month = date.slice(0, 7); view = 'days'; draw(); }
      writeDown(date, file, sound);
    };
    await save();
  };
};
/* The sound goes to be written down one minute at a time. The speech service keeps none of it. */
const writeDown = async (date, file, sound) => {
  if (writing.has(file.id)) return;
  writing.add(file.id); refresh();
  try {
    await working(async () => {
      sound ??= await samples(await store.file(file));
      const text = [];
      for (const piece of cut(sound)) text.push(await store.speech(wav(piece)));
      const said = text.filter(Boolean).join(' ').trim(), about = get(date)?.notes.find(n => n.file?.id === file.id)?.goal;
      await change(date, d => {
        const n = d.notes.find(x => x.file?.id === file.id);
        if (!n || n.said) return;
        n.said = said;
        if (said) { d.text = [d.text, tidy(said)].filter(Boolean).join('\n\n'); d.checked = false; }
      });
      if (about && said) await changeGoal(about.id, g => { const w = g.why.find(x => x.file === file.id); if (w) w.text = tidy(said); });
    });
  } catch (x) { toast(`Your recording is saved. ${x.message}`); }
  writing.delete(file.id); refresh();
};

try { await start(); }
catch (x) { app.innerHTML = `<div class="gate"><h1>The journal did not open</h1><p>${esc(x.message)}</p><button class="go" type="button" id="reload">Try again</button></div>`; $('reload').onclick = () => location.reload(); }
