/* Writes data/content.json into the HTML, so the first view needs no script. Run after editing that file. */
import { readFileSync, writeFileSync } from 'node:fs';
import { batteryHTML, careerHTML, postCard, postFull, merge } from '../site/js/content.js';
const site = new URL('../site/', import.meta.url);
const { career, posts } = merge(JSON.parse(readFileSync(new URL('data/content.json', site))));
const put = (file, parts) => {
  let html = readFileSync(new URL(file, site), 'utf8');
  for (const [name, body] of Object.entries(parts)) {
    html = html.replace(new RegExp(`<!--${name}-->[\\s\\S]*<!--/${name}-->`), () => `<!--${name}-->${body}<!--/${name}-->`);
  }
  writeFileSync(new URL(file, site), html);
};
put('index.html', { battery: batteryHTML(career), career: careerHTML(career), posts: posts.slice(0, 3).map(postCard).join('') });
put('blog.html', { feed: posts.map(postFull).join('') });
