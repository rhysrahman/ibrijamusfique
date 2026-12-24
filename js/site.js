{
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Battery: every milestone up to the chosen one is charged. */
const cells = [...$('battery').children];
const charge = n => cells.forEach((c, i) => {
  c.classList.toggle('on', i <= n);
  c.setAttribute('aria-pressed', i === n);
});
let timer;
cells.forEach((c, i) => {
  c.style.setProperty('--i', i);
  c.onclick = () => { clearInterval(timer); charge(i); };
});
charge(cells.length - 1);
if (!still && 'IntersectionObserver' in window) {
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    let n = 0;
    charge(0);
    timer = setInterval(() => { charge(++n); if (n >= cells.length - 1) clearInterval(timer); }, 260);
  }, { threshold: 0.35 });
  seen.observe($('battery'));
}

/* Countries: code, name, photos as [file, width, height, which side to keep when cropped]. */
const countries = [
  ["AT", "Austria", [["austria", 633, 766]]],
  ["BE", "Belgium", [["belgium-1", 433, 780], ["belgium-2", 627, 732]]],
  ["CA", "Canada", [["canada", 636, 760]]],
  ["CN", "China", [["china-1", 632, 796], ["china-2", 641, 763]]],
  ["DK", "Denmark", [["denmark", 785, 590]]],
  ["EE", "Estonia", [["estonia", 788, 757]]],
  ["FI", "Finland", [["finland", 632, 792]]],
  ["FR", "France", [["france-1", 636, 757], ["france-2", 627, 763]]],
  ["DE", "Germany", [["germany", 696, 664]]],
  ["HU", "Hungary", [["hungary", 636, 762]]],
  ["IN", "India", [["india-1", 797, 760], ["india-2", 627, 792], ["india-3", 636, 743]]],
  ["IT", "Italy", [["italy-1", 438, 786], ["italy-2", 632, 447]]],
  ["MY", "Malaysia", [["malaysia", 443, 732]]],
  ["NL", "Netherlands", [["netherlands-1", 637, 659], ["netherlands-2", 627, 762]]],
  ["NO", "Norway", [["norway-1", 796, 573], ["norway-2", 793, 757, "right"]]],
  ["PT", "Portugal", [["portugal", 632, 762]]],
  ["SG", "Singapore", [["singapore-1", 632, 353], ["singapore-2", 635, 538]]],
  ["SE", "Sweden", [["sweden-1", 627, 761], ["sweden-2", 790, 658], ["sweden-3", 792, 690]]],
  ["CH", "Switzerland", [["switzerland-1", 630, 671], ["switzerland-2", 628, 762]]],
  ["AE", "United Arab Emirates", [["united-arab-emirates", 626, 762]]],
  ["GB", "United Kingdom", [["united-kingdom-1", 643, 766], ["united-kingdom-2", 633, 765]]],
  ["US", "United States", [["united-states", 627, 356]]],
];
const list = $('countries');
list.innerHTML = countries.map(([c, name]) => `<button type="button" data-c="${c}">${name}</button>`).join('');
let now = 0;
const show = c => {
  now = countries.findIndex(x => x[0] === c);
  const [, name, photos] = countries[now];
  $('country').textContent = name;
  $('photos').innerHTML = photos.map(([f, w, h, crop], i) =>
    `<img class="${w > h * 1.1 ? 'wide' : crop || ''}" src="images/${f}.webp" width="${w}" height="${h}" loading="lazy" alt="${name} - Image ${i + 1}">`).join('');
  $('photos').scrollLeft = 0;
  document.querySelectorAll('#global [data-c]').forEach(e => {
    e.classList.toggle('on', e.dataset.c === c);
    if (e.tagName === 'BUTTON') e.setAttribute('aria-pressed', e.dataset.c === c);
  });
};
const step = d => show(countries[(now + d + countries.length) % countries.length][0]);
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('global').addEventListener('click', e => {
  const t = e.target.closest('[data-c]');
  if (t) show(t.dataset.c);
});
show('SE');
document.querySelectorAll('.map').forEach(async m => {
  const r = await fetch(`images/${m.dataset.map}.svg`);
  if (!r.ok) return;
  m.innerHTML = await r.text();
  m.querySelectorAll('[data-c]').forEach(p => {
    const [c, name] = countries.find(x => x[0] === p.dataset.c);
    p.innerHTML = `<title>${name}</title>`;
    p.classList.toggle('on', c === countries[now][0]);
  });
});

/* The form opens the visitor's own email app with the message filled in. */
$('form').addEventListener('submit', e => {
  e.preventDefault();
  const body = `${$('message').value}\n\n${$('name').value}\n${$('email').value}`;
  location.href = `mailto:ibrija05@gmail.com?subject=${encodeURIComponent('Message from ' + $('name').value)}&body=${encodeURIComponent(body)}`;
  $('note').textContent = 'Your email app should open with this message ready to send. If it does not, write to ibrija05@gmail.com.';
});
}
