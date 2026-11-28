import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, fetch }) => {
  const base = env.ADMIN_API_BASE_URL || env.EMPLOYEE_API_BASE_URL;
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  if (base) {
    try {
      const r = await fetch(`${base.replace(/\/$/, '')}/admin/dashboard`, {
        headers: { Cookie: `workpulse_session=${encodeURIComponent(session)}` }
      });
      return json(await r.json().catch(() => ({})), { status: r.status });
    } catch {
      return json({ message: 'Admin service is unavailable.' }, { status: 502 });
    }
  }

  // Local Standalone / In-memory DB
  const user = db.resolveUser(session);
  const data = db.getAdminDashboard(user);
  return json(data);
};
