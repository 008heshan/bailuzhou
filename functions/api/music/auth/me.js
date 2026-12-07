import {
  json,
  readSession,
  clearSessionCookie,
  fetchNeteaseAccount,
  publicUser,
} from '../_lib/session.js';

export async function onRequestGet({ request, env }) {
  const session = await readSession(request, env);
  if (!session) return json({ loggedIn: false });

  const account = await fetchNeteaseAccount(session.cookie);
  if (!account) {
    return json({ loggedIn: false }, 200, {
      'set-cookie': clearSessionCookie(),
    });
  }

  return json({
    loggedIn: true,
    platform: 'netease',
    user: publicUser(account),
  });
}
