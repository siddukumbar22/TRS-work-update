import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

async function handle(event: Parameters<RequestHandler>[0]) {
  const { request, cookies, fetch } = event;
  const base = env.ADMIN_API_BASE_URL || env.EMPLOYEE_API_BASE_URL || env.AUTH_API_BASE_URL || 'http://127.0.0.1:3001';
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/api/users/me`, {
      method: request.method,
      headers: {
        Cookie: `workpulse_session=${encodeURIComponent(session)}`,
        ...(body ? { 'Content-Type': request.headers.get('content-type') || 'application/json' } : {})
      },
      body
    });
    return json(await res.json().catch(() => ({})), { status: res.status });
  } catch {
    return json({ message: 'User profile service is unavailable.' }, { status: 502 });
  }
}

export const GET: RequestHandler = handle;
export const PATCH: RequestHandler = handle;
