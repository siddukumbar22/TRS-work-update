import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ cookies, fetch }) => {
  const base = env.SUPER_ADMIN_API_BASE_URL || env.ADMIN_API_BASE_URL;
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  if (base) {
    try {
      const response = await fetch(`${base.replace(/\/$/, '')}/super-admin/dashboard`, {
        headers: { Cookie: `workpulse_session=${encodeURIComponent(session)}` }
      });
      return json(await response.json().catch(() => ({})), { status: response.status });
    } catch {
      return json({ message: 'Super Admin service is unavailable.' }, { status: 502 });
    }
  }

  // Local Standalone / In-memory DB
  const data = db.getSuperAdminDashboard();
  return json(data);
};
