export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';
export type UserStatus = 'Active' | 'Inactive' | 'Suspended';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: UserRole;
  department: string;
  organization: string;
  organizationId?: string;
  teamLead?: string;
  adminId?: string;
  status: UserStatus;
  phone?: string;
  temporaryPassword?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Session {
  token: string;
  userId: string;
  expiresAt: string;
  createdAt?: string;
}

export type OnDutyPurpose = 'Client Meeting' | 'Site Visiting' | 'Field Work' | 'Customer Demo' | 'Other';
export type OnDutyStatus = 'Pending' | 'Approved' | 'Rejected';

export interface OnDutyRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  department: string;
  adminId?: string;
  adminName?: string;
  date: string;
  purpose: OnDutyPurpose;
  clientName: string;
  location: string;
  duration: string;
  hours: number;
  notes: string;
  status: OnDutyStatus;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  feedback?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AttendanceStatus = 'Present' | 'Checked In' | 'Checked Out' | 'On-Duty' | 'Absent';

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  department: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  workingHours: number;
  status: AttendanceStatus;
  verificationMethod?: string;
  isOnDuty?: boolean;
  onDutyId?: string;
  onDutyPurpose?: string;
  clientName?: string;
  location?: string;
  onDutyStatus?: OnDutyStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type ReportStatus = 'Draft' | 'Pending' | 'Approved' | 'Changes requested';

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
  status: ReportStatus;
  feedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'To do' | 'In progress' | 'Completed' | 'Blocked';

export interface Task {
  id: string;
  title: string;
  employeeId: string;
  employeeName: string;
  project: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Organization {
  id: string;
  name: string;
  code: string;
  employees: number;
  admins: number;
  status: 'Active' | 'Inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  result: string;
  createdAt: string;
}

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  department: string;
  adminId?: string;
  adminName?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  appliedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  feedback?: string;
  createdAt?: string;
  updatedAt?: string;
}
