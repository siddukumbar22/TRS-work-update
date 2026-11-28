import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

/**
 * Integration placeholder. Replace this with a call to your trusted Express API
 * or implement the same flow here. Never authenticate in the browser.
 */
export const POST: RequestHandler = async ({ request, fetch, cookies }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') {
    return json({ message: 'Enter a valid email and password.' }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || body.password.length > 1024 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !body.password) {
    return json({ message: 'Enter a valid email and password.' }, { status: 400 });
  }

  const apiBase = env.AUTH_API_BASE_URL;
  if (!apiBase) {
    if (env.NODE_ENV !== 'production') {
      const demoEmail = (env.TRS_WORK_UPDATES_DEMO_EMAIL || env.WORKPULSE_DEMO_EMAIL || 'demo@trs-work-updates.local').trim().toLowerCase();
      const demoPassword = env.TRS_WORK_UPDATES_DEMO_PASSWORD || env.WORKPULSE_DEMO_PASSWORD || 'TRSWorkUpdatesDemo2026!';
      const demoRoles = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'] as const;
      const role = body.role;

      if (typeof role !== 'string' || !demoRoles.some((demoRole) => demoRole === role)) {
        return json({ message: 'Choose a valid local demo role.' }, { status: 400 });
      }
      if (email !== demoEmail || body.password !== demoPassword) {
        return json({ message: 'Email or password is incorrect.' }, { status: 401 });
      }

      cookies.set('workpulse_session', `local-demo-${role.toLowerCase()}`, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        ...(body.rememberMe === true ? { maxAge: 60 * 60 * 24 * 30 } : {})
      });
      return json({ user: { id: 'local-demo-user', role }, mustChangePassword: false });
    }

    return json({
      message: 'Authentication is not connected yet. Configure AUTH_API_BASE_URL to connect the company sign-in service.'
    }, { status: 503 });
  }

  try {
    const upstream = await fetch(`${apiBase.replace(/\/$/, '')}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: body.password, rememberMe: body.rememberMe === true })
    });

    const payload = await upstream.json().catch(() => ({}));
    const response = json(payload, { status: upstream.status });

    // Forward only Set-Cookie headers from your trusted same-origin auth service.
    // Configure the Express service to use HttpOnly; Secure; SameSite=Lax cookies.
    const setCookie = upstream.headers.get('set-cookie');
    if (setCookie) response.headers.append('set-cookie', setCookie);
    return response;
  } catch {
    return json({ message: 'Authentication service is unavailable.' }, { status: 502 });
  }
};
