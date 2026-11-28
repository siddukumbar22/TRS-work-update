# WorkPulse Backend API Server

Production-ready Node.js, Express, and TypeScript REST API service for the WorkPulse Platform.

---

## Architecture Overview

```
Backend/
├── .env.example              # Environment variables template
├── .env                      # Local environment configuration
├── package.json              # Dependencies and lifecycle scripts
├── tsconfig.json             # TypeScript compiler configuration
├── schema.sql                # Production MySQL DDL schema with foreign keys and indexes
├── src/
│   ├── app.ts                # Express setup (Helmet, CORS, CookieParser, RateLimiters)
│   ├── server.ts             # Server entry point with bootstrap and graceful shutdown
│   ├── config/
│   │   ├── env.ts            # Validated environment configuration
│   │   └── database.ts       # Database abstraction (MySQL 8+ and Node 24 SQLite fallback)
│   ├── controllers/
│   │   ├── auth.controller.ts        # Login, logout, password change
│   │   ├── employee.controller.ts    # Dashboard, GPS/QR check-in, check-out, on-duty, reports, profile
│   │   ├── admin.controller.ts       # Dashboard, attendance, report review, on-duty review, tasks
│   │   ├── superAdmin.controller.ts  # Organizations, admin provisioning, user directory, audit logs
│   │   └── health.controller.ts      # Health diagnostics
│   ├── middleware/
│   │   ├── auth.middleware.ts        # Cookie & Bearer session validation, role authorization
│   │   ├── error.middleware.ts       # Centralized error handler and 404 response
│   │   └── rateLimit.middleware.ts   # Brute-force protection & API rate limits
│   ├── models/
│   │   └── schema.ts         # Schema creation and migration runner
│   ├── repositories/
│   │   ├── user.repository.ts
│   │   ├── session.repository.ts
│   │   ├── organization.repository.ts
│   │   ├── attendance.repository.ts
│   │   ├── onDuty.repository.ts
│   │   ├── report.repository.ts
│   │   ├── task.repository.ts
│   │   └── audit.repository.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── employee.routes.ts
│   │   ├── admin.routes.ts
│   │   ├── superAdmin.routes.ts
│   │   └── index.ts
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── employee.service.ts
│   │   ├── admin.service.ts
│   │   ├── superAdmin.service.ts
│   │   └── seed.service.ts
│   ├── types/
│   │   ├── index.ts          # Shared TypeScript interfaces
│   │   └── express.d.ts      # Augmented Express types
│   └── utils/
│       ├── errors.ts         # ApiError class with status codes
│       ├── password.ts       # Bcrypt password hashing
│       └── geofence.ts       # Server-side GPS & QR verification
└── tests/
    ├── auth.test.ts
    ├── employee.test.ts
    ├── admin.test.ts
    ├── superAdmin.test.ts
    └── frontend-integration.test.ts
```

---

## Default Seed User Credentials

All sample accounts are pre-configured with secure bcrypt-hashed passwords:

| Role | Name | Email | Password |
|---|---|---|---|
| **Super Admin** | Rajesh Sharma | `tech@trsgroup.in` | `SuperAdmin@2026!` |
| **Admin** | Kavitha Nair | `kavitha.admin@trs-work-updates.local` | `AdminPassword@2026!` |
| **Admin** | Suresh Kumar | `suresh.admin@trs-work-updates.local` | `AdminPassword@2026!` |
| **Employee** | Arun Varma | `arun.employee@trs-work-updates.local` | `Employee@2026!` |
| **Employee** | Pooja Hegde | `pooja.hegde@trs-work-updates.local` | `Employee@2026!` |
| **Employee** | Vikas Gowda | `vikas.gowda@trs-work-updates.local` | `Employee@2026!` |
| **Employee** | Deepa Patil | `deepa.patil@trs-work-updates.local` | `Employee@2026!` |
| **Demo User** | Demo Employee | `demo@trs-work-updates.local` | `TRSWorkUpdatesDemo2026!` |

---

## Database Configuration

The backend supports **MySQL 8+** (for production environments) and **built-in SQLite** (for local development and instant automated testing).

### Option A: MySQL 8+ Setup

1. Create database:
   ```sql
   mysql -u root -p < schema.sql
   ```
2. In `Backend/.env`, configure:
   ```env
   DB_TYPE=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=workpulse_db
   ```

### Option B: Zero-Config Local SQLite (Default in .env)

No database installation required. Node 24 automatically manages `./data/workpulse.db` with write-ahead logging (WAL).
```env
DB_TYPE=sqlite
SQLITE_DB_PATH=./data/workpulse.db
```

---

## API Endpoints Reference

### 1. Authentication (`/auth` and `/api/auth`)

#### `POST /auth/login`
- **Description:** Authenticates user credentials, sets HttpOnly session cookie, and returns user profile.
- **Request Body:**
  ```json
  {
    "email": "arun.employee@trs-work-updates.local",
    "password": "Employee@2026!",
    "rememberMe": true
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "user": {
      "id": "EMP-101",
      "name": "Arun Varma",
      "email": "arun.employee@trs-work-updates.local",
      "role": "EMPLOYEE",
      "department": "Field Engineering & Operations",
      "organization": "Taaynadu Raghavendra Servicess Private Limited",
      "organizationId": "org-01",
      "teamLead": "Kavitha Nair",
      "adminId": "ADM-001",
      "status": "Active",
      "phone": "+91 98450 44556",
      "temporaryPassword": false
    },
    "token": "wp_4d89a...",
    "mustChangePassword": false
  }
  ```

#### `POST /auth/logout`
- **Description:** Revokes session from server and clears cookie.
- **Headers:** `Cookie: workpulse_session=...` or `Authorization: Bearer <token>`
- **Response (200 OK):** `{"message": "Signed out successfully."}`

#### `POST /auth/change-password`
- **Description:** Changes user password, verifies current password, updates bcrypt hash.
- **Request Body:**
  ```json
  {
    "currentPassword": "CurrentPassword123!",
    "newPassword": "NewStrongPassword2026!"
  }
  ```
- **Response (200 OK):** `{"message": "Password updated successfully."}`

---

### 2. Employee Endpoints (`/employee` and `/api/employee`)

#### `GET /employee/dashboard`
- **Authorization:** `EMPLOYEE`, `ADMIN`, or `SUPER_ADMIN`
- **Response (200 OK):**
  ```json
  {
    "employee": { ... },
    "attendance": {
      "state": "checked-in",
      "checkInTime": "2026-10-24T09:00:00.000Z",
      "workingHours": 7.5,
      "verificationMethod": "GPS"
    },
    "attendanceHistory": [ ... ],
    "reports": [ ... ],
    "tasks": [ ... ],
    "onDutyRequests": [ ... ]
  }
  ```

#### `POST /employee/attendance/check-in`
- **Request Body:**
  ```json
  {
    "method": "gps",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "accuracyMeters": 15
  }
  ```
- **Response (200 OK):** `{"message": "Check-in recorded at ...", "record": { ... }}`

#### `POST /employee/attendance/check-out`
- **Response (200 OK):** `{"message": "Check-out recorded at ... Logged X hours.", "record": { ... }}`

#### `POST /employee/attendance/on-duty`
- **Request Body:**
  ```json
  {
    "purpose": "Client Meeting",
    "clientName": "L&T Infotech HQ",
    "location": "Electronic City, Bengaluru",
    "duration": "Full Day",
    "hours": 8,
    "notes": "Annual electrical audit."
  }
  ```
- **Response (200 OK):** `{"message": "On-Duty request submitted for Admin approval.", "onDutyRequest": { ... }}`

#### `POST /employee/reports`
- **Request Body:**
  ```json
  {
    "project": "Metro Line HVAC Maintenance",
    "completed": "Replaced coolant filter and calibrated pressure.",
    "hours": 8,
    "blockers": "None",
    "nextPlan": "Motor tests tomorrow",
    "action": "submit"
  }
  ```
- **Response (200 OK):** `{"message": "Work report submitted for Team Lead approval.", "report": { ... }}`

#### `PATCH /employee/reports/:id`
- **Description:** Updates existing report (draft or revision).

#### `PATCH /employee/profile`
- **Request Body:** `{"name": "Arun Varma", "phone": "+91 98450 44556"}`

---

### 3. Admin Endpoints (`/admin` and `/api/admin`)

#### `GET /admin/dashboard`
- **Authorization:** `ADMIN` or `SUPER_ADMIN`
- **Response (200 OK):**
  ```json
  {
    "adminUser": { ... },
    "stats": {
      "totalMembers": 4,
      "activeMembers": 4,
      "presentToday": 3,
      "pendingReports": 2,
      "pendingOnDuty": 1,
      "tasksInProgress": 2
    },
    "members": [ ... ],
    "attendance": [ ... ],
    "reports": [ ... ],
    "tasks": [ ... ],
    "onDutyRequests": [ ... ]
  }
  ```

#### `POST /admin/reports/:id/review`
- **Request Body:** `{"action": "approve" | "changes", "feedback": "Notes here"}`

#### `POST /admin/on-duty/:id/review`
- **Request Body:** `{"action": "approve" | "reject", "feedback": "Notes here"}`

#### `POST /admin/tasks`
- **Request Body:**
  ```json
  {
    "title": "Inspect sub-station electrical panels",
    "employeeId": "EMP-101",
    "project": "Metro HVAC",
    "dueDate": "2026-10-30",
    "priority": "High",
    "description": "Thermographic scan"
  }
  ```

---

### 4. Super Admin Endpoints (`/super-admin` and `/api/super-admin`)

#### `GET /super-admin/dashboard`
- **Authorization:** `SUPER_ADMIN`
- **Response (200 OK):** Platform statistics, organizations, administrators, users, attendance, reports, audit logs.

#### `POST /super-admin/organizations`
- **Request Body:** `{"name": "TRS Energy", "code": "TRS-NRG", "status": "Active"}`

#### `POST /super-admin/admins`
- **Request Body:**
  ```json
  {
    "name": "Naveen Rao",
    "email": "naveen.admin@trs-work-updates.local",
    "organizationId": "org-01",
    "department": "Solar Division",
    "temporaryPassword": "TempPassword@2026!"
  }
  ```

#### `PATCH /super-admin/admins/:id/status`
- **Request Body:** `{"status": "Active" | "Suspended"}`

---

## Running the Application

### 1. Install & Test Backend
```bash
cd Backend
npm install
npm test
```

### 2. Run Backend in Development Mode
```bash
npm run dev
# Starts server on http://localhost:3001
```

### 3. Build & Run Backend in Production Mode
```bash
npm run build
npm start
```
