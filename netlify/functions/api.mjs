import { getUser, verifyRequestOrigin } from '@netlify/identity';
import { getStore } from '@netlify/blobs';
import { handle } from '../lib/api.mjs';

export default async (req, context) => {
  const store = getStore({ name: 'site-content', consistency: 'strong' });
  return handle(req, {
    store,
    getUser,
    checkOrigin: verifyRequestOrigin,
    editors: (Netlify.env.get('EDITOR_EMAILS') || 'ibrija05@gmail.com').toLowerCase().split(/[\s,]+/).filter(Boolean),
  });
};

export const config = { path: '/api/*' };
