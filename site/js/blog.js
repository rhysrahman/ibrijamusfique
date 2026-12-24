import { loadContent, postFull } from './content.js';
import { glide, reveal } from './shell.js';
const feed = document.getElementById('feed');
const jump = () => {
  const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (el) glide(el);
};
loadContent().then(({ posts, changed }) => {
  if (changed) feed.innerHTML = posts.map(postFull).join('') || '<p>No posts yet.</p>';
  reveal(feed, '.post');
  jump();
}).catch(jump);
