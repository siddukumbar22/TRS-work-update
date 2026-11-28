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

describe('Authentication API', () => {
  it('should successfully sign in with valid employee credentials', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'arun.employee@trs-work-updates.local',
        password: 'Employee@2026!',
        rememberMe: true
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.email, 'arun.employee@trs-work-updates.local');
    assert.equal(data.user.role, 'EMPLOYEE');
    assert.ok(data.token);
    assert.equal(typeof data.mustChangePassword, 'boolean');

    // Cookie check
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie?.includes('workpulse_session='));
  });

  it('should reject login with wrong password (401)', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'arun.employee@trs-work-updates.local',
        password: 'WrongPassword123!'
      })
    });

    assert.equal(res.status, 401);
    const data = await res.json();
    assert.ok(data.message.includes('incorrect') || data.message.includes('Invalid'));
  });

  it('should reject login with non-existent email (401)', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nonexistent@company.local',
        password: 'SomePassword123!'
      })
    });

    assert.equal(res.status, 401);
  });

  it('should sign in with admin credentials', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kavitha.admin@trs-work-updates.local',
        password: 'AdminPassword@2026!'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.role, 'ADMIN');
  });

  it('should sign in with super admin credentials', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'tech@trsgroup.in',
        password: 'SuperAdmin@2026!'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.role, 'SUPER_ADMIN');
  });

  it('should log out successfully and invalidate session', async () => {
    // 1. Log in
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'arun.employee@trs-work-updates.local',
        password: 'Employee@2026!'
      })
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // 2. Log out
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    });

    assert.equal(logoutRes.status, 200);
    const logoutData = await logoutRes.json();
    assert.equal(logoutData.message, 'Signed out successfully.');

    // 3. Try accessing protected route with invalidated token
    const testRes = await fetch(`${baseUrl}/employee/dashboard`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(testRes.status, 401);
  });
});
