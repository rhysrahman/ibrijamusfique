import { loadContent, batteryHTML, careerHTML, postCard } from './content.js';
import { PLACES } from './places.js';
import { reveal, still } from './shell.js';
const $ = id => document.getElementById(id);

/* Battery: charges when it comes into view, then follows the pointer. */
const battery = $('battery');
const charge = n => [...battery.children].forEach((c, i) => c.classList.toggle('on', i <= n));
const full = () => charge(battery.children.length - 1);
const setBattery = () => {
  battery.style.setProperty('--n', battery.children.length);
  [...battery.children].forEach((c, i) => {
    c.style.setProperty('--i', i);
    c.onpointerenter = e => { if (e.pointerType === 'mouse') { clearInterval(timer); charge(i); } };
    c.onfocus = () => charge(i);
    c.onblur = full;
  });
  battery.onpointerleave = full;
  full();
};
let timer;
setBattery();
if (!still && battery.getBoundingClientRect().top > innerHeight) {
  charge(-1);
  const watch = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    let n = -1;
    timer = setInterval(() => { charge(++n); if (n >= battery.children.length - 1) clearInterval(timer); }, 170);
  }, { threshold: 0.4 });
  watch.observe(battery);
}

/* The line beside the jobs fills as you read down. */
const jobs = $('jobs'), cell = $('cell');
let queued = false;
const paint = () => {
  queued = false;
  const r = jobs.getBoundingClientRect();
  jobs.style.setProperty('--read', Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / r.height)).toFixed(4));
  if (!still && scrollY < innerHeight) cell.style.transform = `translate3d(0,${(scrollY * 0.09).toFixed(1)}px,0)`;
};
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);
paint();
reveal(jobs, '.role');
reveal($('posts'), '.post-card');

/* A soft light follows the pointer across cards. */
document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.card, .post-card');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--x', `${e.clientX - r.left}px`);
  c.style.setProperty('--y', `${e.clientY - r.top}px`);
}, { passive: true });

/* Global experience */
const places = PLACES.map(([code, name, photos, did]) => ({
  code, name, did, photos: photos.map(([f, w, h], i) => ({ src: `images/${f}.webp`, w, h, alt: `${name}, photo ${i + 1}` })),
}));
const EUROPE = ['PT', 'GB', 'NO', 'FI', 'IT', 'HU'];
const map = $('map'), photos = $('photos'), dots = $('dots');
const chip = p => `<button type="button" data-c="${p.code}">${p.name}</button>`;
$('worked').innerHTML = places.filter(p => p.did.length).map(chip).join('');
$('visited').innerHTML = places.filter(p => !p.did.length).map(chip).join('');
let now = 0, svg, view;

/* Fits a box of the 1000 x 480 map into its frame. The svg covers the frame, so only vw x vh of it shows at scale 1. */
const zoomTo = ([x, y, w, h], least = 0) => {
  if (!svg) return;
  const g = svg.querySelector('g'), W = 1000, H = 480, ratio = map.clientWidth / map.clientHeight;
  const vw = Math.min(W, H * ratio), vh = Math.min(H, W / ratio);
  const k = Math.min(vw / Math.max(w, least), vh / Math.max(h, least));
  g.style.setProperty('--k', k);
  g.style.transform = `translate(${W / 2 - (x + w / 2) * k}px,${H / 2 - (y + h / 2) * k}px) scale(${k})`;
};
const setView = v => {
  view = v;
  map.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  if (v === 'world') zoomTo([15, 10, 970, 440]);
  else if (v === 'europe') {
    if (!svg) return;
    const b = EUROPE.map(c => svg.querySelector(`path[data-c=${c}]`).dataset.b.split(' ').map(Number));
    const x = Math.min(...b.map(q => q[0])), y = Math.min(...b.map(q => q[1]));
    zoomTo([x - 3, y - 3, Math.max(...b.map(q => q[0] + q[2])) - x + 6, Math.max(...b.map(q => q[1] + q[3])) - y + 6]);
  }
  else {
    const b = svg?.querySelector(`path[data-c=${v}]`)?.dataset.b.split(' ').map(Number);
    if (b) zoomTo([b[0] - b[2] * 0.25, b[1] - b[3] * 0.25, b[2] * 1.5, b[3] * 1.5], 70);
  }
};
const mark = () => document.querySelectorAll('#global [data-c]').forEach(e => {
  const on = e.dataset.c === places[now].code;
  e.classList.toggle('on', on);
  if (e.tagName === 'BUTTON') e.setAttribute('aria-pressed', on);
});
const show = (code, move = true) => {
  now = places.findIndex(p => p.code === code);
  const p = places[now];
  $('country').textContent = p.name;
  $('did').textContent = p.did.length ? p.did.join(', ') : 'Visited';
  photos.replaceChildren(...p.photos.map((x, i) => {
    const img = new Image(x.w, x.h);
    img.src = x.src; img.alt = x.alt; img.style.setProperty('--i', i); img.style.setProperty('--ar', x.w / x.h);
    return img;
  }));
  photos.style.setProperty('--low', Math.min(...p.photos.map(x => x.w / x.h)));
  photos.scrollLeft = 0;
  dots.replaceChildren(...(p.photos.length > 1 ? p.photos.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', `Photo ${i + 1}`);
    b.onclick = () => { const t = photos.children[i]; photos.scrollTo({ left: t.offsetLeft - (photos.clientWidth - t.clientWidth) / 2, behavior: still ? 'auto' : 'smooth' }); };
    return b;
  }) : []));
  dot();
  mark();
  if (move) setView(code);
};
const dot = () => {
  const mid = photos.scrollLeft + photos.clientWidth / 2;
  let best = 0, d = Infinity;
  [...photos.children].forEach((c, i) => { const x = Math.abs(c.offsetLeft + c.clientWidth / 2 - mid); if (x < d - 1) { d = x; best = i; } });
  if (photos.scrollLeft < 4) best = 0;
  [...dots.children].forEach((b, i) => b.classList.toggle('on', i === best));
};
photos.addEventListener('scroll', dot, { passive: true });
const step = d => show(places[(now + d + places.length) % places.length].code);
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('global').addEventListener('click', e => {
  const c = e.target.closest('[data-c]'), v = e.target.closest('[data-view]');
  if (v) setView(v.dataset.view);
  else if (c) show(c.dataset.c);
});
addEventListener('resize', () => view && setView(view));
show('NO', false);
setView('world');
/* The map is large, so it loads when the section is near, then glides in to Europe. */
const near = new IntersectionObserver(async ([e]) => {
  if (!e.isIntersecting) return;
  near.disconnect();
  const r = await fetch('images/map.svg');
  if (!r.ok) return;
  map.insertAdjacentHTML('afterbegin', await r.text());
  svg = map.querySelector('svg');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.querySelectorAll('[data-c]').forEach(x => {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    t.textContent = places.find(p => p.code === x.dataset.c).name;
    x.append(t);
  });
  mark();
  setView(view);
  const go = new IntersectionObserver(([v]) => {
    if (!v.isIntersecting) return;
    go.disconnect();
    if (view === 'world') setTimeout(() => view === 'world' && setView('europe'), still ? 0 : 500);
  }, { threshold: 0.4 });
  go.observe(map);
}, { rootMargin: '900px' });
near.observe($('global'));

/* Anything saved in the admin page replaces what shipped with the site. */
loadContent().then(({ career, posts, changed }) => {
  if (!changed) return;
  jobs.innerHTML = careerHTML(career);
  battery.innerHTML = batteryHTML(career);
  setBattery();
  $('posts').innerHTML = posts.slice(0, 3).map(postCard).join('');
  $('blog').hidden = !posts.length;
  for (const p of posts) {
    const place = places.find(x => x.code === p.country);
    if (place) place.photos = [...p.photos, ...place.photos];
  }
  show(places[now].code, false);
  paint();
}).catch(() => {});

/* The form opens the visitor's own email app with the message filled in. */
$('form').addEventListener('submit', e => {
  e.preventDefault();
  const body = `${$('message').value}\n\n${$('name').value}\n${$('email').value}`;
  location.href = `mailto:ibrija05@gmail.com?subject=${encodeURIComponent('Message from ' + $('name').value)}&body=${encodeURIComponent(body)}`;
  $('note').textContent = 'Your email app should open with this message ready to send. If it does not, write to ibrija05@gmail.com.';
});
