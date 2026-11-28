import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { getDatabase } from '../src/config/database.js';
import { initializeSchema } from '../src/models/schema.js';
import { seedInitialData } from '../src/services/seed.service.js';
import http from 'node:http';

let server: http.Server;
let baseUrl: string;
let adminToken: string;
let employeeToken: string;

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

  // Login as Employee
  const empRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'arun.employee@trs-work-updates.local',
      password: 'Employee@2026!'
    })
  });
  const empData = await empRes.json();
  employeeToken = empData.token;
});

after(() => {
  server?.close();
});

describe('Admin API', () => {
  it('should fetch the admin dashboard with team statistics', async () => {
    const res = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.adminUser.id, 'ADM-001');
    assert.ok(data.stats);
    assert.equal(typeof data.stats.totalMembers, 'number');
    assert.ok(Array.isArray(data.members));
    assert.ok(Array.isArray(data.attendance));
    assert.ok(Array.isArray(data.reports));
    assert.ok(Array.isArray(data.tasks));
    assert.ok(Array.isArray(data.onDutyRequests));
  });

  it('should forbid employee from accessing admin dashboard (403)', async () => {
    const res = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${employeeToken}` }
    });

    assert.equal(res.status, 403);
    const data = await res.json();
    assert.ok(data.message.includes('restricted'));
  });

  it('should review and approve a work report', async () => {
    const res = await fetch(`${baseUrl}/admin/reports/rep-001/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        action: 'approve',
        feedback: 'Good work on chiller maintenance.'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.report.status, 'Approved');
    assert.equal(data.report.feedback, 'Good work on chiller maintenance.');
    assert.equal(data.report.reviewedBy, 'Kavitha Nair');
  });

  it('should review and approve an On-Duty request', async () => {
    const res = await fetch(`${baseUrl}/admin/on-duty/OD-2026-001/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        action: 'approve',
        feedback: 'Approved for client meeting.'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.onDuty.status, 'Approved');
    assert.equal(data.onDuty.reviewedBy, 'Kavitha Nair');
  });

  it('should assign a new task to an employee', async () => {
    const res = await fetch(`${baseUrl}/admin/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        title: 'Calibrate pressure relief valves',
        employeeId: 'EMP-101',
        project: 'Metro Line HVAC Maintenance',
        dueDate: '2026-10-30',
        priority: 'High',
        description: 'Check secondary line pressure sensors.'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.task.title, 'Calibrate pressure relief valves');
    assert.equal(data.task.employeeId, 'EMP-101');
    assert.equal(data.task.priority, 'High');
    assert.equal(data.task.status, 'To do');
  });
});
