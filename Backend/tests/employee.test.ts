import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { getDatabase } from '../src/config/database.js';
import { initializeSchema } from '../src/models/schema.js';
import { seedInitialData } from '../src/services/seed.service.js';
import http from 'node:http';

let server: http.Server;
let baseUrl: string;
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

  // Login as employee
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'arun.employee@trs-work-updates.local',
      password: 'Employee@2026!'
    })
  });
  const data = await res.json();
  employeeToken = data.token;
});

after(() => {
  server?.close();
});

describe('Employee API', () => {
  it('should fetch the employee dashboard', async () => {
    const res = await fetch(`${baseUrl}/employee/dashboard`, {
      headers: { Authorization: `Bearer ${employeeToken}` }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.employee.id, 'EMP-101');
    assert.ok(data.attendance);
    assert.ok(Array.isArray(data.attendanceHistory));
    assert.ok(Array.isArray(data.reports));
    assert.ok(Array.isArray(data.tasks));
    assert.ok(Array.isArray(data.onDutyRequests));
  });

  it('should record GPS check-in', async () => {
    const res = await fetch(`${baseUrl}/employee/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({
        method: 'gps',
        latitude: 12.9716,
        longitude: 77.5946,
        accuracyMeters: 15
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.message.includes('Check-in recorded'));
    assert.equal(data.record.status, 'Checked In');
  });

  it('should record check-out', async () => {
    const res = await fetch(`${baseUrl}/employee/attendance/check-out`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: '{}'
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.message.includes('Check-out recorded'));
    assert.equal(data.record.status, 'Checked Out');
  });

  it('should submit an On-Duty request', async () => {
    const res = await fetch(`${baseUrl}/employee/attendance/on-duty`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({
        purpose: 'Client Meeting',
        clientName: 'Infosys Campus Phase 2',
        location: 'Electronics City, Bengaluru',
        duration: 'Half Day (Morning)',
        hours: 4.5,
        notes: 'Discussion on HVAC retrofit.'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.message.includes('submitted for Admin approval'));
    assert.equal(data.onDutyRequest.clientName, 'Infosys Campus Phase 2');
    assert.equal(data.onDutyRequest.status, 'Pending');
  });

  it('should create and submit a daily work report', async () => {
    const res = await fetch(`${baseUrl}/employee/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({
        project: 'Metro Line HVAC Maintenance',
        completed: 'Serviced air handling unit #5 and replaced compressor filter.',
        hours: 8,
        blockers: 'None',
        nextPlan: 'Calibrate pressure gauges tomorrow.',
        action: 'submit'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.message.includes('submitted for Team Lead approval'));
    assert.equal(data.report.status, 'Pending');
    assert.equal(data.report.project, 'Metro Line HVAC Maintenance');
  });

  it('should update employee profile details', async () => {
    const res = await fetch(`${baseUrl}/employee/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({
        name: 'Arun Varma (Lead)',
        phone: '+91 98450 99887'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.employee.name, 'Arun Varma (Lead)');
    assert.equal(data.employee.phone, '+91 98450 99887');
  });
});
