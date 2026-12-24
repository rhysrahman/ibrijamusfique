/* Header, smooth scrolling and reveal-on-scroll, used by every public page. */
import Lenis from './vendor/lenis.js';
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

let lenis;
if (!still && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  lenis = new Lenis({ lerp: 0.11, autoRaf: true });
}
export const glide = (el, done) => {
  const offset = -Math.min(innerHeight * 0.18, 150) * (el.matches('section') ? 0 : 1);
  const top = el.getBoundingClientRect().top + offset;
  /* Far away: cross-fade straight there instead of rushing past everything in between. */
  if (Math.abs(top) > innerHeight * 5) {
    const go = () => { if (lenis) lenis.scrollTo(top + scrollY, { immediate: true, force: true }); else scrollTo({ top: top + scrollY, behavior: 'instant' }); done?.(); };
    if (document.startViewTransition && !still) document.startViewTransition(go); else go();
  }
  else if (lenis) lenis.scrollTo(el, { offset, duration: 1.3, onComplete: done });
  else {
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset, behavior: still ? 'auto' : 'smooth' });
    if (done) setTimeout(done, still ? 0 : 700);
  }
};

const bar = $('bar'), menu = $('menu');
const setMenu = open => {
  bar.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  document.documentElement.classList.toggle('lock', open);
  lenis?.[open ? 'stop' : 'start']();
};
menu.onclick = () => setMenu(!bar.classList.contains('open'));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
let last = 0;
const onScroll = () => {
  const y = scrollY;
  bar.classList.toggle('past', y > 40);
  if (Math.abs(y - last) > 6) {
    bar.classList.toggle('away', y > last && y > 400 && !bar.contains(document.activeElement));
    last = y;
  }
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey) return;
  const to = $(a.hash.slice(1));
  if (!to) return;
  e.preventDefault();
  setMenu(false);
  a.blur();
  history.pushState(null, '', a.hash);
  glide(to, () => {
    if (!to.classList.contains('role')) return;
    to.classList.remove('lit');
    void to.offsetWidth;
    to.classList.add('lit');
  });
});

const seen = 'IntersectionObserver' in window && !still && new IntersectionObserver(list => {
  for (const e of list) if (e.isIntersecting) { 
    const el = e.target;
    seen.unobserve(el);
    el.classList.add('in');
    /* Once shown, hand the element back to its own hover transitions. */
    setTimeout(() => el.classList.remove('hide', 'in'), 1400);
  }
}, { rootMargin: '0px 0px -8% 0px' });
export const reveal = (root = document, sel = '[data-r]') => {
  if (!seen) return;
  root.querySelectorAll(sel).forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('hide');
    seen.observe(el);
  });
};
reveal();
