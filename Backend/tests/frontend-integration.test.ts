import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { getDatabase } from '../src/config/database.js';
import { initializeSchema } from '../src/models/schema.js';
import { seedInitialData } from '../src/services/seed.service.js';
import http from 'node:http';

let server: http.Server;
let baseUrl: string;

before(async () => {
  const db = await getDatabase();
  await initializeSchema(db);
  await seedInitialData(db);

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as any;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(() => {
  server?.close();
});

describe('Frontend-to-Backend Integration Simulation', () => {
  let employeeCookie: string;
  let adminCookie: string;
  let superAdminCookie: string;

  it('SvelteKit login proxy flow: Employee login sets session cookie', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'pooja.hegde@trs-work-updates.local',
        password: 'Employee@2026!',
        rememberMe: true
      })
    });

    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie);
    employeeCookie = setCookie.split(';')[0];
    assert.ok(employeeCookie.startsWith('workpulse_session='));

    const data = await res.json();
    assert.equal(data.user.role, 'EMPLOYEE');
    assert.equal(data.user.email, 'pooja.hegde@trs-work-updates.local');
  });

  it('SvelteKit employee proxy flow: Employee dashboard loads with session cookie', async () => {
    const res = await fetch(`${baseUrl}/employee/dashboard`, {
      headers: {
        Cookie: employeeCookie
      }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.employee.email, 'pooja.hegde@trs-work-updates.local');
    assert.ok(data.attendance);
    assert.ok(data.reports);
    assert.ok(data.tasks);
  });

  it('SvelteKit admin proxy flow: Admin login and dashboard with session cookie', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kavitha.admin@trs-work-updates.local',
        password: 'AdminPassword@2026!'
      })
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    adminCookie = setCookie!.split(';')[0];

    const dashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: {
        Cookie: adminCookie
      }
    });
    assert.equal(dashRes.status, 200);
    const data = await dashRes.json();
    assert.equal(data.adminUser.role, 'ADMIN');
    assert.ok(data.members.length > 0);
  });

  it('SvelteKit super admin proxy flow: Super Admin login and dashboard with session cookie', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'tech@trsgroup.in',
        password: 'SuperAdmin@2026!'
      })
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    superAdminCookie = setCookie!.split(';')[0];

    const dashRes = await fetch(`${baseUrl}/super-admin/dashboard`, {
      headers: {
        Cookie: superAdminCookie
      }
    });
    assert.equal(dashRes.status, 200);
    const data = await dashRes.json();
    assert.ok(data.stats.organizations >= 2);
    assert.ok(data.admins.length >= 2);
    assert.ok(data.users.length >= 7);
  });

  it('SvelteKit logout proxy flow: signs out and clears session', async () => {
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: employeeCookie
      }
    });

    assert.equal(logoutRes.status, 200);

    // Verify session is now invalid
    const dashRes = await fetch(`${baseUrl}/employee/dashboard`, {
      headers: {
        Cookie: employeeCookie
      }
    });
    assert.equal(dashRes.status, 401);
  });
});
