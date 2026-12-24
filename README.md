# ibrija.com

Personal website of Ibrija Musfique, hosted on Netlify. Plain HTML, CSS and JavaScript, plus one small function for the admin page.

- `site/`: the public website. `index.html`, `blog.html`, `admin.html`
- `site/data/content.json`: the career list and posts that ship with the site. After editing, run `npm run prerender`.
- `site/js/places.js`: countries and their photos
- `site/story/`: the 3D scroll story, "Follow the metal". It sits between `<!--story` and `<!--/story-->` in `site/index.html`. `three.js` there is a trimmed build of three 0.188.0, also used by `site/lives/`
- `site/lives/`: the interactive section "One battery, many lives". All its words, weights and choices are in `data.js`; `guide.js` is the 3D Ibrija, `products.js` the 20 things that get made, `scene.js` the stage and the recycling film. Run `npm run prerender` after changing `data.js`
- `netlify/`: the function behind `/api`, which saves posts, photos and career changes in Netlify Blobs

## Admin page

Ibrija signs in at `/admin` with Netlify Identity. Only confirmed accounts listed in the `EDITOR_EMAILS` variable can edit (separate addresses with commas). Without that variable, only the public contact address can. What is saved there replaces the matching content in `content.json`.

## Checks

`npm install`, then `npm test`.

## Credits

Schibsted Grotesk (SIL Open Font License, `site/fonts/OFL.txt`), map from Natural Earth (public domain), flags from circle-flags (MIT), smooth scrolling by Lenis (MIT).
