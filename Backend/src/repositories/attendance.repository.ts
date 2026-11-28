import { DatabaseClient } from '../config/database.js';
import { AttendanceRecord, AttendanceStatus, OnDutyStatus, UserRole } from '../types/index.js';

export class AttendanceRepository {
  constructor(private db: DatabaseClient) {}

  private mapAttendance(row: any): AttendanceRecord {
    return {
      id: row.id,
      userId: row.user_id,
      userName: row.user_name,
      userRole: row.user_role as UserRole,
      department: row.department,
      date: row.date,
      checkInTime: row.check_in_time || undefined,
      checkOutTime: row.check_out_time || undefined,
      workingHours: Number(row.working_hours || 0),
      status: row.status as AttendanceStatus,
      verificationMethod: row.verification_method || 'GPS',
      isOnDuty: Boolean(row.is_on_duty),
      onDutyId: row.on_duty_id || undefined,
      onDutyPurpose: row.on_duty_purpose || undefined,
      clientName: row.client_name || undefined,
      location: row.location || undefined,
      onDutyStatus: row.on_duty_status as OnDutyStatus || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findTodayRecord(userId: string, date: string): Promise<AttendanceRecord | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM attendance_records WHERE user_id = ? AND date = ?',
      [userId, date]
    );
    return row ? this.mapAttendance(row) : null;
  }

  async findByUserId(userId: string): Promise<AttendanceRecord[]> {
    const rows = await this.db.query(
      'SELECT * FROM attendance_records WHERE user_id = ? ORDER BY date DESC, created_at DESC',
      [userId]
    );
    return rows.map(r => this.mapAttendance(r));
  }

  async findByUserIds(userIds: string[]): Promise<AttendanceRecord[]> {
    if (userIds.length === 0) return [];
    const placeholders = userIds.map(() => '?').join(',');
    const rows = await this.db.query(
      `SELECT * FROM attendance_records WHERE user_id IN (${placeholders}) ORDER BY date DESC, created_at DESC`,
      userIds
    );
    return rows.map(r => this.mapAttendance(r));
  }

  async findAll(): Promise<AttendanceRecord[]> {
    const rows = await this.db.query(
      'SELECT * FROM attendance_records ORDER BY date DESC, created_at DESC'
    );
    return rows.map(r => this.mapAttendance(r));
  }

  async create(rec: AttendanceRecord): Promise<AttendanceRecord> {
    await this.db.execute(
      `INSERT INTO attendance_records (
        id, user_id, user_name, user_role, department, date, check_in_time, check_out_time,
        working_hours, status, verification_method, is_on_duty, on_duty_id, on_duty_purpose,
        client_name, location, on_duty_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rec.id,
        rec.userId,
        rec.userName,
        rec.userRole,
        rec.department,
        rec.date,
        rec.checkInTime || null,
        rec.checkOutTime || null,
        rec.workingHours || 0,
        rec.status || 'Present',
        rec.verificationMethod || 'GPS',
        rec.isOnDuty ? 1 : 0,
        rec.onDutyId || null,
        rec.onDutyPurpose || null,
        rec.clientName || null,
        rec.location || null,
        rec.onDutyStatus || null
      ]
    );
    return rec;
  }

  async update(rec: AttendanceRecord): Promise<AttendanceRecord> {
    await this.db.execute(
      `UPDATE attendance_records SET
        check_in_time = ?, check_out_time = ?, working_hours = ?, status = ?,
        verification_method = ?, is_on_duty = ?, on_duty_id = ?, on_duty_purpose = ?,
        client_name = ?, location = ?, on_duty_status = ?
       WHERE id = ?`,
      [
        rec.checkInTime || null,
        rec.checkOutTime || null,
        rec.workingHours || 0,
        rec.status,
        rec.verificationMethod || 'GPS',
        rec.isOnDuty ? 1 : 0,
        rec.onDutyId || null,
        rec.onDutyPurpose || null,
        rec.clientName || null,
        rec.location || null,
        rec.onDutyStatus || null,
        rec.id
      ]
    );
    return rec;
  }

  async countTodayPresent(date: string): Promise<number> {
    const row = await this.db.queryOne(
      `SELECT COUNT(*) as count FROM attendance_records 
       WHERE date = ? AND (status IN ('Present', 'Checked In', 'Checked Out', 'On-Duty') OR check_in_time IS NOT NULL OR is_on_duty = 1)`,
      [date]
    );
    return Number(row?.count || 0);
  }

  async countTodayOnDuty(date: string): Promise<number> {
    const row = await this.db.queryOne(
      `SELECT COUNT(*) as count FROM attendance_records 
       WHERE date = ? AND is_on_duty = 1`,
      [date]
    );
    return Number(row?.count || 0);
  }
}
