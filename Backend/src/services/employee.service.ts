import { DatabaseClient } from '../config/database.js';
import { UserRepository } from '../repositories/user.repository.js';
import { AttendanceRepository } from '../repositories/attendance.repository.js';
import { OnDutyRepository } from '../repositories/onDuty.repository.js';
import { LeaveRepository } from '../repositories/leave.repository.js';
import { ReportRepository } from '../repositories/report.repository.js';
import { TaskRepository } from '../repositories/task.repository.js';
import { AuditRepository } from '../repositories/audit.repository.js';
import { verifyGPS, verifyQR } from '../utils/geofence.js';
import { ApiError } from '../utils/errors.js';
import { AuthService } from './auth.service.js';
import { AttendanceRecord, LeaveRequest, OnDutyRequest, User, WorkReport } from '../types/index.js';

export class EmployeeService {
  private userRepo: UserRepository;
  private attRepo: AttendanceRepository;
  private odRepo: OnDutyRepository;
  private leaveRepo: LeaveRepository;
  private repRepo: ReportRepository;
  private taskRepo: TaskRepository;
  private auditRepo: AuditRepository;
  private authService: AuthService;

  constructor(db: DatabaseClient) {
    this.userRepo = new UserRepository(db);
    this.attRepo = new AttendanceRepository(db);
    this.odRepo = new OnDutyRepository(db);
    this.leaveRepo = new LeaveRepository(db);
    this.repRepo = new ReportRepository(db);
    this.taskRepo = new TaskRepository(db);
    this.auditRepo = new AuditRepository(db);
    this.authService = new AuthService(db);
  }

  async getDashboard(user: User) {
    const today = new Date().toISOString().slice(0, 10);
    const todayAtt = await this.attRepo.findTodayRecord(user.id, today);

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

    const attendanceHistory = await this.attRepo.findByUserId(user.id);
    const reports = await this.repRepo.findByEmployeeId(user.id);
    const tasks = await this.taskRepo.findByEmployeeId(user.id);
    const onDutyRequests = await this.odRepo.findByUserId(user.id);
    const leaveRequests = await this.leaveRepo.findByUserId(user.id);

    return {
      employee: user,
      attendance: attendanceInfo,
      attendanceHistory,
      reports,
      tasks,
      onDutyRequests,
      leaveRequests
    };
  }

  async checkIn(
    user: User,
    details: { method?: string; latitude?: number; longitude?: number; accuracyMeters?: number; code?: string }
  ) {
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date().toISOString();

    let method = 'GPS Verified';
    if (details.method === 'qr') {
      const qrRes = verifyQR(details.code);
      if (!qrRes.valid) throw ApiError.badRequest('Invalid or missing office QR code.');
      method = qrRes.method;
    } else {
      const gpsRes = verifyGPS(details.latitude, details.longitude, details.accuracyMeters);
      method = gpsRes.method;
    }

    let rec = await this.attRepo.findTodayRecord(user.id, today);
    if (rec) {
      rec.checkInTime = now;
      rec.status = 'Checked In';
      rec.isOnDuty = false;
      rec.verificationMethod = method;
      await this.attRepo.update(rec);
    } else {
      rec = {
        id: `att-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        department: user.department,
        date: today,
        checkInTime: now,
        workingHours: 0,
        status: 'Checked In',
        verificationMethod: method,
        isOnDuty: false
      };
      await this.attRepo.create(rec);
    }

    const timeStr = new Date(now).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return {
      message: `Check-in recorded at ${timeStr} via ${method}`,
      record: rec
    };
  }

  async checkOut(user: User) {
    const today = new Date().toISOString().slice(0, 10);
    const rec = await this.attRepo.findTodayRecord(user.id, today);

    if (!rec || !rec.checkInTime) {
      throw ApiError.badRequest('You must check in before checking out.');
    }

    const now = new Date().toISOString();
    rec.checkOutTime = now;
    const diffHours = (new Date(now).getTime() - new Date(rec.checkInTime).getTime()) / (1000 * 3600);
    rec.workingHours = Math.max(0.1, Number(diffHours.toFixed(2)));
    rec.status = 'Checked Out';

    await this.attRepo.update(rec);

    const timeStr = new Date(now).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return {
      message: `Check-out recorded at ${timeStr}. Logged ${rec.workingHours} hours.`,
      record: rec
    };
  }

  async applyOnDuty(
    user: User,
    data: { purpose: any; clientName: string; location: string; date?: string; duration?: string; hours?: number; notes?: string }
  ) {
    if (!data.clientName?.trim() || !data.location?.trim()) {
      throw ApiError.badRequest('Client/Site name and location are required for On-Duty.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const targetDate = data.date || today;
    const count = await this.odRepo.countTotal();
    const odId = `OD-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    const hours = data.hours || (data.duration === 'Full Day' ? 8 : 4);

    const odRequest: OnDutyRequest = {
      id: odId,
      userId: user.id,
      userName: user.name,
      userRole: user.role,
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

    await this.odRepo.create(odRequest);

    // If applied for today, update or create today's attendance record
    if (targetDate === today) {
      let rec = await this.attRepo.findTodayRecord(user.id, today);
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
        await this.attRepo.update(rec);
      } else {
        rec = {
          id: `att-od-${Date.now()}`,
          userId: user.id,
          userName: user.name,
          userRole: user.role,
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
        await this.attRepo.create(rec);
      }
    }

    await this.auditRepo.log(
      `${user.name} (${user.role})`,
      'ON_DUTY_REQUESTED',
      `${odRequest.purpose} - ${odRequest.clientName}`,
      'Pending Approval'
    );

    return {
      message: 'On-Duty request submitted for Admin approval.',
      onDutyRequest: odRequest
    };
  }

  async saveReport(user: User, data: any, submit = true) {
    if (!data.project?.trim()) {
      throw ApiError.badRequest('Project name is required.');
    }
    if (!data.completed?.trim() || data.completed.trim().length < 10) {
      throw ApiError.badRequest('Describe your completed work in at least 10 characters.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const status = submit ? 'Pending' : 'Draft';

    if (data.id) {
      const existing = await this.repRepo.findById(data.id);
      if (existing) {
        if (existing.employeeId !== user.id) {
          throw ApiError.forbidden('You can only edit your own reports.');
        }
        existing.project = data.project.trim();
        existing.completed = data.completed.trim();
        existing.hours = Number(data.hours) || 8;
        existing.blockers = data.blockers?.trim() || '';
        existing.nextPlan = data.nextPlan?.trim() || '';
        existing.status = status;

        await this.repRepo.update(existing);
        return {
          message: submit ? 'Work update revised and submitted for approval.' : 'Draft saved.',
          report: existing
        };
      }
    }

    const newReport: WorkReport = {
      id: `rep-${Date.now()}`,
      employeeId: user.id,
      employeeName: user.name,
      department: user.department,
      date: data.date || today,
      project: data.project.trim(),
      completed: data.completed.trim(),
      hours: Number(data.hours) || 8,
      blockers: data.blockers?.trim() || '',
      nextPlan: data.nextPlan?.trim() || '',
      status
    };

    await this.repRepo.create(newReport);
    return {
      message: submit ? 'Work report submitted for Team Lead approval.' : 'Draft saved.',
      report: newReport
    };
  }

  async applyLeave(
    user: User,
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

    const leaveRequest: LeaveRequest = {
      id: leaveId,
      userId: user.id,
      userName: user.name,
      userRole: user.role,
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

    await this.leaveRepo.create(leaveRequest);

    await this.auditRepo.log(
      `${user.name} (${user.role})`,
      'LEAVE_REQUESTED',
      `${leaveRequest.leaveType} (${leaveRequest.days} day(s): ${leaveRequest.startDate} to ${leaveRequest.endDate})`,
      'Pending Approval'
    );

    return {
      message: 'Leave request submitted for Admin approval.',
      leaveRequest
    };
  }

  async getLeaves(userId: string) {
    return this.leaveRepo.findByUserId(userId);
  }

  async updateProfile(user: User, data: { name?: string; phone?: string }) {
    const updates: Partial<User> = {};
    if (data.name && data.name.trim()) updates.name = data.name.trim();
    if (data.phone !== undefined) updates.phone = data.phone.trim();

    const updated = await this.userRepo.update(user.id, updates);
    return {
      message: 'Profile updated successfully.',
      employee: updated
    };
  }

  async changePassword(user: User, data: { currentPassword?: string; newPassword: string }) {
    await this.authService.changePassword(user.id, data.currentPassword, data.newPassword);
    return { message: 'Password changed successfully.' };
  }
}
