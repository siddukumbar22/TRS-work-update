import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';

async function handle(event: Parameters<RequestHandler>[0]) {
  const { request, cookies, fetch, params, url } = event;
  const base = env.SUPER_ADMIN_API_BASE_URL || env.ADMIN_API_BASE_URL;
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  if (base) {
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();
    try {
      const response = await fetch(`${base.replace(/\/$/, '')}/super-admin/${params.path}${url.search}`, {
        method: request.method,
        headers: {
          Cookie: `workpulse_session=${encodeURIComponent(session)}`,
          ...(body ? { 'Content-Type': request.headers.get('content-type') || 'application/json' } : {})
        },
        body
      });
      return json(await response.json().catch(() => ({})), { status: response.status });
    } catch {
      return json({ message: 'Super Admin service is unavailable.' }, { status: 502 });
    }
  }

  // Local fallback
  const path = params.path;
  const method = request.method;

  try {
    if (path === 'organizations' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.createOrganization(body);
      return json(res);
    }

    if (path === 'admins' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.createAdminUser(body);
      return json(res);
    }

    if (path.startsWith('admins/') && path.endsWith('/status') && method === 'PATCH') {
      const adminId = path.split('/')[1];
      const body = await request.json().catch(() => ({}));
      const res = db.setAdminStatus(adminId, body.status);
      return json(res);
    }

    if (path === 'attendance' && method === 'GET') {
      return json({ attendance: db.attendanceRecords });
    }

    if (path === 'reports' && method === 'GET') {
      return json({ reports: db.workReports });
    }

    if (path === 'leaves' && method === 'GET') {
      return json({ leaves: db.leaveRequests });
    }

    if ((path.startsWith('leaves/') || path.startsWith('leave/')) && path.endsWith('/review') && method === 'POST') {
      const leaveId = path.split('/')[1];
      const body = await request.json().catch(() => ({}));
      const user = db.resolveUser(session);
      const res = db.reviewLeave(user, leaveId, body.action, body.feedback);
      return json(res);
    }

    return json({ message: `Super Admin endpoint ${path} not found.` }, { status: 404 });
  } catch (err: any) {
    return json({ message: err?.message || 'Server error' }, { status: 400 });
  }
}

export const GET: RequestHandler = handle;
export const POST: RequestHandler = handle;
export const PATCH: RequestHandler = handle;
export const DELETE: RequestHandler = handle;
