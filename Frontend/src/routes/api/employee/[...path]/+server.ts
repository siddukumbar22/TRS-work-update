import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';

async function handle(event: Parameters<RequestHandler>[0]) {
  const { request, cookies, fetch, params, url } = event;
  const base = env.EMPLOYEE_API_BASE_URL;
  const session = cookies.get('workpulse_session');

  if (!session) {
    return json({ message: 'Your session has expired. Please sign in again.' }, { status: 401 });
  }

  if (base) {
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text();
    try {
      const r = await fetch(`${base.replace(/\/$/, '')}/employee/${params.path}${url.search}`, {
        method: request.method,
        headers: {
          Cookie: `workpulse_session=${encodeURIComponent(session)}`,
          ...(body ? { 'Content-Type': request.headers.get('content-type') || 'application/json' } : {})
        },
        body
      });
      return json(await r.json().catch(() => ({})), { status: r.status });
    } catch {
      return json({ message: 'Employee service is unavailable.' }, { status: 502 });
    }
  }

  // Local fallback handlers
  const user = db.resolveUser(session);
  const path = params.path;
  const method = request.method;

  try {
    if (path === 'attendance/check-in' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.employeeCheckIn(user, body);
      return json(res);
    }

    if (path === 'attendance/check-out' && method === 'POST') {
      const res = db.employeeCheckOut(user);
      return json(res);
    }

    if (path === 'attendance/on-duty' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!body.clientName || !body.location) {
        return json({ message: 'Client/Site name and location are required for On-Duty.' }, { status: 400 });
      }
      const res = db.applyOnDuty(user, body);
      return json(res);
    }

    if ((path === 'leave' || path === 'attendance/leave') && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const res = db.applyEmployeeLeave(user, body);
      return json(res);
    }

    if (path === 'reports' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const submit = body.action !== 'draft';
      const res = db.saveEmployeeReport(user, body, submit);
      return json(res);
    }

    if (path.startsWith('reports/') && method === 'PATCH') {
      const reportId = path.replace('reports/', '');
      const body = await request.json().catch(() => ({}));
      const submit = body.action !== 'draft';
      const res = db.saveEmployeeReport(user, { ...body, id: reportId }, submit);
      return json(res);
    }

    if (path === 'profile' && method === 'PATCH') {
      const body = await request.json().catch(() => ({}));
      if (body.name) user.name = body.name;
      if (body.phone) user.phone = body.phone;
      return json({ message: 'Profile updated successfully.', employee: user });
    }

    if (path === 'change-password' && method === 'POST') {
      user.temporaryPassword = false;
      return json({ message: 'Password changed successfully.' });
    }

    return json({ message: `Endpoint ${path} not found.` }, { status: 404 });
  } catch (err: any) {
    return json({ message: err?.message || 'Server error' }, { status: 400 });
  }
}

export const GET: RequestHandler = handle;
export const POST: RequestHandler = handle;
export const PATCH: RequestHandler = handle;
export const DELETE: RequestHandler = handle;
