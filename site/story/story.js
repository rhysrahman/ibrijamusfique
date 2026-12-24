/* Drives the story: how far you have scrolled decides the words, the camera and the metal. */
import { glide, still } from '../js/shell.js';

const $ = id => document.getElementById(id);
const story = $('story'), canvas = $('story-canvas'), stage = story.querySelector('.stage');
const chapters = [...story.querySelectorAll('.ch')], parts = [...$('parts').children], ring = $('story-ring');

/* Where each chapter is on screen, in screen heights scrolled. */
const SPANS = [[-9, 0.72], [0.98, 2.02], [2.3, 3.36], [3.66, 4.66], [4.94, 5.94], [6.3, 8.92], [9.24, 10.3], [10.72, 99]];
const LENGTH = 11.8, FADE = 0.13;
const DARK = [[2.12, 3.52], [6.12, 9.08], [10.5, 99]];
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const within = (u, [a, b], f) => Math.min(smooth((u - a) / f + 1), smooth((b - u) / f + 1));

const canDraw = () => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
};

const start = () => {
  story.classList.add('live');
  story.style.setProperty('--len', `${(LENGTH + 1) * 100}lvh`);
  if (!CSS.supports('height', '1lvh')) story.style.setProperty('--len', `${(LENGTH + 1) * 100}vh`);

  const target = () => Math.max(0, Math.min(LENGTH, -story.getBoundingClientRect().top / stage.clientHeight));
  let scene, now = target(), last = 0, visible = false, running = false;

  const write = u => {
    chapters.forEach((c, i) => {
      const o = within(u, SPANS[i], FADE);
      const at = o > 0.5;
      if (o === 0 && c.dataset.o === '0') return;
      c.dataset.o = o ? '1' : '0';
      const dir = u < SPANS[i][0] ? 1 : -1;
      c.style.opacity = o.toFixed(3);
      c.style.transform = `translate3d(0,calc(var(--y) + ${((1 - o) * 44 * dir).toFixed(1)}px),0)`;
      c.classList.toggle('at', at);
    });
    story.classList.toggle('dark', DARK.some(([a, b]) => u > a && u < b));
    story.classList.toggle('opening', u < 0.8);
    ring.style.strokeDasharray = `${(u / LENGTH) * 100} 100`;
  };

  const tick = t => {
    if (!visible) { running = false; return; }
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    const to = target();
    now = Math.abs(to - now) > 2.5 ? to : now + (to - now) * (1 - Math.exp(-dt * 8));
    write(now);
    if (scene) story.style.setProperty('--bg', scene.frame(now, dt, t / 1000));
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !running) { running = true; now = target(); requestAnimationFrame(tick); }
  }).observe(story);
  write(now);

  const load = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    load.disconnect();
    try {
      const { createScene } = await import('./scene.js');
      scene = createScene(canvas);
      new ResizeObserver(() => scene.resize()).observe(canvas);
      story.style.setProperty('--bg', scene.frame(now, 0.016, performance.now() / 1000));
      canvas.classList.add('ready');
      wire();
    } catch (err) {
      console.warn('The 3D story could not start, so the pictures are shown instead.', err);
      visible = false;
      story.classList.remove('live', 'dark');
      chapters.forEach(c => c.removeAttribute('style'));
    }
  }, { rootMargin: '1800px 0px' });
  load.observe(story);

  /* Battery: pick a part in the list or on the model, drag sideways to turn it. */
  const wire = () => {
    parts.forEach(d => d.addEventListener('toggle', () => {
      const open = parts.find(x => x.open);
      scene.select(open?.dataset.part ?? '');
    }));
    const inBattery = () => now > 6.5 && now < 8.95;
    let from = null, moved = 0;
    canvas.addEventListener('pointerdown', e => { from = e.clientX; moved = 0; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (from !== null && inBattery()) { const d = e.clientX - from; moved += Math.abs(d); from = e.clientX; scene.turn(d / Math.min(innerWidth, 900)); }
      canvas.style.cursor = !inBattery() ? '' : from !== null && moved > 4 ? 'grabbing' : e.pointerType === 'mouse' && scene.pick(e.clientX, e.clientY) ? 'pointer' : 'grab';
    });
    const up = e => {
      if (from !== null && moved < 6 && e.type === 'pointerup' && inBattery()) {
        const hit = scene.pick(e.clientX, e.clientY);
        const d = parts.find(x => x.dataset.part === hit);
        if (d) { parts.forEach(x => { if (x !== d) x.open = false; }); d.open = !d.open; }
      }
      from = null;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  };

  $('again').onclick = () => glide(story);
  /* Reaching a hidden chapter's link with the keyboard brings that chapter into view. */
  story.addEventListener('focusin', e => {
    const i = chapters.indexOf(e.target.closest('.ch'));
    if (i < 0 || chapters[i].classList.contains('at')) return;
    const [a, b] = SPANS[i];
    const u = i === 0 ? 0 : Math.min(LENGTH, (a + Math.min(b, LENGTH)) / 2);
    stage.scrollTop = 0;
    scrollTo({ top: story.getBoundingClientRect().top + scrollY + u * stage.clientHeight, behavior: 'instant' });
  });
};

if (!still && canDraw()) start();
