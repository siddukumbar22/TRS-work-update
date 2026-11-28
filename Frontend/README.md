# WorkPulse — Complete Role-Based Platform

This project brings the four previously created WorkPulse pages into one SvelteKit application:

- **Login:** `/` — company email/password sign-in; the trusted backend determines the user's role.
- **Super Admin:** `/super-admin` — organization directory, administrator provisioning/access status, all-user directory, platform overview, audit logs.
- **Admin / Team Lead:** `/admin` — team members, attendance, work-report review, change requests, task assignment.
- **Employee:** `/employee` — attendance check-in/check-out, daily work updates, tasks, approval status, profile and password-change UI.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The login page is at `/`; dashboards are at the routes listed above.

### Local demo sign-in

When running in development without `AUTH_API_BASE_URL`, use the demo account below and choose a role on the login page:

- Email: `demo@trs-work-updates.local`
- Password: `TRSWorkUpdatesDemo2026!`
- Roles: Employee, Admin, Super Admin

Override the demo email and password with `TRS_WORK_UPDATES_DEMO_EMAIL` and `TRS_WORK_UPDATES_DEMO_PASSWORD`. Demo authentication is available only in non-production mode and only when no auth service is configured. Role pages load, but their data and actions still require the dashboard APIs below.

## Authentication and backend

`POST /api/auth/login` validates the request and forwards it to the trusted service at `AUTH_API_BASE_URL` + `/auth/login` when configured. In development, if no auth service is configured, the local demo account enables role navigation. Never enable demo authentication in production.

Successful response expected from the trusted service:

```json
{
  "user": { "id": "server-assigned-id", "role": "EMPLOYEE" },
  "mustChangePassword": false
}
```

Supported roles are `SUPER_ADMIN`, `ADMIN`, and `EMPLOYEE`. The server must set a secure, HttpOnly session cookie. Role values must come from the authenticated database record, never from form input. The login page redirects by trusted role to `/super-admin`, `/admin`, or `/employee`.

## Dashboard API contracts

The role pages expect these same-origin endpoints from the authenticated backend:

### Employee
- `GET /api/employee/dashboard` → `{ employee, attendance, attendanceHistory, reports, tasks, onDutyRequests }`
- `POST /api/employee/attendance/check-in`
- `POST /api/employee/attendance/check-out`
- `POST /api/employee/attendance/on-duty` with `{ purpose, clientName, location, duration, hours, notes }`
- `POST /api/employee/reports` and `PATCH /api/employee/reports/:id`
- `PATCH /api/employee/profile`
- `POST /api/employee/change-password`

### Admin
- `GET /api/admin/dashboard` → `{ stats, members, attendance, reports, tasks, onDutyRequests, adminUser, adminAttendance, adminAttendanceHistory }`
- `POST /api/admin/attendance/check-in` and `POST /api/admin/attendance/check-out`
- `POST /api/admin/attendance/on-duty`
- `POST /api/admin/on-duty/:id/review` with `{ action: "approve" | "reject", feedback }`
- `POST /api/admin/reports/:id/review` with `{ action: "approve" | "changes", feedback }`
- `POST /api/admin/tasks`

### Super Admin
- `GET /api/super-admin/dashboard` → `{ stats, admins, organizations, users, auditLogs, attendance, reports, onDutyRequests }`
- `POST /api/super-admin/organizations`
- `POST /api/super-admin/admins`
- `PATCH /api/super-admin/admins/:id/status`

The dashboards make same-origin API requests. Implement these API routes or configure your reverse proxy to forward them to the Express backend. The login proxy alone is included in this frontend starter. The dashboard pages show a connection error/empty states when APIs are unavailable; they do not create fake records.

## Security requirements

- Enforce authorization on the server for every route; hiding a page or button is not security.
- Employee endpoints must use identity from the authenticated session and return only that employee's records.
- Admin endpoints must scope data and actions to the authenticated administrator's assigned team.
- Super Admin endpoints must require a server-verified Super Admin role; log privileged actions in append-only audit logs.
- Hash passwords with Argon2id or bcrypt, use HTTPS, secure HttpOnly/SameSite cookies, CSRF protection, rate limits, session revocation, validation, and database constraints.
- Temporary passwords must be one-time, securely delivered, never logged, and require a password change before normal dashboard access.
- Generate attendance timestamps server-side and verify GPS geofences or short-lived, single-use office QR codes on the server.

## Suggested backend

Node.js + Express + TypeScript, PostgreSQL, Prisma, secure session cookies, Argon2id password hashing, and an email provider for invitations. The repository is the combined frontend and login integration seam, not a complete production backend/database.
