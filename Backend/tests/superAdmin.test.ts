import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { getDatabase } from '../src/config/database.js';
import { initializeSchema } from '../src/models/schema.js';
import { seedInitialData } from '../src/services/seed.service.js';
import http from 'node:http';

let server: http.Server;
let baseUrl: string;
let superAdminToken: string;
let adminToken: string;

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

  // Login as Super Admin
  const saRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'tech@trsgroup.in',
      password: 'SuperAdmin@2026!'
    })
  });
  const saData = await saRes.json();
  superAdminToken = saData.token;

  // Login as Admin
  const adminRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'kavitha.admin@trs-work-updates.local',
      password: 'AdminPassword@2026!'
    })
  });
  const adminData = await adminRes.json();
  adminToken = adminData.token;
});

after(() => {
  server?.close();
});

describe('Super Admin API', () => {
  it('should fetch the super admin dashboard overview', async () => {
    const res = await fetch(`${baseUrl}/super-admin/dashboard`, {
      headers: { Authorization: `Bearer ${superAdminToken}` }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.stats);
    assert.ok(data.stats.employees >= 1);
    assert.ok(data.stats.admins >= 1);
    assert.ok(data.stats.organizations >= 1);
    assert.ok(Array.isArray(data.admins));
    assert.ok(Array.isArray(data.organizations));
    assert.ok(Array.isArray(data.users));
    assert.ok(Array.isArray(data.auditLogs));
  });

  it('should forbid admin from accessing super admin dashboard (403)', async () => {
    const res = await fetch(`${baseUrl}/super-admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.equal(res.status, 403);
  });

  it('should create a new organization', async () => {
    const res = await fetch(`${baseUrl}/super-admin/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        name: 'TRS Renewable Energy Division',
        code: `TRS-REN-${Date.now().toString().slice(-4)}`,
        status: 'Active'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.organization);
    assert.equal(data.organization.name, 'TRS Renewable Energy Division');
  });

  it('should provision a new administrator', async () => {
    const uniqueEmail = `test.admin.${Date.now()}@trs-work-updates.local`;
    const res = await fetch(`${baseUrl}/super-admin/admins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        name: 'Naveen Rao',
        email: uniqueEmail,
        organizationId: 'org-01',
        department: 'Operations',
        temporaryPassword: 'TempAdminPassword@2026!'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.admin);
    assert.equal(data.admin.email, uniqueEmail);
    assert.equal(data.admin.role, 'ADMIN');
    assert.equal(data.admin.temporaryPassword, true);
  });

  it('should update administrator status to Suspended and back to Active', async () => {
    // 1. Suspend
    const suspendRes = await fetch(`${baseUrl}/super-admin/admins/ADM-002/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({ status: 'Suspended' })
    });
    assert.equal(suspendRes.status, 200);
    const suspendData = await suspendRes.json();
    assert.equal(suspendData.admin.status, 'Suspended');

    // 2. Activate back
    const activateRes = await fetch(`${baseUrl}/super-admin/admins/ADM-002/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({ status: 'Active' })
    });
    assert.equal(activateRes.status, 200);
    const activateData = await activateRes.json();
    assert.equal(activateData.admin.status, 'Active');
  });
});
