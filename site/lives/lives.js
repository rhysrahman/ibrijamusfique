/* Pick a part, a material and a product, then watch it being made. scene.js draws it. */
import { still } from '../js/shell.js';
import { PARTS, MATERIALS, PRODUCTS } from './data.js';

const $ = id => document.getElementById(id);
const root = $('lives'), canvas = $('lives-canvas'), ui = $('lives-ui'), crumbs = $('lives-crumbs');
const BEATS = [3, 3.8, 4.6, 4.6, 4.6, 2.4], TOTAL = BEATS.reduce((a, b) => a + b);
const STARTS = BEATS.map((_, i) => BEATS.slice(0, i).reduce((a, b) => a + b, 0));
const STEPS = ['Take it out', 'Crush and sort', 'Recover', 'Shape', 'Finish', 'Done'];
const COUNT = Object.keys(PRODUCTS).length;

const canDraw = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

const start = () => {
  root.classList.add('live');
  let scene, visible = false, running = false, last = 0;
  let state = { step: 'home' }, time = 0, playing = false, beat = -1;
  const made = new Set();

  const button = (id, name, note) => `<button type="button" class="pick" data-id="${id}"><b>${name}</b>${note ? `<span>${note}</span>` : ''}</button>`;
  const part = () => PARTS.find(p => p.id === state.part);

  const go = (next, focus = true) => {
    state = next;
    playing = false;
    const p = part(), m = MATERIALS[state.material], x = PRODUCTS[state.product];
    crumbs.innerHTML = [['home', 'Battery'], p && ['part', p.name], m && (p.of.length > 1) && ['make', m.name], x && ['film', x.name]].filter(Boolean)
      .slice(0, -1).map(([s, n]) => `<li><button type="button" data-step="${s}">${n}</button></li>`).join('');
    crumbs.hidden = state.step === 'home' || state.step === 'sum';
    if (state.step === 'home') {
      ui.innerHTML = `<h2 tabindex="-1">One battery, many lives</h2>
<p class="say">${made.size ? `You have made ${made.size} of ${COUNT} things so far. Pick another part, or look around the battery.` : 'Hi, I am Ibrija. This is a battery from an electric car. It is worn out, but its materials are not. Pick a part, and I will show you what it can become.'}</p>
<div class="picks-3d">${PARTS.map(q => button(q.id, q.name, q.kg)).join('')}</div>
<p class="fine">Weights are for a 400 kg Volkswagen battery. <button type="button" class="plain" data-sum>How much of it comes back?</button></p>`;
    } else if (state.step === 'part') {
      ui.innerHTML = `<h3 tabindex="-1">${p.name}</h3><p class="say">${p.ask}</p>
<div class="picks-3d">${p.of.map(id => button(id, MATERIALS[id].name, MATERIALS[id].kg)).join('')}</div>`;
    } else if (state.step === 'make') {
      ui.innerHTML = `<h3 tabindex="-1">${m.name}</h3><p class="say">${m.ask}</p>
<div class="picks-3d">${m.make.map(id => button(id, PRODUCTS[id].name, made.has(id) ? 'Made' : '')).join('')}</div>`;
    } else if (state.step === 'film') {
      ui.innerHTML = `<h3 tabindex="-1">${x.name}</h3><p class="say" id="lives-say" aria-live="polite"></p>
<div class="player"><button type="button" id="lives-play" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>
<ol class="beats">${STEPS.map((s, i) => `<li style="flex:${BEATS[i]}"><button type="button" data-beat="${i}"><i></i><span>${s}</span></button></li>`).join('')}</ol></div>
<div class="after" hidden><button type="button" class="btn" data-step="make">Make something else</button><button type="button" class="line" data-step="home">Pick another part</button></div>`;
      time = 0; beat = -1; playing = !still;
      made.add(state.product);
      $('lives-play').onclick = () => { if (time >= TOTAL) time = 0; playing = !playing; paint(); };
      paint();
    } else {
      ui.innerHTML = `<h3 tabindex="-1">Up to 95% comes back</h3>
<p class="say">At Hydrovolt, where I supported quality control, up to 95% of the metals in a battery can be recovered.</p>
<p>Before that I worked at Northvolt. Its chemical process could also recover up to 95% of the metals, as pure as newly mined ones. Five of us are named as inventors on a <a href="https://patents.google.com/patent/US20250002340A1/en" target="_blank" rel="noopener noreferrer">patent application</a> for one step in that chemistry: taking out the fluoride.</p>
<p>Everything we use again is something we do not have to dig up again. That only works if we keep doing it, battery after battery.</p>
<div class="after"><button type="button" class="btn" data-step="home">Back to the battery</button></div>
<p class="fine">Sources: <a href="https://jolt.energy/en/news/raw-materials-in-ev-batteries" target="_blank" rel="noopener noreferrer">weights</a>, <a href="https://hydro.com/en/global/media/news/2022/europes-largest-electric-vehicle-battery-recycling-plant-begins-operations" target="_blank" rel="noopener noreferrer">Hydrovolt</a>, <a href="https://www.pv-magazine.com/press-releases/northvolt-produces-first-fully-recycled-battery-cell-looks-towards-establishing-125000-ton-year-giga-recycling-plant/" target="_blank" rel="noopener noreferrer">Northvolt</a>, <a href="https://hydro.com/en/aluminium/about-aluminium/aluminium-life-cycle" target="_blank" rel="noopener noreferrer">aluminium</a>, <a href="https://internationalcopper.org/sustainable-copper/circular-economy/" target="_blank" rel="noopener noreferrer">copper</a></p>`;
    }
    scene?.go(state, [...made]);
    /* On a phone the model stays on screen while the choices below it change. */
    if (focus && getComputedStyle(canvas).position === 'sticky') { const y = root.getBoundingClientRect().top; if (Math.abs(y) > 8) scrollTo({ top: scrollY + y, behavior: still ? 'instant' : 'smooth' }); }
    if (focus) ui.querySelector('[tabindex]')?.focus({ preventScroll: true });
  };

  const paint = () => {
    if (state.step !== 'film') return;
    const n = STARTS.findLastIndex(s => time >= s), x = PRODUCTS[state.product], m = MATERIALS[state.material];
    if (n !== beat) {
      beat = n;
      $('lives-say').textContent = [part().take, m.crush, m.back, x.a, x.b, x.z][n];
      ui.querySelector('.after').hidden = n < 5;
      ui.querySelectorAll('.beats li').forEach((li, i) => li.classList.toggle('on', i === n));
      scene?.talk();
    }
    ui.querySelectorAll('.beats i').forEach((b, i) => { b.style.transform = `scaleX(${Math.max(0, Math.min(1, (time - STARTS[i]) / BEATS[i])).toFixed(3)})`; });
    const b = $('lives-play');
    b.querySelector('path').setAttribute('d', playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5l11 7-11 7z');
    b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };

  const choose = id => {
    if (state.step === 'home') { const p = PARTS.find(q => q.id === id); if (p) go(p.of.length > 1 ? { step: 'part', part: id } : { step: 'make', part: id, material: p.of[0] }); }
    else if (state.step === 'part' && MATERIALS[id]) go({ ...state, step: 'make', material: id });
    else if (state.step === 'make' && PRODUCTS[id]) go({ ...state, step: 'film', product: id });
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.id) choose(b.dataset.id);
    else if (b.dataset.sum !== undefined) go({ step: 'sum' });
    else if (b.dataset.beat) { time = STARTS[b.dataset.beat] + (still ? BEATS[b.dataset.beat] * 0.95 : 0.01); if (!still) playing = true; paint(); }
    else if (b.dataset.step === 'home') go({ step: 'home' });
    else if (b.dataset.step === 'part') go(part().of.length > 1 ? { step: 'part', part: state.part } : { step: 'make', part: state.part, material: part().of[0] });
    else if (b.dataset.step === 'make') go({ step: 'make', part: state.part, material: state.material });
  });
  /* The list and the models light each other up. */
  const hint = e => scene?.hover(e.target.closest?.('.pick')?.dataset.id ?? '');
  ui.addEventListener('pointerover', hint);
  ui.addEventListener('focusin', hint);

  const tick = t => {
    if (!visible) { running = false; return; }
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    if (playing) { time = Math.min(TOTAL, time + dt); if (time >= TOTAL) playing = false; paint(); }
    scene?.frame(time, dt, t / 1000);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !running) { running = true; requestAnimationFrame(tick); }
  }).observe(canvas);

  const wire = () => {
    let from = null, moved = 0;
    canvas.addEventListener('pointerdown', e => { from = e.clientX; moved = 0; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      scene.look(e.clientX, e.clientY);
      if (from !== null) { const d = e.clientX - from; moved += Math.abs(d); from = e.clientX; scene.turn(d / Math.min(innerWidth, 900)); return; }
      const id = scene.pick(e.clientX, e.clientY);
      scene.hover(id);
      ui.querySelectorAll('.pick').forEach(b => b.classList.toggle('lit', b.dataset.id === id));
      canvas.style.cursor = id ? 'pointer' : 'grab';
    });
    canvas.addEventListener('pointerup', e => { if (from !== null && moved < 7) choose(scene.pick(e.clientX, e.clientY)); from = null; });
    canvas.addEventListener('pointercancel', () => { from = null; });
    canvas.addEventListener('pointerleave', () => { scene.hover(''); ui.querySelectorAll('.lit').forEach(b => b.classList.remove('lit')); });
  };

  const load = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    load.disconnect();
    try {
      const { createScene } = await import('./scene.js');
      scene = createScene(canvas, { PARTS, MATERIALS, STARTS, BEATS, still });
      new ResizeObserver(() => scene.resize()).observe(canvas);
      scene.go(state, [...made]);
      scene.frame(time, 0.016, performance.now() / 1000);
      canvas.classList.add('ready');
      wire();
    } catch (err) {
      console.warn('The 3D battery could not start, so the list is shown instead.', err);
      visible = false;
      root.classList.remove('live');
    }
  }, { rootMargin: '1500px 0px' });
  load.observe(root);
  go(state, false);
};

if (canDraw()) start();
