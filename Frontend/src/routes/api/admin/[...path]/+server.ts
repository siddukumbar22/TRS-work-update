import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';

async function handle(event: Parameters<RequestHandler>[0]) {
  const { request, cookies, fetch, params, url } = event;
  const base = env.ADMIN_API_BASE_URL || env.EMPLOYEE_API_BASE_URL;
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  if (base) {
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();
    try {
      const r = await fetch(`${base.replace(/\/$/, '')}/admin/${params.path}${url.search}`, {
        method: request.method,
        headers: {
          Cookie: `workpulse_session=${encodeURIComponent(session)}`,
          ...(body ? { 'Content-Type': request.headers.get('content-type') || 'application/json' } : {})
        },
        body
      });
      return json(await r.json().catch(() => ({})), { status: r.status });
    } catch {
      return json({ message: 'Admin service is unavailable.' }, { status: 502 });
    }
  }

  // Local fallback
  const user = db.resolveUser(session);
  const path = params.path;
  const method = request.method;

  try {
    // Admin clock-in
    if (path === 'attendance/check-in' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.adminCheckIn(user, body);
      return json(res);
    }

    // Admin clock-out
    if (path === 'attendance/check-out' && method === 'POST') {
      const res = db.adminCheckOut(user);
      return json(res);
    }

    // Admin On-Duty
    if (path === 'attendance/on-duty' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!body.clientName || !body.location) {
        return json({ message: 'Client/Site name and location are required.' }, { status: 400 });
      }
      const res = db.applyOnDuty(user, body);
      return json(res);
    }

    // Admin Leave
    if ((path === 'leave' || path === 'attendance/leave') && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.applyAdminLeave(user, body);
      return json(res);
    }

    // Review Employee Work Report
    if (path.startsWith('reports/') && path.endsWith('/review') && method === 'POST') {
      const reportId = path.split('/')[1];
      const body = await request.json().catch(() => ({}));
      const res = db.reviewReport(user, reportId, body.action, body.feedback);
      return json(res);
    }

    // Review Employee On-Duty Request
    if (path.startsWith('on-duty/') && path.endsWith('/review') && method === 'POST') {
      const onDutyId = path.split('/')[1];
      const body = await request.json().catch(() => ({}));
      const res = db.reviewOnDuty(user, onDutyId, body.action, body.feedback);
      return json(res);
    }

    // Review Employee Leave Request
    if ((path.startsWith('leaves/') || path.startsWith('leave/')) && path.endsWith('/review') && method === 'POST') {
      const leaveId = path.split('/')[1];
      const body = await request.json().catch(() => ({}));
      const res = db.reviewLeave(user, leaveId, body.action, body.feedback);
      return json(res);
    }

    // Assign Task
    if (path === 'tasks' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.assignTask(user, body);
      return json(res);
    }

    return json({ message: `Admin endpoint ${path} not found.` }, { status: 404 });
  } catch (err: any) {
    return json({ message: err?.message || 'Server error' }, { status: 400 });
  }
}

export const GET: RequestHandler = handle;
export const POST: RequestHandler = handle;
export const PATCH: RequestHandler = handle;
export const DELETE: RequestHandler = handle;
