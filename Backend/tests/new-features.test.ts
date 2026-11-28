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

describe('New Features API Integration', () => {
  let createdAdminEmail: string;
  let createdAdminTempPass: string;
  let createdEmployeeEmail: string;
  let createdEmployeeTempPass: string;
  let createdEmployeeId: string;

  it('Super Admin creates new Admin via POST /api/admins with auto-generated temp password', async () => {
    createdAdminEmail = `admin.new.${Date.now()}@trs-work-updates.local`;
    const res = await fetch(`${baseUrl}/api/admins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        name: 'Divya Sharma',
        email: createdAdminEmail,
        organizationId: 'org-01',
        department: 'Engineering'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.admin);
    assert.equal(data.admin.email, createdAdminEmail);
    assert.equal(data.admin.role, 'ADMIN');
    assert.equal(data.admin.temporaryPassword, true);
    assert.ok(data.temporaryPassword);
    assert.ok(data.temporaryPassword.length >= 12);
    assert.equal(data.emailSent, true);
    createdAdminTempPass = data.temporaryPassword;
  });

  it('Super Admin creation rejects duplicate email', async () => {
    const res = await fetch(`${baseUrl}/api/admins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      },
      body: JSON.stringify({
        name: 'Another Admin',
        email: createdAdminEmail,
        organizationId: 'org-01'
      })
    });

    assert.equal(res.status, 409);
  });

  it('Admin can resend credentials for an administrator', async () => {
    const res = await fetch(`${baseUrl}/super-admin/admins/ADM-001/resend-credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`
      }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.temporaryPassword);
    assert.equal(data.emailSent, true);
  });

  it('Admin creates new Employee via POST /api/employees', async () => {
    createdEmployeeEmail = `emp.new.${Date.now()}@trs-work-updates.local`;
    const res = await fetch(`${baseUrl}/api/employees`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        name: 'Rahul Verma',
        email: createdEmployeeEmail,
        phone: '+91 9876543210'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.employee);
    assert.equal(data.employee.email, createdEmployeeEmail);
    assert.equal(data.employee.role, 'EMPLOYEE');
    assert.equal(data.employee.temporaryPassword, true);
    assert.ok(data.temporaryPassword);
    assert.ok(data.temporaryPassword.length >= 12);
    assert.equal(data.emailSent, true);
    createdEmployeeTempPass = data.temporaryPassword;
    createdEmployeeId = data.employee.id;
  });

  it('Admin can resend credentials for an employee', async () => {
    const res = await fetch(`${baseUrl}/admin/employees/${createdEmployeeId}/resend-credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.temporaryPassword);
    createdEmployeeTempPass = data.temporaryPassword;
  });

  it('Regular employee cannot create Admin or Employee (RBAC check)', async () => {
    const resAdmin = await fetch(`${baseUrl}/api/admins`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({ name: 'Hacker', email: 'hacker@test.local', organizationId: 'org-01' })
    });
    assert.equal(resAdmin.status, 403);

    const resEmp = await fetch(`${baseUrl}/api/employees`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${employeeToken}`
      },
      body: JSON.stringify({ name: 'Hacker', email: 'hacker2@test.local' })
    });
    assert.equal(resEmp.status, 403);
  });

  it('New Admin first login requires password change', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: createdAdminEmail,
        password: createdAdminTempPass
      })
    });

    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.mustChangePassword, true);
    const adminSessionToken = loginData.token;

    // Change password with wrong old password should fail (400)
    const failRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminSessionToken}`
      },
      body: JSON.stringify({
        currentPassword: 'IncorrectOldPassword123!',
        newPassword: 'BrandNewSecurePassword@2026!'
      })
    });
    assert.equal(failRes.status, 400);

    // Reuse of current password should fail (400)
    const reuseRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminSessionToken}`
      },
      body: JSON.stringify({
        currentPassword: createdAdminTempPass,
        newPassword: createdAdminTempPass
      })
    });
    assert.equal(reuseRes.status, 400);

    // Successful password change
    const successRes = await fetch(`${baseUrl}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminSessionToken}`
      },
      body: JSON.stringify({
        currentPassword: createdAdminTempPass,
        newPassword: 'BrandNewSecurePassword@2026!'
      })
    });
    assert.equal(successRes.status, 200);

    // Next login should not require password change
    const secondLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: createdAdminEmail,
        password: 'BrandNewSecurePassword@2026!'
      })
    });
    assert.equal(secondLogin.status, 200);
    const secondData = await secondLogin.json();
    assert.equal(secondData.mustChangePassword, false);
  });

  it('GET /api/users/me returns authenticated user profile', async () => {
    const res = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.user);
    assert.equal(data.user.role, 'ADMIN');
    assert.equal(data.user.email, 'kavitha.admin@trs-work-updates.local');
  });

  it('PATCH /api/users/me updates permitted profile fields', async () => {
    const res = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        name: 'Kavitha R. Sharma',
        phone: '+91 9988776655'
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.name, 'Kavitha R. Sharma');
    assert.equal(data.user.phone, '+91 9988776655');

    // Restore original name so subsequent tests with seeded data pass
    await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        name: 'Kavitha Nair',
        phone: '+91 98765 43211'
      })
    });
  });
});
