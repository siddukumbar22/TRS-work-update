import { DatabaseClient } from '../config/database.js';
import { UserRepository } from '../repositories/user.repository.js';
import { OrganizationRepository } from '../repositories/organization.repository.js';
import { AttendanceRepository } from '../repositories/attendance.repository.js';
import { OnDutyRepository } from '../repositories/onDuty.repository.js';
import { LeaveRepository } from '../repositories/leave.repository.js';
import { ReportRepository } from '../repositories/report.repository.js';
import { TaskRepository } from '../repositories/task.repository.js';
import { AuditRepository } from '../repositories/audit.repository.js';
import { hashPasswordSync } from '../utils/password.js';

export async function seedInitialData(db: DatabaseClient): Promise<void> {
  const userRepo = new UserRepository(db);
  const orgRepo = new OrganizationRepository(db);
  const attRepo = new AttendanceRepository(db);
  const odRepo = new OnDutyRepository(db);
  const repRepo = new ReportRepository(db);
  const leaveRepo = new LeaveRepository(db);
  const taskRepo = new TaskRepository(db);
  const auditRepo = new AuditRepository(db);

  // Check if already seeded
  const existingUsers = await userRepo.findAll();
  if (existingUsers.length > 0) {
    return;
  }

  console.log('[Seed] Seeding initial database records with secure hashed credentials...');

  const today = new Date().toISOString().slice(0, 10);

  // 1. Organizations
  const org1 = await orgRepo.create({
    id: 'org-01',
    name: 'Taaynadu Raghavendra Servicess Private Limited',
    code: 'TRS-MAIN',
    employees: 48,
    admins: 6,
    status: 'Active'
  });

  const org2 = await orgRepo.create({
    id: 'org-02',
    name: 'TRS Facility & Infrastructure Solutions',
    code: 'TRS-FAC',
    employees: 32,
    admins: 3,
    status: 'Active'
  });

  // Default Passwords (all securely hashed with bcrypt):
  const passSuperAdmin = hashPasswordSync('SuperAdmin@2026!');
  const passAdmin = hashPasswordSync('AdminPassword@2026!');
  const passEmployee = hashPasswordSync('Employee@2026!');
  const passDemo = hashPasswordSync('TRSWorkUpdatesDemo2026!');

  // 2. Users
  await userRepo.create({
    id: 'SA-001',
    name: 'Rajesh Sharma',
    email: 'tech@trsgroup.in',
    passwordHash: passSuperAdmin,
    role: 'SUPER_ADMIN',
    department: 'Executive Management',
    organization: org1.name,
    organizationId: org1.id,
    status: 'Active',
    phone: '+91 98450 11223'
  });

  await userRepo.create({
    id: 'ADM-001',
    name: 'Kavitha Nair',
    email: 'kavitha.admin@trs-work-updates.local',
    passwordHash: passAdmin,
    role: 'ADMIN',
    department: 'Field Engineering & Operations',
    organization: org1.name,
    organizationId: org1.id,
    status: 'Active',
    phone: '+91 98450 22334'
  });

  await userRepo.create({
    id: 'ADM-002',
    name: 'Suresh Kumar',
    email: 'suresh.admin@trs-work-updates.local',
    passwordHash: passAdmin,
    role: 'ADMIN',
    department: 'Client Services & Audits',
    organization: org1.name,
    organizationId: org1.id,
    status: 'Active',
    phone: '+91 98450 33445'
  });

  await userRepo.create({
    id: 'EMP-101',
    name: 'Arun Varma',
    email: 'arun.employee@trs-work-updates.local',
    passwordHash: passEmployee,
    role: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    organization: org1.name,
    organizationId: org1.id,
    teamLead: 'Kavitha Nair',
    adminId: 'ADM-001',
    status: 'Active',
    phone: '+91 98450 44556'
  });

  await userRepo.create({
    id: 'EMP-102',
    name: 'Pooja Hegde',
    email: 'pooja.hegde@trs-work-updates.local',
    passwordHash: passEmployee,
    role: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    organization: org1.name,
    organizationId: org1.id,
    teamLead: 'Kavitha Nair',
    adminId: 'ADM-001',
    status: 'Active',
    phone: '+91 98450 55667'
  });

  await userRepo.create({
    id: 'EMP-103',
    name: 'Vikas Gowda',
    email: 'vikas.gowda@trs-work-updates.local',
    passwordHash: passEmployee,
    role: 'EMPLOYEE',
    department: 'Client Services & Audits',
    organization: org1.name,
    organizationId: org1.id,
    teamLead: 'Suresh Kumar',
    adminId: 'ADM-002',
    status: 'Active',
    phone: '+91 98450 66778'
  });

  await userRepo.create({
    id: 'EMP-104',
    name: 'Deepa Patil',
    email: 'deepa.patil@trs-work-updates.local',
    passwordHash: passEmployee,
    role: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    organization: org1.name,
    organizationId: org1.id,
    teamLead: 'Kavitha Nair',
    adminId: 'ADM-001',
    status: 'Active',
    phone: '+91 98450 77889'
  });

  // Demo user (for frontend compatibility if needed)
  await userRepo.create({
    id: 'EMP-DEMO',
    name: 'Arun Varma (Demo Employee)',
    email: 'demo@trs-work-updates.local',
    passwordHash: passDemo,
    role: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    organization: org1.name,
    organizationId: org1.id,
    teamLead: 'Kavitha Nair',
    adminId: 'ADM-001',
    status: 'Active',
    phone: '+91 98450 99999'
  });

  // 3. On-Duty Requests
  await odRepo.create({
    id: 'OD-2026-001',
    userId: 'EMP-102',
    userName: 'Pooja Hegde',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    adminId: 'ADM-001',
    adminName: 'Kavitha Nair',
    date: today,
    purpose: 'Client Meeting',
    clientName: 'L&T Infotech HQ',
    location: 'Electronic City Phase 1, Bengaluru',
    duration: 'Half Day (Morning)',
    hours: 4.5,
    notes: 'Quarterly review with facilities director and infrastructure inspection.',
    status: 'Pending',
    requestedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString()
  });

  await odRepo.create({
    id: 'OD-2026-002',
    userId: 'EMP-103',
    userName: 'Vikas Gowda',
    userRole: 'EMPLOYEE',
    department: 'Client Services & Audits',
    adminId: 'ADM-002',
    adminName: 'Suresh Kumar',
    date: today,
    purpose: 'Site Visiting',
    clientName: 'Metro Phase 3 South Station',
    location: 'Kengeri Terminal, Bengaluru',
    duration: 'Full Day',
    hours: 8,
    notes: 'Safety audit and site commissioning inspection with chief engineer.',
    status: 'Approved',
    requestedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString()
  });

  // 4. Attendance Records
  await attRepo.create({
    id: 'att-today-adm-001',
    userId: 'ADM-001',
    userName: 'Kavitha Nair',
    userRole: 'ADMIN',
    department: 'Field Engineering & Operations',
    date: today,
    checkInTime: new Date(Date.now() - 7.5 * 3600 * 1000).toISOString(),
    workingHours: 7.5,
    status: 'Checked In',
    verificationMethod: 'GPS (Head Office)',
    isOnDuty: false
  });

  await attRepo.create({
    id: 'att-today-emp-101',
    userId: 'EMP-101',
    userName: 'Arun Varma',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    date: today,
    checkInTime: new Date(Date.now() - 6.5 * 3600 * 1000).toISOString(),
    workingHours: 6.5,
    status: 'Checked In',
    verificationMethod: 'GPS',
    isOnDuty: false
  });

  await attRepo.create({
    id: 'att-today-emp-102',
    userId: 'EMP-102',
    userName: 'Pooja Hegde',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    date: today,
    workingHours: 4.5,
    status: 'On-Duty',
    verificationMethod: 'Client Site',
    isOnDuty: true,
    onDutyId: 'OD-2026-001',
    onDutyPurpose: 'Client Meeting',
    clientName: 'L&T Infotech HQ',
    location: 'Electronic City Phase 1, Bengaluru',
    onDutyStatus: 'Pending'
  });

  await attRepo.create({
    id: 'att-today-emp-103',
    userId: 'EMP-103',
    userName: 'Vikas Gowda',
    userRole: 'EMPLOYEE',
    department: 'Client Services & Audits',
    date: today,
    checkInTime: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    workingHours: 8.0,
    status: 'On-Duty',
    verificationMethod: 'Client Site',
    isOnDuty: true,
    onDutyId: 'OD-2026-002',
    onDutyPurpose: 'Site Visiting',
    clientName: 'Metro Phase 3 South Station',
    location: 'Kengeri Terminal, Bengaluru',
    onDutyStatus: 'Approved'
  });

  await attRepo.create({
    id: 'att-today-emp-104',
    userId: 'EMP-104',
    userName: 'Deepa Patil',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    date: today,
    checkInTime: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
    checkOutTime: new Date(Date.now() - 0.5 * 3600 * 1000).toISOString(),
    workingHours: 7.5,
    status: 'Checked Out',
    verificationMethod: 'Office QR',
    isOnDuty: false
  });

  // Past Attendance Records
  await attRepo.create({
    id: 'att-hist-1',
    userId: 'EMP-101',
    userName: 'Arun Varma',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    date: '2026-10-22',
    checkInTime: '2026-10-22T09:05:00.000Z',
    checkOutTime: '2026-10-22T17:45:00.000Z',
    workingHours: 8.6,
    status: 'Checked Out',
    verificationMethod: 'GPS',
    isOnDuty: false
  });

  await attRepo.create({
    id: 'att-hist-2',
    userId: 'EMP-101',
    userName: 'Arun Varma',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    date: '2026-10-21',
    checkInTime: '2026-10-21T09:30:00.000Z',
    checkOutTime: '2026-10-21T18:00:00.000Z',
    workingHours: 8.5,
    status: 'On-Duty',
    verificationMethod: 'Client Site',
    isOnDuty: true,
    onDutyPurpose: 'Site Visiting',
    clientName: 'Bosch Solar Facility',
    location: 'Bidadi Industrial Area',
    onDutyStatus: 'Approved'
  });

  await attRepo.create({
    id: 'att-hist-3',
    userId: 'ADM-001',
    userName: 'Kavitha Nair',
    userRole: 'ADMIN',
    department: 'Field Engineering & Operations',
    date: '2026-10-22',
    checkInTime: '2026-10-22T08:50:00.000Z',
    checkOutTime: '2026-10-22T18:10:00.000Z',
    workingHours: 9.3,
    status: 'Checked Out',
    verificationMethod: 'GPS',
    isOnDuty: false
  });

  // 5. Work Reports
  await repRepo.create({
    id: 'rep-001',
    employeeId: 'EMP-101',
    employeeName: 'Arun Varma',
    department: 'Field Engineering & Operations',
    date: today,
    project: 'Metro Line HVAC Maintenance',
    completed: 'Completed preventative maintenance checklist on Chiller Units #3 and #4. Verified coolant pressure and electrical draw.',
    hours: 7.5,
    blockers: 'None',
    nextPlan: 'Coordinate sensor calibration with site safety coordinator tomorrow.',
    status: 'Pending'
  });

  await repRepo.create({
    id: 'rep-002',
    employeeId: 'EMP-102',
    employeeName: 'Pooja Hegde',
    department: 'Field Engineering & Operations',
    date: today,
    project: 'L&T Campus Facility Infrastructure',
    completed: 'Conducted client meeting with L&T facilities head. Surveyed building B power distribution boards and backup generator health.',
    hours: 6.0,
    blockers: 'Awaiting client sign-off on the electrical upgrade proposal.',
    nextPlan: 'Submit final inspection report to Admin for client review.',
    status: 'Pending'
  });

  await repRepo.create({
    id: 'rep-003',
    employeeId: 'EMP-103',
    employeeName: 'Vikas Gowda',
    department: 'Client Services & Audits',
    date: today,
    project: 'Metro Phase 3 Safety Audit',
    completed: 'Completed full safety compliance walk-through of Kengeri terminal. Logged 14 compliance checkpoints and emergency exit checks.',
    hours: 8.0,
    blockers: 'None',
    nextPlan: 'Draft compliance certificate for transport authority review.',
    status: 'Approved',
    feedback: 'Excellent detailed audit summary and photos submitted.',
    reviewedBy: 'Suresh Kumar',
    reviewedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
  });

  await repRepo.create({
    id: 'rep-004',
    employeeId: 'EMP-104',
    employeeName: 'Deepa Patil',
    department: 'Field Engineering & Operations',
    date: '2026-10-22',
    project: 'TRS Work Updates System Automation',
    completed: 'Assisted in testing the mobile QR attendance module and field verification workflows.',
    hours: 8.0,
    blockers: 'Network latency issues at remote sub-station.',
    nextPlan: 'Test offline sync capability.',
    status: 'Approved',
    feedback: 'Good work on bug isolation.',
    reviewedBy: 'Kavitha Nair',
    reviewedAt: '2026-10-22T18:30:00.000Z'
  });

  // 6. Tasks
  await taskRepo.create({
    id: 'tsk-001',
    title: 'Inspect sub-station electrical panels',
    employeeId: 'EMP-101',
    employeeName: 'Arun Varma',
    project: 'Metro Line HVAC Maintenance',
    dueDate: '2026-10-25',
    priority: 'High',
    status: 'In progress',
    progress: 65,
    description: 'Perform thermographic scan on main breaker panels.'
  });

  await taskRepo.create({
    id: 'tsk-002',
    title: 'Prepare L&T power audit documentation',
    employeeId: 'EMP-102',
    employeeName: 'Pooja Hegde',
    project: 'L&T Campus Facility Infrastructure',
    dueDate: '2026-10-26',
    priority: 'Medium',
    status: 'In progress',
    progress: 40,
    description: 'Consolidate single-line diagrams and maintenance records.'
  });

  await taskRepo.create({
    id: 'tsk-003',
    title: 'Submit safety audit sign-off sheet',
    employeeId: 'EMP-103',
    employeeName: 'Vikas Gowda',
    project: 'Metro Phase 3 Safety Audit',
    dueDate: '2026-10-24',
    priority: 'High',
    status: 'Completed',
    progress: 100,
    description: 'Obtain station engineer signature on safety sign-off.'
  });

  // 7. Leave Requests
  await leaveRepo.create({
    id: 'LV-2026-001',
    userId: 'EMP-101',
    userName: 'Arun Varma',
    userRole: 'EMPLOYEE',
    department: 'Field Engineering & Operations',
    adminId: 'ADM-001',
    adminName: 'Kavitha Nair',
    leaveType: 'Casual Leave',
    startDate: '2026-11-20',
    endDate: '2026-11-21',
    days: 2,
    reason: 'Attending family wedding ceremony out of station.',
    status: 'Pending',
    appliedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString()
  });

  await leaveRepo.create({
    id: 'LV-2026-002',
    userId: 'ADM-001',
    userName: 'Kavitha Nair',
    userRole: 'ADMIN',
    department: 'Field Engineering & Operations',
    adminId: 'SUPER_ADMIN',
    adminName: 'Super Administrator',
    leaveType: 'Sick Leave',
    startDate: '2026-11-24',
    endDate: '2026-11-24',
    days: 1,
    reason: 'Hospital appointment and scheduled health checkup.',
    status: 'Pending',
    appliedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
  });

  // 8. Audit Logs
  await auditRepo.log(
    'Rajesh Sharma (Super Admin)',
    'ORGANIZATION_STATUS_UPDATE',
    'TRS Facility & Infrastructure Solutions',
    'Active'
  );
  await auditRepo.log(
    'Rajesh Sharma (Super Admin)',
    'ADMIN_PROVISIONED',
    'kavitha.admin@trs-work-updates.local',
    'Success'
  );
  await auditRepo.log(
    'Kavitha Nair (Admin)',
    'WORK_REPORT_APPROVED',
    'Deepa Patil - TRS Work Updates',
    'Approved'
  );
  await auditRepo.log(
    'Suresh Kumar (Admin)',
    'ON_DUTY_APPROVED',
    'Vikas Gowda - Site Visiting',
    'Approved'
  );

  console.log('[Seed] Database initialization and seeding completed successfully!');
}
