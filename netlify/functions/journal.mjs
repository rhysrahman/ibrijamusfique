import { getUser, verifyRequestOrigin } from '@netlify/identity';
import { getStore } from '@netlify/blobs';
import { handleJournal, cloudflareSpeech } from '../lib/journal.mjs';

const list = v => v.toLowerCase().split(/[\s,]+/).filter(Boolean);

export default async req => handleJournal(req, {
  /* Its own store: nothing the public site or the blog reads. */
  store: getStore({ name: 'journal', consistency: 'strong' }),
  getUser,
  checkOrigin: verifyRequestOrigin,
  owner: list(Netlify.env.get('JOURNAL_OWNER') || 'ibrija05@gmail.com'),
  editors: list(Netlify.env.get('EDITOR_EMAILS') || 'ibrija05@gmail.com'),
  speech: cloudflareSpeech(Netlify.env.get('CLOUDFLARE_ACCOUNT_ID'), Netlify.env.get('CLOUDFLARE_API_TOKEN')),
});

export const config = { path: '/journal-api/*' };
