import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies, fetch }) => {
  const base = env.SUPER_ADMIN_API_BASE_URL || env.ADMIN_API_BASE_URL || 'http://127.0.0.1:3001';
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  const body = await request.text();
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/api/admins`, {
      method: 'POST',
      headers: {
        Cookie: `workpulse_session=${encodeURIComponent(session)}`,
        'Content-Type': request.headers.get('content-type') || 'application/json'
      },
      body
    });
    return json(await res.json().catch(() => ({})), { status: res.status });
  } catch {
    return json({ message: 'Administrator creation service is unavailable.' }, { status: 502 });
  }
};
