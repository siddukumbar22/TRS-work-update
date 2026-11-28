import { DatabaseClient } from '../config/database.js';
import { UserRepository } from '../repositories/user.repository.js';
import { OrganizationRepository } from '../repositories/organization.repository.js';
import { AttendanceRepository } from '../repositories/attendance.repository.js';
import { OnDutyRepository } from '../repositories/onDuty.repository.js';
import { LeaveRepository } from '../repositories/leave.repository.js';
import { ReportRepository } from '../repositories/report.repository.js';
import { AuditRepository } from '../repositories/audit.repository.js';
import { hashPassword, generateTemporaryPassword } from '../utils/password.js';
import { EmailService } from './email.service.js';
import { ApiError } from '../utils/errors.js';
import { LeaveRequest, Organization, User } from '../types/index.js';

export class SuperAdminService {
  private userRepo: UserRepository;
  private orgRepo: OrganizationRepository;
  private attRepo: AttendanceRepository;
  private odRepo: OnDutyRepository;
  private leaveRepo: LeaveRepository;
  private repRepo: ReportRepository;
  private auditRepo: AuditRepository;
  private emailService: EmailService;

  constructor(db: DatabaseClient) {
    this.userRepo = new UserRepository(db);
    this.orgRepo = new OrganizationRepository(db);
    this.attRepo = new AttendanceRepository(db);
    this.odRepo = new OnDutyRepository(db);
    this.leaveRepo = new LeaveRepository(db);
    this.repRepo = new ReportRepository(db);
    this.auditRepo = new AuditRepository(db);
    this.emailService = new EmailService();
  }

  async getDashboard() {
    const today = new Date().toISOString().slice(0, 10);

    const allUsers = await this.userRepo.findAll();
    const organizations = await this.orgRepo.findAll();
    const attendance = await this.attRepo.findAll();
    const reports = await this.repRepo.findAll();
    const onDutyRequests = await this.odRepo.findAll();
    const leaveRequests = await this.leaveRepo.findAll();
    const adminLeaveRequests = leaveRequests.filter(l => l.userRole === 'ADMIN');
    const auditLogs = await this.auditRepo.findAll();

    const employees = allUsers.filter(u => u.role === 'EMPLOYEE');
    const adminUsers = allUsers.filter(u => u.role === 'ADMIN');
    const activeUsers = allUsers.filter(u => u.status === 'Active').length;

    const pendingReports = reports.filter(r => r.status === 'Pending').length;
    const pendingOnDuty = onDutyRequests.filter(o => o.status === 'Pending').length;
    const pendingAdminLeaves = adminLeaveRequests.filter(l => l.status === 'Pending').length;

    const todayPresent = await this.attRepo.countTodayPresent(today);
    const todayOnDuty = await this.attRepo.countTodayOnDuty(today);

    // Map Admins with dynamic team size
    const admins = adminUsers.map(a => ({
      id: a.id,
      name: a.name,
      email: a.email,
      department: a.department,
      status: a.status,
      teamSize: employees.filter(e => e.adminId === a.id || e.department === a.department).length,
      lastLogin: 'Today, 09:15 AM'
    }));

    return {
      stats: {
        employees: employees.length,
        admins: adminUsers.length,
        organizations: organizations.length,
        pendingApprovals: pendingReports + pendingOnDuty + pendingAdminLeaves,
        pendingAdminLeaves,
        activeUsers,
        todayPresent,
        todayOnDuty
      },
      admins,
      organizations,
      users: allUsers.map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
        organization: u.organization,
        status: u.status,
        teamLead: u.teamLead
      })),
      attendance,
      reports,
      onDutyRequests,
      leaveRequests,
      adminLeaveRequests,
      auditLogs
    };
  }

  async createOrganization(superAdminUser: User, data: { name: string; code: string; status?: 'Active' | 'Inactive' }) {
    if (!data.name?.trim() || !data.code?.trim()) {
      throw ApiError.badRequest('Organization name and code are required.');
    }

    const existing = await this.orgRepo.findByCode(data.code.trim());
    if (existing) {
      throw ApiError.conflict(`An organization with code "${data.code}" already exists.`);
    }

    const newOrg: Organization = {
      id: `org-${Date.now()}`,
      name: data.name.trim(),
      code: data.code.trim().toUpperCase(),
      employees: 0,
      admins: 0,
      status: data.status || 'Active'
    };

    await this.orgRepo.create(newOrg);

    await this.auditRepo.log(
      `${superAdminUser.name} (${superAdminUser.role})`,
      'ORGANIZATION_CREATED',
      newOrg.name,
      'Success'
    );

    return {
      message: 'Organization created successfully.',
      organization: newOrg
    };
  }

  async createAdminUser(
    superAdminUser: User,
    data: { name: string; email: string; organizationId: string; department?: string; employeeId?: string; temporaryPassword?: string }
  ) {
    if (!data.name?.trim() || !data.email?.trim() || !data.organizationId) {
      throw ApiError.badRequest('Name, email, and organization are required.');
    }

    const cleanEmail = data.email.trim().toLowerCase();
    const existingEmail = await this.userRepo.findByEmail(cleanEmail);
    if (existingEmail) {
      throw ApiError.conflict(`A user with email "${cleanEmail}" already exists.`);
    }

    const org = await this.orgRepo.findById(data.organizationId);

    // Determine Admin ID
    let newAdminId = data.employeeId?.trim();
    if (newAdminId) {
      const existingId = await this.userRepo.findById(newAdminId);
      if (existingId) {
        throw ApiError.conflict(`A user with ID "${newAdminId}" already exists.`);
      }
    } else {
      const allAdmins = await this.userRepo.findByRole('ADMIN');
      newAdminId = `ADM-${String(allAdmins.length + 1).padStart(3, '0')}`;
      let counter = allAdmins.length + 1;
      while (await this.userRepo.findById(newAdminId)) {
        counter++;
        newAdminId = `ADM-${String(counter).padStart(3, '0')}`;
      }
    }

    // Auto-generate secure temporary password if not provided
    const tempPassword = data.temporaryPassword?.trim() || generateTemporaryPassword();
    const passHash = await hashPassword(tempPassword);

    const newAdmin: User = {
      id: newAdminId,
      name: data.name.trim(),
      email: cleanEmail,
      role: 'ADMIN',
      department: data.department?.trim() || 'General Management',
      organization: org?.name || 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: data.organizationId,
      status: 'Active',
      temporaryPassword: true
    };

    await this.userRepo.create({ ...newAdmin, passwordHash: passHash });

    if (data.organizationId) {
      await this.orgRepo.incrementAdmins(data.organizationId);
    }

    // Attempt to deliver credentials by email
    const emailResult = await this.emailService.sendCredentialsEmail({
      to: cleanEmail,
      name: newAdmin.name,
      email: cleanEmail,
      employeeId: newAdminId,
      role: 'ADMIN',
      temporaryPassword: tempPassword
    });

    await this.auditRepo.log(
      `${superAdminUser.name} (${superAdminUser.role})`,
      'ADMIN_CREATED',
      `${newAdmin.email} (Email Sent: ${emailResult.success})`,
      'Success'
    );

    const successMessage = emailResult.success
      ? 'Administrator created successfully. Login credentials sent to email.'
      : `Administrator created. Email delivery failed (${emailResult.error || 'SMTP unavailable'}); please share temporary credentials manually.`;

    return {
      message: successMessage,
      admin: newAdmin,
      temporaryPassword: tempPassword,
      emailSent: emailResult.success,
      emailError: emailResult.error
    };
  }

  async resendAdminCredentials(superAdminUser: User, adminId: string) {
    const admin = await this.userRepo.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw ApiError.notFound('Administrator not found.');
    }

    const tempPassword = generateTemporaryPassword();
    const passHash = await hashPassword(tempPassword);

    await this.userRepo.update(adminId, {
      temporaryPassword: true,
      passwordHash: passHash
    });

    const emailResult = await this.emailService.sendCredentialsEmail({
      to: admin.email,
      name: admin.name,
      email: admin.email,
      employeeId: admin.id,
      role: 'ADMIN',
      temporaryPassword: tempPassword
    });

    await this.auditRepo.log(
      `${superAdminUser.name} (${superAdminUser.role})`,
      'ADMIN_CREDENTIALS_RESENT',
      admin.email,
      emailResult.success ? 'Success' : `Failed (${emailResult.error})`
    );

    return {
      message: emailResult.success
        ? `Credentials resent to ${admin.email}.`
        : `Email delivery failed (${emailResult.error || 'SMTP unavailable'}). New temporary password generated.`,
      emailSent: emailResult.success,
      emailError: emailResult.error,
      temporaryPassword: tempPassword
    };
  }

  async setAdminStatus(superAdminUser: User, adminId: string, status: 'Active' | 'Suspended') {
    if (!['Active', 'Suspended'].includes(status)) {
      throw ApiError.badRequest('Status must be Active or Suspended.');
    }

    const admin = await this.userRepo.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw ApiError.notFound('Administrator not found.');
    }

    const updated = await this.userRepo.updateStatus(adminId, status);

    await this.auditRepo.log(
      `${superAdminUser.name} (${superAdminUser.role})`,
      'ADMIN_STATUS_CHANGED',
      `${admin.name} (${admin.email})`,
      status
    );

    return {
      message: `Administrator status changed to ${status}.`,
      admin: updated
    };
  }

  async reviewLeave(superAdminUser: User, leaveId: string, action: 'approve' | 'reject', feedback?: string) {
    const leave = await this.leaveRepo.findById(leaveId);
    if (!leave) throw ApiError.notFound('Leave request not found.');

    if (action !== 'approve' && action !== 'reject') {
      throw ApiError.badRequest('Action must be approve or reject.');
    }

    const newStatus = action === 'approve' ? 'Approved' : 'Rejected';
    const updated = await this.leaveRepo.updateReview(
      leaveId,
      newStatus,
      superAdminUser.name,
      new Date().toISOString(),
      feedback?.trim() || ''
    );

    await this.auditRepo.log(
      `${superAdminUser.name} (Super Admin)`,
      action === 'approve' ? 'ADMIN_LEAVE_APPROVED' : 'ADMIN_LEAVE_REJECTED',
      `${leave.userName} - ${leave.leaveType} (${leave.startDate} to ${leave.endDate})`,
      newStatus
    );

    return {
      message: action === 'approve' ? 'Leave approved successfully.' : 'Leave request rejected.',
      leave: updated
    };
  }

  async getAllAttendance() {
    const attendance = await this.attRepo.findAll();
    return { attendance };
  }

  async getAllReports() {
    const reports = await this.repRepo.findAll();
    return { reports };
  }

  async getAllLeaves() {
    const leaves = await this.leaveRepo.findAll();
    return { leaves };
  }
}
