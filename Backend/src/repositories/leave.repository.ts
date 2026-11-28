import { DatabaseClient } from '../config/database.js';
import { LeaveRequest, LeaveStatus, UserRole } from '../types/index.js';

export class LeaveRepository {
  constructor(private db: DatabaseClient) {}

  private mapLeave(row: any): LeaveRequest {
    return {
      id: row.id,
      userId: row.user_id,
      userName: row.user_name,
      userRole: row.user_role as UserRole,
      department: row.department,
      adminId: row.admin_id || undefined,
      adminName: row.admin_name || undefined,
      leaveType: row.leave_type,
      startDate: row.start_date,
      endDate: row.end_date,
      days: Number(row.days || 1),
      reason: row.reason || '',
      status: row.status as LeaveStatus,
      appliedAt: row.applied_at,
      reviewedAt: row.reviewed_at || undefined,
      reviewedBy: row.reviewed_by || undefined,
      feedback: row.feedback || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findById(id: string): Promise<LeaveRequest | null> {
    const row = await this.db.queryOne('SELECT * FROM leave_requests WHERE id = ?', [id]);
    return row ? this.mapLeave(row) : null;
  }

  async findByUserId(userId: string): Promise<LeaveRequest[]> {
    const rows = await this.db.query(
      'SELECT * FROM leave_requests WHERE user_id = ? ORDER BY start_date DESC, applied_at DESC',
      [userId]
    );
    return rows.map(r => this.mapLeave(r));
  }

  async findByAdminOrMemberIds(adminId: string, memberIds: string[]): Promise<LeaveRequest[]> {
    if (memberIds.length === 0) {
      const rows = await this.db.query(
        'SELECT * FROM leave_requests WHERE admin_id = ? ORDER BY start_date DESC, applied_at DESC',
        [adminId]
      );
      return rows.map(r => this.mapLeave(r));
    }
    const placeholders = memberIds.map(() => '?').join(',');
    const rows = await this.db.query(
      `SELECT * FROM leave_requests 
       WHERE admin_id = ? OR user_id IN (${placeholders}) 
       ORDER BY start_date DESC, applied_at DESC`,
      [adminId, ...memberIds]
    );
    return rows.map(r => this.mapLeave(r));
  }

  async findAdminLeaves(): Promise<LeaveRequest[]> {
    const rows = await this.db.query(
      "SELECT * FROM leave_requests WHERE user_role = 'ADMIN' ORDER BY start_date DESC, applied_at DESC"
    );
    return rows.map(r => this.mapLeave(r));
  }

  async findAll(): Promise<LeaveRequest[]> {
    const rows = await this.db.query(
      'SELECT * FROM leave_requests ORDER BY start_date DESC, applied_at DESC'
    );
    return rows.map(r => this.mapLeave(r));
  }

  async countTotal(): Promise<number> {
    const row = await this.db.queryOne<{ total: number }>('SELECT COUNT(*) as total FROM leave_requests');
    return Number(row?.total || 0);
  }

  async create(leave: LeaveRequest): Promise<LeaveRequest> {
    await this.db.execute(
      `INSERT INTO leave_requests (
        id, user_id, user_name, user_role, department, admin_id, admin_name,
        leave_type, start_date, end_date, days, reason, status, applied_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        leave.id,
        leave.userId,
        leave.userName,
        leave.userRole,
        leave.department,
        leave.adminId || null,
        leave.adminName || null,
        leave.leaveType,
        leave.startDate,
        leave.endDate,
        leave.days || 1,
        leave.reason,
        leave.status || 'Pending',
        leave.appliedAt
      ]
    );
    return leave;
  }

  async updateReview(
    id: string,
    status: LeaveStatus,
    reviewerName: string,
    reviewedAt: string,
    feedback: string
  ): Promise<LeaveRequest> {
    await this.db.execute(
      `UPDATE leave_requests 
       SET status = ?, reviewed_by = ?, reviewed_at = ?, feedback = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [status, reviewerName, reviewedAt, feedback || null, id]
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Failed to find updated leave request ${id}`);
    }
    return updated;
  }
}
