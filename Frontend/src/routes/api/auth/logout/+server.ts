import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, fetch }) => {
  const base = env.AUTH_API_BASE_URL;
  const session = cookies.get('workpulse_session');

  cookies.delete('workpulse_session', { path: '/' });

  if (base && session) {
    try {
      await fetch(`${base.replace(/\/$/, '')}/auth/logout`, {
        method: 'POST',
        headers: { Cookie: `workpulse_session=${encodeURIComponent(session)}` }
      });
    } catch {
      // Ignore upstream logout network failures
    }
  }

  return json({ message: 'Signed out successfully.' });
};
