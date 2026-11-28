import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies, fetch }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.currentPassword !== 'string' || typeof body.newPassword !== 'string' || body.newPassword.length < 12) {
    return json({ message: 'Provide your current password and a new password of at least 12 characters.' }, { status: 400 });
  }

  const base = env.AUTH_API_BASE_URL;
  const session = cookies.get('workpulse_session');
  if (!session) return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });

  if (base) {
    try {
      const upstream = await fetch(`${base.replace(/\/$/, '')}/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `workpulse_session=${encodeURIComponent(session)}` },
        body: JSON.stringify({ currentPassword: body.currentPassword, newPassword: body.newPassword })
      });
      const payload = await upstream.json().catch(() => ({}));
      const response = json(payload, { status: upstream.status });
      const setCookie = upstream.headers.get('set-cookie');
      if (setCookie) response.headers.append('set-cookie', setCookie);
      return response;
    } catch {
      return json({ message: 'Authentication service is unavailable.' }, { status: 502 });
    }
  }

  // Local demo
  return json({ message: 'Password updated successfully.' });
};
