import { DatabaseClient } from '../config/database.js';
import { UserRepository } from '../repositories/user.repository.js';
import { OrganizationRepository } from '../repositories/organization.repository.js';
import { AttendanceRepository } from '../repositories/attendance.repository.js';
import { OnDutyRepository } from '../repositories/onDuty.repository.js';
import { LeaveRepository } from '../repositories/leave.repository.js';
import { ReportRepository } from '../repositories/report.repository.js';
import { TaskRepository } from '../repositories/task.repository.js';
import { AuditRepository } from '../repositories/audit.repository.js';
import { EmployeeService } from './employee.service.js';
import { EmailService } from './email.service.js';
import { hashPassword, generateTemporaryPassword } from '../utils/password.js';
import { ApiError } from '../utils/errors.js';
import { LeaveRequest, Task, User } from '../types/index.js';

export class AdminService {
  private userRepo: UserRepository;
  private orgRepo: OrganizationRepository;
  private attRepo: AttendanceRepository;
  private odRepo: OnDutyRepository;
  private leaveRepo: LeaveRepository;
  private repRepo: ReportRepository;
  private taskRepo: TaskRepository;
  private auditRepo: AuditRepository;
  private empService: EmployeeService;
  private emailService: EmailService;

  constructor(db: DatabaseClient) {
    this.userRepo = new UserRepository(db);
    this.orgRepo = new OrganizationRepository(db);
    this.attRepo = new AttendanceRepository(db);
    this.odRepo = new OnDutyRepository(db);
    this.leaveRepo = new LeaveRepository(db);
    this.repRepo = new ReportRepository(db);
    this.taskRepo = new TaskRepository(db);
    this.auditRepo = new AuditRepository(db);
    this.empService = new EmployeeService(db);
    this.emailService = new EmailService();
  }

  async getDashboard(adminUser: User) {
    const today = new Date().toISOString().slice(0, 10);

    // Admin's own attendance
    const adminTodayAtt = await this.attRepo.findTodayRecord(adminUser.id, today);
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

    const adminAttendanceHistory = await this.attRepo.findByUserId(adminUser.id);

    // Team members assigned to this admin (or same department)
    const rawMembers = await this.userRepo.findTeamMembers(adminUser.id, adminUser.department);
    const memberIds = rawMembers.map(m => m.id);

    // Populate today's live status for each member
    const members = await Promise.all(
      rawMembers.map(async m => {
        const att = await this.attRepo.findTodayRecord(m.id, today);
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
      })
    );

    const teamAttendance = await this.attRepo.findByUserIds(memberIds);
    const teamReports = await this.repRepo.findByEmployeeIds(memberIds);
    const teamTasks = await this.taskRepo.findByEmployeeIds(memberIds);
    const onDutyRequests = await this.odRepo.findByAdminOrMemberIds(adminUser.id, memberIds);
    const teamLeaves = await this.leaveRepo.findByAdminOrMemberIds(adminUser.id, memberIds);
    const employeeLeaves = teamLeaves.filter(l => l.userRole === 'EMPLOYEE');
    const adminLeaveRequests = await this.leaveRepo.findByUserId(adminUser.id);

    const pendingReports = teamReports.filter(r => r.status === 'Pending').length;
    const pendingOnDuty = onDutyRequests.filter(o => o.status === 'Pending').length;
    const pendingLeaves = employeeLeaves.filter(l => l.status === 'Pending').length;
    const presentToday = teamAttendance.filter(
      a => a.date === today && (a.status === 'Present' || a.status === 'Checked In' || a.status === 'Checked Out' || a.status === 'On-Duty' || a.checkInTime || a.isOnDuty)
    ).length;
    const tasksInProgress = teamTasks.filter(t => t.status === 'In progress').length;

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
        tasksInProgress
      },
      members,
      attendance: teamAttendance,
      reports: teamReports,
      tasks: teamTasks,
      onDutyRequests,
      leaveRequests: employeeLeaves,
      adminLeaveRequests
    };
  }

  async checkIn(adminUser: User, details: any) {
    return this.empService.checkIn(adminUser, details);
  }

  async checkOut(adminUser: User) {
    return this.empService.checkOut(adminUser);
  }

  async applyOnDuty(adminUser: User, data: any) {
    return this.empService.applyOnDuty(adminUser, data);
  }

  async applyLeave(
    adminUser: User,
    data: {
      leaveType?: string;
      startDate?: string;
      endDate?: string;
      days?: number;
      reason?: string;
    }
  ) {
    if (!data.leaveType?.trim()) {
      throw ApiError.badRequest('Leave type is required.');
    }
    if (!data.startDate?.trim()) {
      throw ApiError.badRequest('Start date is required.');
    }
    const startDate = data.startDate.trim();
    const endDate = data.endDate?.trim() || startDate;

    if (!data.reason?.trim() || data.reason.trim().length < 3) {
      throw ApiError.badRequest('Please provide a reason for the leave (at least 3 characters).');
    }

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

    const count = await this.leaveRepo.countTotal();
    const leaveId = `LV-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    // Admin leaves are submitted to Super Admin for approval
    const leaveRequest: LeaveRequest = {
      id: leaveId,
      userId: adminUser.id,
      userName: adminUser.name,
      userRole: 'ADMIN',
      department: adminUser.department,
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

    await this.leaveRepo.create(leaveRequest);

    await this.auditRepo.log(
      `${adminUser.name} (Admin)`,
      'ADMIN_LEAVE_REQUESTED',
      `${leaveRequest.leaveType} (${leaveRequest.days} day(s): ${leaveRequest.startDate} to ${leaveRequest.endDate}) - Sent to Super Admin`,
      'Pending Approval'
    );

    return {
      message: 'Leave request submitted for Super Admin approval.',
      leaveRequest
    };
  }

  async reviewLeave(adminUser: User, leaveId: string, action: 'approve' | 'reject', feedback?: string) {
    const leave = await this.leaveRepo.findById(leaveId);
    if (!leave) throw ApiError.notFound('Leave request not found.');

    if (action !== 'approve' && action !== 'reject') {
      throw ApiError.badRequest('Action must be approve or reject.');
    }

    const newStatus = action === 'approve' ? 'Approved' : 'Rejected';
    const updated = await this.leaveRepo.updateReview(
      leaveId,
      newStatus,
      adminUser.name,
      new Date().toISOString(),
      feedback?.trim() || ''
    );

    await this.auditRepo.log(
      `${adminUser.name} (Admin)`,
      action === 'approve' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
      `${leave.userName} - ${leave.leaveType} (${leave.startDate} to ${leave.endDate})`,
      newStatus
    );

    return {
      message: action === 'approve' ? 'Leave approved successfully.' : 'Leave request rejected.',
      leave: updated
    };
  }

  async reviewReport(adminUser: User, reportId: string, action: 'approve' | 'changes', feedback: string) {
    if (action === 'changes' && (!feedback || !feedback.trim())) {
      throw ApiError.badRequest('Add feedback explaining the requested changes.');
    }

    const report = await this.repRepo.findById(reportId);
    if (!report) throw ApiError.notFound('Work report not found.');

    const newStatus = action === 'approve' ? 'Approved' : 'Changes requested';
    const updated = await this.repRepo.updateReview(
      reportId,
      newStatus,
      adminUser.name,
      new Date().toISOString(),
      feedback?.trim() || ''
    );

    await this.auditRepo.log(
      `${adminUser.name} (Admin)`,
      action === 'approve' ? 'WORK_REPORT_APPROVED' : 'WORK_REPORT_CHANGES_REQUESTED',
      `${report.employeeName} - ${report.project}`,
      newStatus
    );

    return {
      message: action === 'approve' ? 'Work report approved.' : 'Changes requested with feedback.',
      report: updated
    };
  }

  async reviewOnDuty(adminUser: User, onDutyId: string, action: 'approve' | 'reject', feedback: string) {
    const od = await this.odRepo.findById(onDutyId);
    if (!od) throw ApiError.notFound('On-Duty request not found.');

    const newStatus = action === 'approve' ? 'Approved' : 'Rejected';
    const updated = await this.odRepo.updateReview(
      onDutyId,
      newStatus,
      adminUser.name,
      new Date().toISOString(),
      feedback?.trim() || ''
    );

    // Update corresponding attendance record if exists
    const att = await this.attRepo.findTodayRecord(od.userId, od.date);
    if (att) {
      att.onDutyStatus = newStatus;
      if (action === 'approve') {
        att.status = 'On-Duty';
        att.isOnDuty = true;
      } else {
        att.status = att.checkInTime ? 'Present' : 'Absent';
        att.isOnDuty = false;
      }
      await this.attRepo.update(att);
    }

    await this.auditRepo.log(
      `${adminUser.name} (Admin)`,
      action === 'approve' ? 'ON_DUTY_APPROVED' : 'ON_DUTY_REJECTED',
      `${od.userName} - ${od.purpose} at ${od.clientName}`,
      newStatus
    );

    return {
      message: action === 'approve' ? 'On-Duty approved successfully.' : 'On-Duty request rejected.',
      onDuty: updated
    };
  }

  async assignTask(adminUser: User, data: any) {
    if (!data.title?.trim()) throw ApiError.badRequest('Task title is required.');
    if (!data.employeeId) throw ApiError.badRequest('Choose a team member.');
    if (!data.project?.trim()) throw ApiError.badRequest('Project is required.');
    if (!data.dueDate) throw ApiError.badRequest('Deadline is required.');

    const employee = await this.userRepo.findById(data.employeeId);
    const newTask: Task = {
      id: `tsk-${Date.now()}`,
      title: data.title.trim(),
      employeeId: data.employeeId,
      employeeName: employee?.name || data.employeeId,
      project: data.project.trim(),
      dueDate: data.dueDate,
      priority: data.priority || 'Medium',
      status: 'To do',
      progress: 0,
      description: data.description?.trim() || ''
    };

    await this.taskRepo.create(newTask);

    await this.auditRepo.log(
      `${adminUser.name} (Admin)`,
      'TASK_ASSIGNED',
      `${newTask.title} to ${newTask.employeeName}`,
      'Success'
    );

    return {
      message: 'Task assigned successfully.',
      task: newTask
    };
  }

  async createEmployeeUser(
    adminUser: User,
    data: { name: string; email: string; employeeId?: string; department?: string; phone?: string; temporaryPassword?: string }
  ) {
    if (!data.name?.trim() || !data.email?.trim()) {
      throw ApiError.badRequest('Employee name and email are required.');
    }

    const cleanEmail = data.email.trim().toLowerCase();
    const existingEmail = await this.userRepo.findByEmail(cleanEmail);
    if (existingEmail) {
      throw ApiError.conflict(`A user with email "${cleanEmail}" already exists.`);
    }

    // Determine Employee ID
    let newEmployeeId = data.employeeId?.trim();
    if (newEmployeeId) {
      const existingId = await this.userRepo.findById(newEmployeeId);
      if (existingId) {
        throw ApiError.conflict(`A user with ID "${newEmployeeId}" already exists.`);
      }
    } else {
      const allEmployees = await this.userRepo.findByRole('EMPLOYEE');
      newEmployeeId = `EMP-${String(allEmployees.length + 1).padStart(3, '0')}`;
      let counter = allEmployees.length + 1;
      while (await this.userRepo.findById(newEmployeeId)) {
        counter++;
        newEmployeeId = `EMP-${String(counter).padStart(3, '0')}`;
      }
    }

    // Auto-generate secure temporary password if not provided
    const tempPassword = data.temporaryPassword?.trim() || generateTemporaryPassword();
    const passHash = await hashPassword(tempPassword);

    const newEmployee: User = {
      id: newEmployeeId,
      name: data.name.trim(),
      email: cleanEmail,
      role: 'EMPLOYEE',
      department: data.department?.trim() || adminUser.department || 'General',
      organization: adminUser.organization || 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: adminUser.organizationId,
      teamLead: adminUser.name,
      adminId: adminUser.id,
      status: 'Active',
      phone: data.phone?.trim() || undefined,
      temporaryPassword: true
    };

    await this.userRepo.create({ ...newEmployee, passwordHash: passHash });

    if (adminUser.organizationId) {
      await this.orgRepo.incrementEmployees(adminUser.organizationId);
    }

    // Attempt to deliver credentials by email
    const emailResult = await this.emailService.sendCredentialsEmail({
      to: cleanEmail,
      name: newEmployee.name,
      email: cleanEmail,
      employeeId: newEmployeeId,
      role: 'EMPLOYEE',
      temporaryPassword: tempPassword
    });

    await this.auditRepo.log(
      `${adminUser.name} (${adminUser.role})`,
      'EMPLOYEE_CREATED',
      `${newEmployee.email} (Email Sent: ${emailResult.success})`,
      'Success'
    );

    const successMessage = emailResult.success
      ? 'Employee created successfully. Login credentials sent to email.'
      : `Employee created. Email delivery failed (${emailResult.error || 'SMTP unavailable'}); please share temporary credentials manually.`;

    return {
      message: successMessage,
      employee: newEmployee,
      temporaryPassword: tempPassword,
      emailSent: emailResult.success,
      emailError: emailResult.error
    };
  }

  async resendEmployeeCredentials(adminUser: User, employeeId: string) {
    const employee = await this.userRepo.findById(employeeId);
    if (!employee || employee.role !== 'EMPLOYEE') {
      throw ApiError.notFound('Employee not found.');
    }

    const tempPassword = generateTemporaryPassword();
    const passHash = await hashPassword(tempPassword);

    await this.userRepo.update(employeeId, {
      temporaryPassword: true,
      passwordHash: passHash
    });

    const emailResult = await this.emailService.sendCredentialsEmail({
      to: employee.email,
      name: employee.name,
      email: employee.email,
      employeeId: employee.id,
      role: 'EMPLOYEE',
      temporaryPassword: tempPassword
    });

    await this.auditRepo.log(
      `${adminUser.name} (${adminUser.role})`,
      'EMPLOYEE_CREDENTIALS_RESENT',
      employee.email,
      emailResult.success ? 'Success' : `Failed (${emailResult.error})`
    );

    return {
      message: emailResult.success
        ? `Credentials resent to ${employee.email}.`
        : `Email delivery failed (${emailResult.error || 'SMTP unavailable'}). New temporary password generated.`,
      emailSent: emailResult.success,
      emailError: emailResult.error,
      temporaryPassword: tempPassword
    };
  }
}
