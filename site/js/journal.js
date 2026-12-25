/* The private journal demo. This file is public, so it holds no entries: they come from /api/journal after signing in. */
import { login, logout, getUser, refreshSession } from './vendor/identity.js';
import { esc } from './content.js';
const $ = id => document.getElementById(id);
const app = $('app'), chat = $('chat');
const DAY = 864e5, KEY = 'journal-demo';

/* Changes made in the demo last until the tab is closed or the person signs out. */
const fresh = () => ({ checked: {}, text: {}, sent: 0 });
let mine;
try { mine = { ...fresh(), ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch { mine = fresh(); }
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* storage is off: the demo still works */ } };

const noon = new Date(); noon.setHours(12, 0, 0, 0);
const dateOf = ago => new Date(noon.getFullYear(), noon.getMonth(), noon.getDate() - ago, 12);
const long = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const length = s => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`);

/* The same day always gets the same wave. */
const wave = (seed, n) => {
  let h = 7;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="wave" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const swell = 0.45 + 0.55 * Math.abs(Math.sin((i / n) * Math.PI * (2 + (seed.length % 3)) + 0.5));
    return `<i style="height:${Math.round(18 + 82 * swell * ((h >>> 16) % 100) / 100)}%"></i>`;
  }).join('')}</span>`;
};

/* Signing in */
const signIn = (message = '') => {
  document.title = 'Journal';
  app.innerHTML = `<form class="gate" id="f"><h1>This journal is private</h1><p>${esc(message) || 'Sign in with the same email and password you use to edit ibrija.com.'}</p>
<label for="email">Email</label><input id="email" type="email" autocomplete="username" required>
<label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required>
<p class="err" role="alert"></p><button class="go" type="submit">Sign in</button><a class="text-link" href="admin.html">Set or reset your password</a></form>`;
  $('f').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('button'), err = e.target.querySelector('.err');
    b.disabled = true; err.textContent = '';
    try { await login($('email').value.trim(), $('password').value); await start(); }
    catch (x) { err.textContent = x.message; }
    b.disabled = false;
  };
};
const leave = async message => {
  sessionStorage.removeItem(KEY); mine = fresh(); data = null; days = [];
  await logout().catch(() => {});
  signIn(message);
};

let data, days = [], open, exact = false;
const start = async () => {
  if (!await getUser()) return signIn();
  await refreshSession().catch(() => null);
  const r = await fetch('/api/journal');
  if (r.status === 401) return leave('Please sign in again.');
  if (r.status === 403) return leave('That account cannot open this journal.');
  if (!r.ok) throw new Error('The journal could not be loaded. Check your connection and reload the page.');
  data = await r.json();
  build();
  open = due() || days[0];
  page();
};

/* The sample days, plus today once the pretend chat has sent something. */
const build = () => {
  days = data.days.map(d => ({ ...d }));
  const notes = data.notes.slice(0, mine.sent);
  if (notes.length) days.unshift({
    id: 'today', ago: 0, title: notes[0].title, secs: notes.reduce((n, x) => n + x.secs, 0), photos: notes.flatMap(x => x.photos),
    text: notes.map(x => x.text).join('\n\n'), said: notes.map(x => x.said).join('\n\n'),
  });
  for (const d of days) { d.checked = mine.checked[d.id] ?? !!d.checked; d.text = mine.text[d.id] ?? d.text; }
};
const due = () => days.filter(d => !d.checked).at(-1);

const page = () => {
  app.innerHTML = `<p class="demo"><span><strong>Demo.</strong> Every entry and picture here is made up, and nothing is connected to Telegram yet.</span><button type="button" id="again">Start the demo again</button></p>
<header class="head"><h1>Journal</h1><button class="plain" type="button" id="out">Sign out</button></header>
<div class="book"><aside><button class="go" type="button" id="talk">Send a voice note</button><section id="weeks" aria-label="Your days"></section><section id="firsts"></section></aside><article id="day" tabindex="-1"></article></div>`;
  $('again').onclick = () => { mine = fresh(); keep(); build(); open = due(); exact = false; page(); };
  $('out').onclick = () => leave();
  $('talk').onclick = openChat;
  weeks(); firsts(); day();
};

const weeks = () => {
  const focused = document.activeElement?.dataset?.day;
  const weekday = (noon.getDay() + 6) % 7, byAgo = new Map(days.map(d => [d.ago, d]));
  const done = days.filter(d => d.checked).length, left = days.length - done;
  const cells = [];
  for (let i = 0; i < 35; i++) {
    const ago = 28 + weekday - i, date = dateOf(ago), d = byAgo.get(ago), n = date.getDate();
    const label = n === 1 || !i ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : n;
    cells.push(d
      ? `<button type="button" data-day="${d.id}" class="${d.checked ? 'done' : 'todo'}" aria-pressed="${d === open}" aria-label="${long(date)}, ${d.checked ? 'checked off' : 'not checked off yet'}"><b>${label}</b>${wave(d.id + d.secs, 7)}</button>`
      : `<span class="${ago < 0 ? 'later' : 'none'}${ago ? '' : ' now'}"><b>${label}</b></span>`);
  }
  $('weeks').innerHTML = `<h2>${left ? `${left} ${left === 1 ? 'day' : 'days'} to look back on` : 'You are all caught up'}</h2><p class="soft">${done} of ${days.length} days checked off</p>
<div class="names" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span>${x}</span>`).join('')}</div><div class="grid">${cells.join('')}</div>`;
  $('weeks').querySelectorAll('[data-day]').forEach(b => { b.onclick = () => show(b.dataset.day); });
  if (focused) $('weeks').querySelector(`[data-day="${focused}"]`)?.focus({ preventScroll: true });
};

const firsts = () => {
  const list = days.filter(d => d.first);
  $('firsts').innerHTML = `<h2>Firsts</h2><ul>${list.map(d => `<li><button type="button" data-day="${d.id}"><span>${esc(d.first)}</span><time>${dateOf(d.ago).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</time></button></li>`).join('')}</ul>`;
  $('firsts').querySelectorAll('[data-day]').forEach(b => { b.onclick = () => show(b.dataset.day); });
};

/* On a phone the entry sits below the calendar, so bring it into view. */
const show = id => {
  open = days.find(d => d.id === id); exact = false;
  weeks(); day();
  $('day').focus({ preventScroll: true });
  const top = $('day').getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * 0.4) scrollTo({ top: top + scrollY - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};

const paragraphs = t => t.split(/\n\s*\n/).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const day = () => {
  const d = open, next = due();
  $('day').className = d.checked ? 'done' : 'todo';
  $('day').innerHTML = `<p class="date">${long(dateOf(d.ago))}</p><h2>${esc(d.title)}</h2>
<div class="voice">${wave(d.id + d.secs, 64)}<p class="soft">${length(d.secs)} of talking. The real journal keeps the recording here to play back.</p></div>
<div class="switch" role="group" aria-label="Version of the text"><button type="button" data-exact="" aria-pressed="${!exact}">Tidied up</button><button type="button" data-exact="1" aria-pressed="${exact}">Word for word</button></div>
<div class="words" id="words">${paragraphs(exact ? d.said : d.text)}</div>
${d.photos.length ? `<div class="pictures n${Math.min(d.photos.length, 3)}">${d.photos.map(p => `<figure role="img" aria-label="${esc(p.alt)}">${p.svg}</figure>`).join('')}</div>` : ''}
<div class="acts"><button class="${d.checked ? 'plain' : 'go'}" type="button" id="check">${d.checked ? 'Undo check off' : 'Check off this day'}</button>${d.checked && next ? '<button class="go" type="button" id="next">Next day to look at</button>' : ''}${exact ? '' : '<button class="plain" type="button" id="edit">Edit the text</button>'}<span class="soft" role="status">${d.checked ? 'Checked off' : ''}</span></div>`;
  $('day').querySelectorAll('[data-exact]').forEach(b => { b.onclick = () => { exact = !!b.dataset.exact; day(); $('day').querySelector(`[data-exact="${exact ? 1 : ''}"]`).focus(); }; });
  $('check').onclick = () => {
    d.checked = mine.checked[d.id] = !d.checked;
    keep(); weeks(); day();
    ($('next') || $('check')).focus({ preventScroll: true });
  };
  if ($('next')) $('next').onclick = () => show(next.id);
  if ($('edit')) $('edit').onclick = () => {
    $('words').innerHTML = `<label for="text">Edit the text</label><textarea id="text" rows="9">${esc(d.text)}</textarea><div class="acts"><button class="go" type="button" id="save">Save text</button><button class="plain" type="button" id="cancel">Cancel</button></div>`;
    $('edit').hidden = true;
    $('text').focus();
    $('cancel').onclick = () => { day(); $('edit').focus(); };
    $('save').onclick = () => {
      const t = $('text').value.trim();
      if (t) { d.text = mine.text[d.id] = t; keep(); }
      day(); $('edit').focus();
    };
  };
};

/* The pretend Telegram chat */
const wait = ms => new Promise(r => setTimeout(r, ms));
const bubble = (who, html) => {
  $('log').insertAdjacentHTML('beforeend', `<div class="msg ${who}">${html}</div>`);
  $('log').lastElementChild.scrollIntoView({ block: 'end' });
};
const sentNote = n => `${wave(`note${n.secs}`, 30)}<span>${length(n.secs)}</span>${n.photos.length ? `<div class="thumbs">${n.photos.map(p => `<figure role="img" aria-label="${esc(p.alt)}">${p.svg}</figure>`).join('')}</div>` : ''}`;
const savedNote = n => `Saved to today, with ${n.photos.length} ${n.photos.length === 1 ? 'photo' : 'photos'}.`;
function openChat() {
  chat.innerHTML = `<header><div><strong id="chat-name">Your journal bot</strong><span>Simulated. Nothing goes to Telegram.</span></div><button type="button" id="shut">Close</button></header>
<div id="log" role="log"><div class="msg bot">Hi. Talk for as long as you like and add any photos. I will write it down for you.</div></div><footer id="foot"></footer>`;
  $('shut').onclick = () => chat.close();
  for (const n of data.notes.slice(0, mine.sent)) { bubble('me', sentNote(n)); bubble('bot', savedNote(n)); }
  foot();
  chat.showModal();
}
const foot = () => {
  const n = data.notes[mine.sent];
  $('foot').innerHTML = `${mine.sent ? '<button class="go" type="button" id="read">Read today\'s entry</button>' : ''}${n ? `<button class="${mine.sent ? 'plain' : 'go'}" type="button" id="send">${mine.sent ? 'Send another sample note' : 'Send a sample voice note'}</button>` : ''}`;
  if ($('read')) $('read').onclick = () => { chat.close(); show('today'); };
  if (n) $('send').onclick = async () => {
    const log = $('log');
    $('foot').innerHTML = '<p class="soft">Sending...</p>';
    bubble('me', sentNote(n));
    await wait(700); if (!log.isConnected || !data) return;
    bubble('bot', 'Got it. Writing it down...');
    await wait(1600); if (!log.isConnected || !data) return;
    log.lastElementChild.textContent = savedNote(n);
    mine.sent += 1;
    delete mine.text.today; delete mine.checked.today;
    keep(); build();
    open = days.find(d => d.id === open.id) || days[0];
    weeks(); day(); foot();
    $('read').focus();
  };
};

try { await start(); }
catch (x) { app.innerHTML = `<div class="gate"><h1>The journal did not open</h1><p>${esc(x.message)}</p></div>`; }
