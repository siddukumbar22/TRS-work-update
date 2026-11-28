export interface User {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';
  department: string;
  organization: string;
  organizationId: string;
  teamLead?: string;
  adminId?: string;
  status: 'Active' | 'Inactive' | 'Suspended';
  phone?: string;
  temporaryPassword?: boolean;
}

export interface OnDutyRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: 'EMPLOYEE' | 'ADMIN';
  department: string;
  adminId?: string;
  adminName?: string;
  date: string;
  purpose: 'Client Meeting' | 'Site Visiting' | 'Field Work' | 'Customer Demo' | 'Other';
  clientName: string;
  location: string;
  duration: string; // 'Full Day' | 'Half Day (Morning)' | 'Half Day (Afternoon)' | 'Specific Hours'
  hours: number;
  notes: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  feedback?: string;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: 'EMPLOYEE' | 'ADMIN';
  department: string;
  adminId?: string;
  adminName?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  appliedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  feedback?: string;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: 'EMPLOYEE' | 'ADMIN';
  department: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  workingHours: number;
  status: 'Present' | 'Checked In' | 'Checked Out' | 'On-Duty' | 'Absent';
  verificationMethod?: string;
  isOnDuty?: boolean;
  onDutyId?: string;
  onDutyPurpose?: string;
  clientName?: string;
  location?: string;
  onDutyStatus?: 'Pending' | 'Approved' | 'Rejected';
}

export interface WorkReport {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  project: string;
  completed: string;
  hours: number;
  blockers: string;
  nextPlan: string;
  status: 'Draft' | 'Pending' | 'Approved' | 'Changes requested';
  feedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  employeeId: string;
  employeeName: string;
  project: string;
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'To do' | 'In progress' | 'Completed' | 'Blocked';
  progress: number;
  description?: string;
}

export interface Organization {
  id: string;
  name: string;
  code: string;
  employees: number;
  admins: number;
  status: 'Active' | 'Inactive';
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  result: string;
  createdAt: string;
}

const today = new Date().toISOString().slice(0, 10);
const nowIso = new Date().toISOString();

// In-Memory Database store
class DatabaseStore {
  organizations: Organization[] = [
    {
      id: 'org-01',
      name: 'Taaynadu Raghavendra Servicess Private Limited',
      code: 'TRS-MAIN',
      employees: 48,
      admins: 6,
      status: 'Active'
    },
    {
      id: 'org-02',
      name: 'TRS Facility & Infrastructure Solutions',
      code: 'TRS-FAC',
      employees: 32,
      admins: 3,
      status: 'Active'
    }
  ];

  users: User[] = [
    {
      id: 'SA-001',
      name: 'Rajesh Sharma',
      email: 'rajesh.superadmin@trs-work-updates.local',
      role: 'SUPER_ADMIN',
      department: 'Executive Management',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      status: 'Active',
      phone: '+91 98450 11223'
    },
    {
      id: 'ADM-001',
      name: 'Kavitha Nair',
      email: 'kavitha.admin@trs-work-updates.local',
      role: 'ADMIN',
      department: 'Field Engineering & Operations',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      status: 'Active',
      phone: '+91 98450 22334'
    },
    {
      id: 'ADM-002',
      name: 'Suresh Kumar',
      email: 'suresh.admin@trs-work-updates.local',
      role: 'ADMIN',
      department: 'Client Services & Audits',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      status: 'Active',
      phone: '+91 98450 33445'
    },
    {
      id: 'EMP-101',
      name: 'Arun Varma',
      email: 'arun.employee@trs-work-updates.local',
      role: 'EMPLOYEE',
      department: 'Field Engineering & Operations',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      teamLead: 'Kavitha Nair',
      adminId: 'ADM-001',
      status: 'Active',
      phone: '+91 98450 44556'
    },
    {
      id: 'EMP-102',
      name: 'Pooja Hegde',
      email: 'pooja.hegde@trs-work-updates.local',
      role: 'EMPLOYEE',
      department: 'Field Engineering & Operations',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      teamLead: 'Kavitha Nair',
      adminId: 'ADM-001',
      status: 'Active',
      phone: '+91 98450 55667'
    },
    {
      id: 'EMP-103',
      name: 'Vikas Gowda',
      email: 'vikas.gowda@trs-work-updates.local',
      role: 'EMPLOYEE',
      department: 'Client Services & Audits',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      teamLead: 'Suresh Kumar',
      adminId: 'ADM-002',
      status: 'Active',
      phone: '+91 98450 66778'
    },
    {
      id: 'EMP-104',
      name: 'Deepa Patil',
      email: 'deepa.patil@trs-work-updates.local',
      role: 'EMPLOYEE',
      department: 'Field Engineering & Operations',
      organization: 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: 'org-01',
      teamLead: 'Kavitha Nair',
      adminId: 'ADM-001',
      status: 'Active',
      phone: '+91 98450 77889'
    }
  ];

  onDutyRequests: OnDutyRequest[] = [
    {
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
    },
    {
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
      requestedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
      reviewedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      reviewedBy: 'Suresh Kumar',
      feedback: 'Approved for full-day site audit. Wear standard safety equipment.'
    }
  ];

  leaveRequests: LeaveRequest[] = [
    {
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
    },
    {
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
    }
  ];

  attendanceRecords: AttendanceRecord[] = [
    // Today records
    {
      id: 'att-today-adm-001',
      userId: 'ADM-001',
      userName: 'Kavitha Nair (Admin)',
      userRole: 'ADMIN',
      department: 'Field Engineering & Operations',
      date: today,
      checkInTime: new Date(Date.now() - 7.5 * 3600 * 1000).toISOString(),
      workingHours: 7.5,
      status: 'Checked In',
      verificationMethod: 'GPS (Head Office)',
      isOnDuty: false
    },
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    },
    // Historical sample attendance for past days
    {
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
    },
    {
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
    },
    {
      id: 'att-hist-3',
      userId: 'ADM-001',
      userName: 'Kavitha Nair (Admin)',
      userRole: 'ADMIN',
      department: 'Field Engineering & Operations',
      date: '2026-10-22',
      checkInTime: '2026-10-22T08:50:00.000Z',
      checkOutTime: '2026-10-22T18:10:00.000Z',
      workingHours: 9.3,
      status: 'Checked Out',
      verificationMethod: 'GPS',
      isOnDuty: false
    }
  ];

  workReports: WorkReport[] = [
    {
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
    },
    {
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
    },
    {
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
    },
    {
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
    }
  ];

  tasks: Task[] = [
    {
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
    },
    {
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
    },
    {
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
    }
  ];

  auditLogs: AuditLog[] = [
    {
      id: 'aud-001',
      actor: 'Rajesh Sharma (Super Admin)',
      action: 'ORGANIZATION_STATUS_UPDATE',
      target: 'TRS Facility & Infrastructure Solutions',
      result: 'Active',
      createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString()
    },
    {
      id: 'aud-002',
      actor: 'Rajesh Sharma (Super Admin)',
      action: 'ADMIN_PROVISIONED',
      target: 'kavitha.admin@trs-work-updates.local',
      result: 'Success',
      createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    },
    {
      id: 'aud-003',
      actor: 'Kavitha Nair (Admin)',
      action: 'WORK_REPORT_APPROVED',
      target: 'Deepa Patil - TRS Work Updates',
      result: 'Approved',
      createdAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString()
    },
    {
      id: 'aud-004',
      actor: 'Suresh Kumar (Admin)',
      action: 'ON_DUTY_APPROVED',
      target: 'Vikas Gowda - Site Visiting',
      result: 'Approved',
      createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString()
    }
  ];

  // Resolve user by session string
  resolveUser(session: string | undefined): User {
    if (!session) {
      return this.users.find(u => u.role === 'EMPLOYEE')!;
    }
    const clean = session.toLowerCase();
    if (clean.includes('super_admin') || clean.includes('superadmin')) {
      return this.users.find(u => u.role === 'SUPER_ADMIN')!;
    }
    if (clean.includes('admin')) {
      return this.users.find(u => u.role === 'ADMIN')!;
    }
    // Default to Employee
    return this.users.find(u => u.role === 'EMPLOYEE')!;
  }

  // EMPLOYEE METHODS
  getEmployeeDashboard(user: User) {
    const todayAtt = this.attendanceRecords.find(a => a.userId === user.id && a.date === today);
    let attState: 'not-checked-in' | 'checked-in' | 'checked-out' | 'on-duty' = 'not-checked-in';
    if (todayAtt) {
      if (todayAtt.isOnDuty) {
        attState = 'on-duty';
      } else if (todayAtt.checkOutTime) {
        attState = 'checked-out';
      } else if (todayAtt.checkInTime) {
        attState = 'checked-in';
      }
    }

    const attendanceInfo = {
      state: attState,
      checkInTime: todayAtt?.checkInTime,
      checkOutTime: todayAtt?.checkOutTime,
      workingHours: todayAtt?.workingHours || 0,
      isOnDuty: todayAtt?.isOnDuty || false,
      onDutyStatus: todayAtt?.onDutyStatus,
      onDutyPurpose: todayAtt?.onDutyPurpose,
      clientName: todayAtt?.clientName,
      location: todayAtt?.location,
      verificationMethod: todayAtt?.verificationMethod || 'GPS'
    };

    const attendanceHistory = this.attendanceRecords
      .filter(a => a.userId === user.id)
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    const reports = this.workReports
      .filter(r => r.employeeId === user.id)
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    const tasks = this.tasks.filter(t => t.employeeId === user.id);

    const onDuty = this.onDutyRequests
      .filter(o => o.userId === user.id)
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    const leaves = this.leaveRequests
      .filter(l => l.userId === user.id)
      .sort((a, b) => (b.startDate > a.startDate ? 1 : -1));

    return {
      employee: user,
      attendance: attendanceInfo,
      attendanceHistory,
      reports,
      tasks,
      onDutyRequests: onDuty,
      leaveRequests: leaves
    };
  }

  employeeCheckIn(user: User, details: { method?: string; latitude?: number; longitude?: number; accuracyMeters?: number; code?: string }) {
    let rec = this.attendanceRecords.find(a => a.userId === user.id && a.date === today);
    const now = new Date().toISOString();
    const method = details.method === 'qr' ? 'Office QR Code' : 'GPS Verified';

    if (rec) {
      rec.checkInTime = now;
      rec.status = 'Checked In';
      rec.isOnDuty = false;
      rec.verificationMethod = method;
    } else {
      rec = {
        id: `att-${Date.now()}`,
        userId: user.id,
        userName: user.name,
        userRole: user.role as any,
        department: user.department,
        date: today,
        checkInTime: now,
        workingHours: 0,
        status: 'Checked In',
        verificationMethod: method,
        isOnDuty: false
      };
      this.attendanceRecords.push(rec);
    }
    return { message: `Check-in recorded at ${new Date(now).toLocaleTimeString('en-IN')}`, record: rec };
  }

  employeeCheckOut(user: User) {
    const rec = this.attendanceRecords.find(a => a.userId === user.id && a.date === today);
    if (!rec || !rec.checkInTime) {
      throw new Error('You must check in before checking out.');
    }
    const now = new Date().toISOString();
    rec.checkOutTime = now;
    const diffHours = (new Date(now).getTime() - new Date(rec.checkInTime).getTime()) / (1000 * 3600);
    rec.workingHours = Math.max(0.1, Number(diffHours.toFixed(2)));
    rec.status = 'Checked Out';
    return { message: `Check-out recorded at ${new Date(now).toLocaleTimeString('en-IN')}. Logged ${rec.workingHours} hours.`, record: rec };
  }

  applyOnDuty(user: User, data: { purpose: OnDutyRequest['purpose']; clientName: string; location: string; date?: string; duration?: string; hours?: number; notes?: string }) {
    const targetDate = data.date || today;
    const odId = `OD-${new Date().getFullYear()}-${String(this.onDutyRequests.length + 1).padStart(3, '0')}`;
    const hours = data.hours || (data.duration === 'Full Day' ? 8 : 4);

    const odRequest: OnDutyRequest = {
      id: odId,
      userId: user.id,
      userName: user.name,
      userRole: user.role as any,
      department: user.department,
      adminId: user.adminId || 'ADM-001',
      adminName: user.teamLead || 'Team Lead',
      date: targetDate,
      purpose: data.purpose || 'Client Meeting',
      clientName: data.clientName.trim(),
      location: data.location.trim(),
      duration: data.duration || 'Full Day',
      hours,
      notes: data.notes?.trim() || '',
      status: 'Pending',
      requestedAt: new Date().toISOString()
    };

    this.onDutyRequests.unshift(odRequest);

    // If applied for today, create or update today's attendance record with On-Duty state
    if (targetDate === today) {
      let rec = this.attendanceRecords.find(a => a.userId === user.id && a.date === today);
      if (rec) {
        rec.isOnDuty = true;
        rec.onDutyId = odId;
        rec.status = 'On-Duty';
        rec.onDutyPurpose = odRequest.purpose;
        rec.clientName = odRequest.clientName;
        rec.location = odRequest.location;
        rec.onDutyStatus = 'Pending';
        rec.workingHours = hours;
        rec.verificationMethod = 'Client Site';
      } else {
        rec = {
          id: `att-od-${Date.now()}`,
          userId: user.id,
          userName: user.name,
          userRole: user.role as any,
          department: user.department,
          date: today,
          workingHours: hours,
          status: 'On-Duty',
          verificationMethod: 'Client Site',
          isOnDuty: true,
          onDutyId: odId,
          onDutyPurpose: odRequest.purpose,
          clientName: odRequest.clientName,
          location: odRequest.location,
          onDutyStatus: 'Pending'
        };
        this.attendanceRecords.unshift(rec);
      }
    }

    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: `${user.name} (${user.role})`,
      action: 'ON_DUTY_REQUESTED',
      target: `${odRequest.purpose} - ${odRequest.clientName}`,
      result: 'Pending Approval',
      createdAt: new Date().toISOString()
    });

    return { message: 'On-Duty request submitted for Admin approval.', onDutyRequest: odRequest };
  }

  applyEmployeeLeave(user: User, data: { leaveType?: string; startDate?: string; endDate?: string; days?: number; reason?: string }) {
    if (!data.leaveType?.trim()) throw new Error('Leave type is required.');
    if (!data.startDate?.trim()) throw new Error('Start date is required.');
    const startDate = data.startDate.trim();
    const endDate = data.endDate?.trim() || startDate;
    if (!data.reason?.trim() || data.reason.trim().length < 3) throw new Error('Please provide a reason for the leave (at least 3 characters).');

    let days = Number(data.days);
    if (!days || isNaN(days) || days <= 0) {
      const startMs = new Date(startDate).getTime();
      const endMs = new Date(endDate).getTime();
      if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
        days = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
      } else {
        days = 1;
      }
    }

    const leaveId = `LV-${new Date().getFullYear()}-${String(this.leaveRequests.length + 1).padStart(3, '0')}`;

    const leaveRequest: LeaveRequest = {
      id: leaveId,
      userId: user.id,
      userName: user.name,
      userRole: 'EMPLOYEE',
      department: user.department,
      adminId: user.adminId || 'ADM-001',
      adminName: user.teamLead || 'Team Lead',
      leaveType: data.leaveType.trim(),
      startDate,
      endDate,
      days,
      reason: data.reason.trim(),
      status: 'Pending',
      appliedAt: new Date().toISOString()
    };

    this.leaveRequests.unshift(leaveRequest);

    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: `${user.name} (${user.role})`,
      action: 'LEAVE_REQUESTED',
      target: `${leaveRequest.leaveType} (${leaveRequest.days} day(s): ${leaveRequest.startDate} to ${leaveRequest.endDate})`,
      result: 'Pending Approval',
      createdAt: new Date().toISOString()
    });

    return {
      message: 'Leave request submitted for Admin approval.',
      leaveRequest
    };
  }

  applyAdminLeave(user: User, data: { leaveType?: string; startDate?: string; endDate?: string; days?: number; reason?: string }) {
    if (!data.leaveType?.trim()) throw new Error('Leave type is required.');
    if (!data.startDate?.trim()) throw new Error('Start date is required.');
    const startDate = data.startDate.trim();
    const endDate = data.endDate?.trim() || startDate;
    if (!data.reason?.trim() || data.reason.trim().length < 3) throw new Error('Please provide a reason for the leave (at least 3 characters).');

    let days = Number(data.days);
    if (!days || isNaN(days) || days <= 0) {
      const startMs = new Date(startDate).getTime();
      const endMs = new Date(endDate).getTime();
      if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
        days = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
      } else {
        days = 1;
      }
    }

    const leaveId = `LV-${new Date().getFullYear()}-${String(this.leaveRequests.length + 1).padStart(3, '0')}`;

    const leaveRequest: LeaveRequest = {
      id: leaveId,
      userId: user.id,
      userName: user.name,
      userRole: 'ADMIN',
      department: user.department,
      adminId: 'SUPER_ADMIN',
      adminName: 'Super Administrator',
      leaveType: data.leaveType.trim(),
      startDate,
      endDate,
      days,
      reason: data.reason.trim(),
      status: 'Pending',
      appliedAt: new Date().toISOString()
    };

    this.leaveRequests.unshift(leaveRequest);

    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: `${user.name} (Admin)`,
      action: 'ADMIN_LEAVE_REQUESTED',
      target: `${leaveRequest.leaveType} (${leaveRequest.days} day(s): ${leaveRequest.startDate} to ${leaveRequest.endDate}) - Sent to Super Admin`,
      result: 'Pending Approval',
      createdAt: new Date().toISOString()
    });

    return {
      message: 'Leave request submitted for Super Admin approval.',
      leaveRequest
    };
  }

  saveEmployeeReport(user: User, data: any, submit = true) {
    if (data.id) {
      const existing = this.workReports.find(r => r.id === data.id);
      if (existing) {
        existing.project = data.project;
        existing.completed = data.completed;
        existing.hours = Number(data.hours) || 8;
        existing.blockers = data.blockers || '';
        existing.nextPlan = data.nextPlan || '';
        existing.status = submit ? 'Pending' : 'Draft';
        return { message: submit ? 'Work update revised and submitted for approval.' : 'Draft saved.', report: existing };
      }
    }

    const newReport: WorkReport = {
      id: `rep-${Date.now()}`,
      employeeId: user.id,
      employeeName: user.name,
      department: user.department,
      date: data.date || today,
      project: data.project,
      completed: data.completed,
      hours: Number(data.hours) || 8,
      blockers: data.blockers || '',
      nextPlan: data.nextPlan || '',
      status: submit ? 'Pending' : 'Draft'
    };
    this.workReports.unshift(newReport);
    return { message: submit ? 'Work report submitted for Team Lead approval.' : 'Draft saved.', report: newReport };
  }

  // ADMIN METHODS
  getAdminDashboard(adminUser: User) {
    // Admin's own attendance today
    const adminTodayAtt = this.attendanceRecords.find(a => a.userId === adminUser.id && a.date === today);
    let adminAttState: 'not-checked-in' | 'checked-in' | 'checked-out' | 'on-duty' = 'not-checked-in';
    if (adminTodayAtt) {
      if (adminTodayAtt.isOnDuty) adminAttState = 'on-duty';
      else if (adminTodayAtt.checkOutTime) adminAttState = 'checked-out';
      else if (adminTodayAtt.checkInTime) adminAttState = 'checked-in';
    }

    const adminAttendanceInfo = {
      state: adminAttState,
      checkInTime: adminTodayAtt?.checkInTime,
      checkOutTime: adminTodayAtt?.checkOutTime,
      workingHours: adminTodayAtt?.workingHours || 0,
      isOnDuty: adminTodayAtt?.isOnDuty || false,
      onDutyStatus: adminTodayAtt?.onDutyStatus,
      onDutyPurpose: adminTodayAtt?.onDutyPurpose,
      clientName: adminTodayAtt?.clientName,
      location: adminTodayAtt?.location,
      verificationMethod: adminTodayAtt?.verificationMethod || 'GPS'
    };

    const adminAttendanceHistory = this.attendanceRecords
      .filter(a => a.userId === adminUser.id)
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    // Team members assigned to this admin (or department)
    const members = this.users
      .filter(u => u.role === 'EMPLOYEE' && (u.adminId === adminUser.id || u.department === adminUser.department))
      .map(m => {
        const att = this.attendanceRecords.find(a => a.userId === m.id && a.date === today);
        return {
          id: m.id,
          name: m.name,
          email: m.email,
          department: m.department,
          status: m.status,
          checkIn: att?.checkInTime,
          checkOut: att?.checkOutTime,
          hours: att?.workingHours || 0,
          attendanceStatus: att?.status || 'Not Checked In',
          isOnDuty: att?.isOnDuty || false,
          onDutyPurpose: att?.onDutyPurpose
        };
      });

    const memberIds = new Set(members.map(m => m.id));

    // Team Attendance
    const teamAttendance = this.attendanceRecords
      .filter(a => memberIds.has(a.userId))
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    // Team Work Reports
    const teamReports = this.workReports
      .filter(r => memberIds.has(r.employeeId))
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    // Team Tasks
    const teamTasks = this.tasks
      .filter(t => memberIds.has(t.employeeId))
      .sort((a, b) => (b.dueDate > a.dueDate ? 1 : -1));

    // On-Duty Requests for this admin
    const onDutyRequests = this.onDutyRequests
      .filter(o => memberIds.has(o.userId) || o.adminId === adminUser.id)
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    // Leave Requests
    const teamLeaves = this.leaveRequests
      .filter(l => l.userRole === 'EMPLOYEE' && (memberIds.has(l.userId) || l.adminId === adminUser.id))
      .sort((a, b) => (b.startDate > a.startDate ? 1 : -1));

    const adminLeaveRequests = this.leaveRequests
      .filter(l => l.userId === adminUser.id)
      .sort((a, b) => (b.startDate > a.startDate ? 1 : -1));

    const pendingReports = teamReports.filter(r => r.status === 'Pending').length;
    const pendingOnDuty = onDutyRequests.filter(o => o.status === 'Pending').length;
    const pendingLeaves = teamLeaves.filter(l => l.status === 'Pending').length;
    const presentToday = teamAttendance.filter(a => a.date === today && (a.status === 'Present' || a.checkInTime || a.isOnDuty)).length;

    return {
      adminUser,
      adminAttendance: adminAttendanceInfo,
      adminAttendanceHistory,
      stats: {
        totalMembers: members.length,
        activeMembers: members.filter(m => m.status === 'Active').length,
        presentToday,
        pendingReports,
        pendingOnDuty,
        pendingLeaves,
        pendingReviews: pendingReports + pendingOnDuty + pendingLeaves,
        tasksInProgress: teamTasks.filter(t => t.status === 'In progress').length
      },
      members,
      attendance: teamAttendance,
      reports: teamReports,
      tasks: teamTasks,
      onDutyRequests,
      leaveRequests: teamLeaves,
      adminLeaveRequests
    };
  }

  adminCheckIn(adminUser: User, details: { method?: string }) {
    return this.employeeCheckIn(adminUser, details);
  }

  adminCheckOut(adminUser: User) {
    return this.employeeCheckOut(adminUser);
  }

  reviewReport(adminUser: User, reportId: string, action: 'approve' | 'changes', feedback: string) {
    const rep = this.workReports.find(r => r.id === reportId);
    if (!rep) throw new Error('Work report not found.');
    rep.status = action === 'approve' ? 'Approved' : 'Changes requested';
    rep.feedback = feedback;
    rep.reviewedBy = adminUser.name;
    rep.reviewedAt = new Date().toISOString();

    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: `${adminUser.name} (Admin)`,
      action: action === 'approve' ? 'REPORT_APPROVED' : 'REPORT_CHANGES_REQUESTED',
      target: `${rep.employeeName} - ${rep.project}`,
      result: rep.status,
      createdAt: new Date().toISOString()
    });

    return { message: action === 'approve' ? 'Work report approved.' : 'Changes requested with feedback.', report: rep };
  }

  reviewOnDuty(adminUser: User, onDutyId: string, action: 'approve' | 'reject', feedback: string) {
    const od = this.onDutyRequests.find(o => o.id === onDutyId);
    if (!od) throw new Error('On-Duty request not found.');

    od.status = action === 'approve' ? 'Approved' : 'Rejected';
    od.feedback = feedback;
    od.reviewedBy = adminUser.name;
    od.reviewedAt = new Date().toISOString();

    // Update corresponding attendance record
    const att = this.attendanceRecords.find(a => (a.onDutyId === onDutyId || (a.userId === od.userId && a.date === od.date)));
    if (att) {
      att.onDutyStatus = od.status;
      if (action === 'approve') {
        att.status = 'On-Duty';
        att.isOnDuty = true;
      } else {
        att.status = att.checkInTime ? 'Present' : 'Absent';
        att.isOnDuty = false;
      }
    }

    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: `${adminUser.name} (Admin)`,
      action: action === 'approve' ? 'ON_DUTY_APPROVED' : 'ON_DUTY_REJECTED',
      target: `${od.userName} - ${od.purpose} at ${od.clientName}`,
      result: od.status,
      createdAt: new Date().toISOString()
    });

    return { message: action === 'approve' ? 'On-Duty approved successfully.' : 'On-Duty request rejected.', onDuty: od };
  }

  reviewLeave(reviewer: User, leaveId: string, action: 'approve' | 'reject', feedback: string) {
    const leave = this.leaveRequests.find(l => l.id === leaveId);
    if (!leave) throw new Error('Leave request not found.');

    leave.status = action === 'approve' ? 'Approved' : 'Rejected';
    leave.feedback = feedback?.trim() || '';
    leave.reviewedBy = reviewer.name;
    leave.reviewedAt = new Date().toISOString();

    const isSuperAdmin = reviewer.role === 'SUPER_ADMIN';
    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: `${reviewer.name} (${isSuperAdmin ? 'Super Admin' : 'Admin'})`,
      action: isSuperAdmin
        ? (action === 'approve' ? 'ADMIN_LEAVE_APPROVED' : 'ADMIN_LEAVE_REJECTED')
        : (action === 'approve' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED'),
      target: `${leave.userName} - ${leave.leaveType} (${leave.startDate} to ${leave.endDate})`,
      result: leave.status,
      createdAt: new Date().toISOString()
    });

    return { message: action === 'approve' ? 'Leave approved successfully.' : 'Leave request rejected.', leave };
  }

  assignTask(adminUser: User, data: any) {
    const emp = this.users.find(u => u.id === data.employeeId);
    const newTask: Task = {
      id: `tsk-${Date.now()}`,
      title: data.title.trim(),
      employeeId: data.employeeId,
      employeeName: emp?.name || data.employeeId,
      project: data.project.trim(),
      dueDate: data.dueDate,
      priority: data.priority || 'Medium',
      status: 'To do',
      progress: 0,
      description: data.description?.trim() || ''
    };
    this.tasks.unshift(newTask);
    return { message: 'Task assigned successfully.', task: newTask };
  }

  // SUPER ADMIN METHODS
  getSuperAdminDashboard() {
    const totalEmployees = this.users.filter(u => u.role === 'EMPLOYEE').length;
    const totalAdmins = this.users.filter(u => u.role === 'ADMIN').length;
    const activeUsers = this.users.filter(u => u.status === 'Active').length;
    const pendingReports = this.workReports.filter(r => r.status === 'Pending').length;
    const pendingOnDuty = this.onDutyRequests.filter(o => o.status === 'Pending').length;
    const allLeaves = this.leaveRequests.sort((a, b) => (b.startDate > a.startDate ? 1 : -1));
    const adminLeaves = allLeaves.filter(l => l.userRole === 'ADMIN');
    const pendingAdminLeaves = adminLeaves.filter(l => l.status === 'Pending').length;
    const todayPresent = this.attendanceRecords.filter(a => a.date === today && (a.status === 'Present' || a.status === 'Checked In' || a.status === 'Checked Out' || a.status === 'On-Duty')).length;
    const todayOnDuty = this.attendanceRecords.filter(a => a.date === today && a.isOnDuty).length;

    // Admin list with team size
    const admins = this.users
      .filter(u => u.role === 'ADMIN')
      .map(a => ({
        id: a.id,
        name: a.name,
        email: a.email,
        department: a.department,
        status: a.status,
        teamSize: this.users.filter(u => u.adminId === a.id || u.department === a.department).length,
        lastLogin: 'Today, 09:15 AM'
      }));

    return {
      stats: {
        employees: totalEmployees,
        admins: totalAdmins,
        organizations: this.organizations.length,
        pendingApprovals: pendingReports + pendingOnDuty + pendingAdminLeaves,
        pendingAdminLeaves,
        activeUsers,
        todayPresent,
        todayOnDuty
      },
      admins,
      organizations: this.organizations,
      users: this.users.map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
        organization: u.organization,
        status: u.status,
        teamLead: u.teamLead
      })),
      attendance: this.attendanceRecords.sort((a, b) => (b.date > a.date ? 1 : -1)),
      reports: this.workReports.sort((a, b) => (b.date > a.date ? 1 : -1)),
      onDutyRequests: this.onDutyRequests.sort((a, b) => (b.date > a.date ? 1 : -1)),
      leaveRequests: allLeaves,
      adminLeaveRequests: adminLeaves,
      auditLogs: this.auditLogs.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
    };
  }

  createOrganization(data: { name: string; code: string; status?: 'Active' | 'Inactive' }) {
    const newOrg: Organization = {
      id: `org-${Date.now()}`,
      name: data.name.trim(),
      code: data.code.trim().toUpperCase(),
      employees: 0,
      admins: 0,
      status: data.status || 'Active'
    };
    this.organizations.unshift(newOrg);
    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: 'Super Admin',
      action: 'ORGANIZATION_CREATED',
      target: newOrg.name,
      result: 'Success',
      createdAt: new Date().toISOString()
    });
    return { message: 'Organization created successfully.', organization: newOrg };
  }

  createAdminUser(data: { name: string; email: string; organizationId: string; department?: string; temporaryPassword?: string }) {
    const org = this.organizations.find(o => o.id === data.organizationId);
    const newAdmin: User = {
      id: `ADM-${String(this.users.filter(u => u.role === 'ADMIN').length + 1).padStart(3, '0')}`,
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      role: 'ADMIN',
      department: data.department?.trim() || 'General Management',
      organization: org?.name || 'Taaynadu Raghavendra Servicess',
      organizationId: data.organizationId,
      status: 'Active',
      temporaryPassword: true
    };
    this.users.unshift(newAdmin);
    if (org) org.admins = (org.admins || 0) + 1;
    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: 'Super Admin',
      action: 'ADMIN_CREATED',
      target: newAdmin.email,
      result: 'Success',
      createdAt: new Date().toISOString()
    });
    return { message: 'Administrator created with temporary password.', admin: newAdmin };
  }

  setAdminStatus(adminId: string, status: 'Active' | 'Suspended') {
    const admin = this.users.find(u => u.id === adminId && u.role === 'ADMIN');
    if (!admin) throw new Error('Administrator not found.');
    admin.status = status;
    this.auditLogs.unshift({
      id: `aud-${Date.now()}`,
      actor: 'Super Admin',
      action: 'ADMIN_STATUS_CHANGED',
      target: `${admin.name} (${admin.email})`,
      result: status,
      createdAt: new Date().toISOString()
    });
    return { message: `Administrator status changed to ${status}.`, admin };
  }
}

// Global singleton instance
export const db = new DatabaseStore();
