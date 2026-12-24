/* Shared by the public pages, the admin page and tools/prerender.mjs. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const niceDate = d => {
  const [y, m, day] = d.split('-').map(Number);
  return `${day ? day + ' ' : ''}${MONTHS[m - 1]} ${y}`;
};

export const batteryHTML = career => career.flatMap(c => c.roles.filter(r => r.battery).map(r => ({ ...r, company: c.company })))
  .sort((a, b) => a.battery - b.battery)
  .map(r => `<a href="#${esc(r.id)}"><b>${esc(r.battery)}</b><strong>${esc(r.title)}</strong><span>${esc(r.company)}</span></a>`).join('\n');

const FLAGS = { no: 'Norway', se: 'Sweden', in: 'India' };
export const careerHTML = career => career.map(c => `<article class="job">
<header><h3>${esc(c.company)}</h3><p class="place">${FLAGS[c.flag] ? `<img src="images/flags/${c.flag}.svg" alt="" width="20" height="20">` : ''}${esc(c.place)}</p><p>${esc(c.span)}</p></header>
<div class="roles">${c.roles.map(r => `<div class="role card" id="${esc(r.id)}"><h4>${esc(r.title)}</h4><p class="when">${esc([r.when, r.note].filter(Boolean).join(' • '))}</p>${r.text ? `<p>${esc(r.text)}</p>` : ''}</div>`).join('')}</div>
</article>`).join('\n');

const whenLine = p => `<p class="when">${esc(p.when || niceDate(p.date))}</p>${p.source ? `<p class="source">Written by ${esc(p.source)}, shared by Ibrija</p>` : ''}`;

/* A post without a title uses its first paragraph as the heading. */
export const splitPost = p => {
  const parts = p.text.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  return p.title ? { head: p.title, parts } : { head: parts[0], parts: parts.slice(1) };
};
const link = s => s.replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const photo = (p, lazy = true) => `<img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${+p.w}" height="${+p.h}"${lazy ? ' loading="lazy"' : ''}>`;

export const postCard = p => {
  const { head, parts } = splitPost(p);
  return `<a class="post-card" href="blog.html#${esc(p.id)}">${p.photos.length ? `<div class="shots n${Math.min(p.photos.length, 2)}">${p.photos.slice(0, 2).map(x => photo(x)).join('')}</div>` : ''}
<div class="post-text">${whenLine(p)}<h3>${esc(head)}</h3>${parts[0] ? `<p class="clip">${esc(parts[0])}</p>` : ''}<span class="more">Read the full post</span></div></a>`;
};
export const postFull = p => {
  const { head, parts } = splitPost(p);
  return `<article class="post" id="${esc(p.id)}">${whenLine(p)}<h2>${esc(head)}</h2>
${p.photos.length ? `<div class="shots n${Math.min(p.photos.length, 3)}${p.photos.length === 3 ? (p.photos[0].w < p.photos[0].h ? ' tall' : ' wide') : ''}">${p.photos.map(x => photo(x)).join('')}</div>` : ''}
<div class="prose">${parts.map(s => `<p>${link(esc(s)).replace(/\n/g, '<br>')}</p>`).join('')}</div></article>`;
};

/* What ships with the site, overridden by what was saved in the admin page. */
export const merge = (base, saved) => {
  const posts = new Map(base.posts.map(p => [p.id, p]));
  for (const p of saved?.posts ?? []) posts.set(p.id, p);
  return {
    career: saved?.career ?? base.career,
    posts: [...posts.values()].filter(p => !p.deleted).sort((a, b) => b.date.localeCompare(a.date)),
  };
};
export async function loadContent() {
  const [base, saved] = await Promise.all([
    fetch('data/content.json').then(r => r.json()),
    fetch('/api/content').then(r => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  return { ...merge(base, saved), online: !!saved, changed: !!(saved && (saved.career || saved.posts.length)) };
}
