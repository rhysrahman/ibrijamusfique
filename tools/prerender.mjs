/* Writes data/content.json into the HTML, so the first view needs no script. Run after editing that file. */
import { readFileSync, writeFileSync } from 'node:fs';
import { batteryHTML, careerHTML, postCard, postFull, merge } from '../site/js/content.js';
import { PARTS, MATERIALS, PRODUCTS } from '../site/lives/data.js';
const site = new URL('../site/', import.meta.url);
const { career, posts } = merge(JSON.parse(readFileSync(new URL('data/content.json', site))));
const put = (file, parts) => {
  let html = readFileSync(new URL(file, site), 'utf8');
  for (const [name, body] of Object.entries(parts)) {
    html = html.replace(new RegExp(`<!--${name}-->[\\s\\S]*<!--/${name}-->`), () => `<!--${name}-->${body}<!--/${name}-->`);
  }
  writeFileSync(new URL(file, site), html);
};
const lives = `<h2>One battery, many lives</h2><dl>${PARTS.map(p => p.of.map(m => `<dt>${p.name}: ${MATERIALS[m].name.toLowerCase()}</dt><dd>Can become: ${MATERIALS[m].make.map(x => PRODUCTS[x].name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())).join(', ')}.</dd>`).join('')).join('')}</dl>`;
put('index.html', { 'lives-list': lives, battery: batteryHTML(career), career: careerHTML(career), posts: posts.slice(0, 3).map(postCard).join('') });
put('blog.html', { feed: posts.map(postFull).join('') });
