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

  // Login Super Admin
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

  // Login Admin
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

  // Login Employee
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

describe('Leave Management Feature', () => {
  let createdEmployeeLeaveId: string;
  let createdAdminLeaveId: string;

  it('Employee applies for leave and it is routed to Admin for approval', async () => {
    const res = await fetch(`${baseUrl}/employee/leave`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({
        leaveType: 'Casual Leave',
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        days: 3,
        reason: 'Attending annual family gathering in Kerala.'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.leaveRequest);
    assert.equal(data.leaveRequest.status, 'Pending');
    assert.equal(data.leaveRequest.userRole, 'EMPLOYEE');
    assert.equal(data.leaveRequest.leaveType, 'Casual Leave');
    assert.equal(data.leaveRequest.days, 3);
    assert.equal(data.leaveRequest.adminId, 'ADM-001');
    assert.match(data.message, /Admin approval/i);

    createdEmployeeLeaveId = data.leaveRequest.id;

    // Verify employee dashboard includes this leave request
    const dashRes = await fetch(`${baseUrl}/employee/dashboard`, {
      headers: { Authorization: `Bearer ${employeeToken}` }
    });
    assert.equal(dashRes.status, 200);
    const dash = await dashRes.json();
    assert.ok(Array.isArray(dash.leaveRequests));
    const found = dash.leaveRequests.find((l: any) => l.id === createdEmployeeLeaveId);
    assert.ok(found, 'Created leave request should appear in employee dashboard');
    assert.equal(found.status, 'Pending');
  });

  it('Admin dashboard displays employee leave request and Admin approves it', async () => {
    // 1. Check Admin dashboard has pending employee leave request
    const dashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(dashRes.status, 200);
    const dash = await dashRes.json();
    assert.ok(Array.isArray(dash.leaveRequests));
    const pendingLeave = dash.leaveRequests.find((l: any) => l.id === createdEmployeeLeaveId);
    assert.ok(pendingLeave, 'Employee leave request should appear in Admin dashboard for approval');

    // 2. Admin approves the employee leave request
    const reviewRes = await fetch(`${baseUrl}/admin/leaves/${createdEmployeeLeaveId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        action: 'approve',
        feedback: 'Approved. Please coordinate client handovers before leave dates.'
      })
    });

    assert.equal(reviewRes.status, 200);
    const reviewData = await reviewRes.json();
    assert.equal(reviewData.leave.status, 'Approved');
    assert.equal(reviewData.leave.reviewedBy, 'Kavitha Nair');
    assert.match(reviewData.message, /approved/i);

    // 3. Verify Employee dashboard reflects the approved status
    const empDashRes = await fetch(`${baseUrl}/employee/dashboard`, {
      headers: { Authorization: `Bearer ${employeeToken}` }
    });
    const empDash = await empDashRes.json();
    const approvedLeave = empDash.leaveRequests.find((l: any) => l.id === createdEmployeeLeaveId);
    assert.equal(approvedLeave.status, 'Approved');
    assert.equal(approvedLeave.feedback, 'Approved. Please coordinate client handovers before leave dates.');
  });

  it('Admin applies for leave and it is routed to Super Admin for approval', async () => {
    const res = await fetch(`${baseUrl}/admin/leave`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        leaveType: 'Earned Leave',
        startDate: '2026-12-24',
        endDate: '2026-12-28',
        days: 5,
        reason: 'Year-end personal vacation and family time.'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.leaveRequest);
    assert.equal(data.leaveRequest.status, 'Pending');
    assert.equal(data.leaveRequest.userRole, 'ADMIN');
    assert.equal(data.leaveRequest.leaveType, 'Earned Leave');
    assert.equal(data.leaveRequest.days, 5);
    assert.equal(data.leaveRequest.adminId, 'SUPER_ADMIN');
    assert.match(data.message, /Super Admin approval/i);

    createdAdminLeaveId = data.leaveRequest.id;

    // Check Admin dashboard has this in adminLeaveRequests
    const adminDashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminDash = await adminDashRes.json();
    assert.ok(Array.isArray(adminDash.adminLeaveRequests));
    const adminFound = adminDash.adminLeaveRequests.find((l: any) => l.id === createdAdminLeaveId);
    assert.ok(adminFound, 'Admin own leave should appear in adminLeaveRequests awaiting Super Admin');
    assert.equal(adminFound.status, 'Pending');
  });

  it('Super Admin dashboard displays Admin leave request and Super Admin approves it', async () => {
    // 1. Check Super Admin dashboard has pending admin leave request
    const saDashRes = await fetch(`${baseUrl}/super-admin/dashboard`, {
      headers: { Authorization: `Bearer ${superAdminToken}` }
    });
    assert.equal(saDashRes.status, 200);
    const saDash = await saDashRes.json();
    assert.ok(Array.isArray(saDash.adminLeaveRequests));
    const foundAdminLeave = saDash.adminLeaveRequests.find((l: any) => l.id === createdAdminLeaveId);
    assert.ok(foundAdminLeave, 'Admin leave should appear in Super Admin dashboard for review');

    // 2. Super Admin approves Admin leave request
    const reviewRes = await fetch(`${baseUrl}/super-admin/leaves/${createdAdminLeaveId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        action: 'approve',
        feedback: 'Approved by Super Admin. Have a restful vacation.'
      })
    });

    assert.equal(reviewRes.status, 200);
    const reviewData = await reviewRes.json();
    assert.equal(reviewData.leave.status, 'Approved');
    assert.equal(reviewData.leave.reviewedBy, 'Rajesh Sharma');
    assert.match(reviewData.message, /approved/i);

    // 3. Verify Admin dashboard now shows their leave as Approved by Super Admin
    const adminDashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminDash = await adminDashRes.json();
    const approvedAdminLeave = adminDash.adminLeaveRequests.find((l: any) => l.id === createdAdminLeaveId);
    assert.equal(approvedAdminLeave.status, 'Approved');
    assert.equal(approvedAdminLeave.reviewedBy, 'Rajesh Sharma');
  });

  it('Rejects leave application if required fields are missing', async () => {
    const res = await fetch(`${baseUrl}/employee/leave`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({
        leaveType: '',
        startDate: '',
        reason: ''
      })
    });
    assert.equal(res.status, 400);
  });

  it('Regular employee cannot review leave requests (RBAC check)', async () => {
    const res = await fetch(`${baseUrl}/admin/leaves/${createdEmployeeLeaveId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({ action: 'approve' })
    });
    assert.equal(res.status, 403);
  });
});
