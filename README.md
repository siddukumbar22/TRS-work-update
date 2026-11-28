# WorkPulse — Complete Platform (Frontend + Backend)

Production-ready enterprise employee work updates, attendance tracking, and task management platform.

## Project Structure

```
├── Backend/                 # Production Node.js + Express + TypeScript API Service
│   ├── src/                 # Modular architecture (routes, controllers, services, repositories)
│   ├── tests/               # 27 automated integration tests covering all features
│   ├── schema.sql           # Production MySQL schema
│   ├── package.json
│   └── README.md
│
├── Frontend/                # SvelteKit + TailwindCSS platform frontend
│   ├── src/                 # Role-based pages (Login, Employee, Admin, Super Admin)
│   ├── .env                 # Configured with Backend proxy URLs
│   └── package.json
│
└── README.md                # System instructions & quick start guide
```

---

## Quick Start Guide

### Step 1: Start the Backend (Terminal 1)

```bash
cd Backend
npm install
npm test      # Runs all 27 automated integration tests
npm run dev   # Starts API server on http://localhost:3001
```

### Step 2: Start the Frontend (Terminal 2)

```bash
cd Frontend
npm install
npm run dev   # Starts SvelteKit dev server on http://localhost:5173
```

Now open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Pre-configured Login Accounts

All passwords are encrypted with bcrypt:

| Role | Email | Password |
|---|---|---|
| **Super Admin** | `tech@trsgroup.in` | `SuperAdmin@2026!` |
| **Admin / Team Lead** | `kavitha.admin@trs-work-updates.local` | `AdminPassword@2026!` |
| **Admin** | `suresh.admin@trs-work-updates.local` | `AdminPassword@2026!` |
| **Employee** | `arun.employee@trs-work-updates.local` | `Employee@2026!` |
| **Employee** | `pooja.hegde@trs-work-updates.local` | `Employee@2026!` |
| **Employee** | `vikas.gowda@trs-work-updates.local` | `Employee@2026!` |
| **Employee** | `deepa.patil@trs-work-updates.local` | `Employee@2026!` |

---

## Database Options

- **Local Development (Default):** Zero-config built-in SQLite engine stored in `Backend/data/workpulse.db` with WAL mode.
- **Production MySQL:** In `Backend/.env`, set `DB_TYPE=mysql` and provide your MySQL 8+ credentials. Import `Backend/schema.sql` into MySQL.
