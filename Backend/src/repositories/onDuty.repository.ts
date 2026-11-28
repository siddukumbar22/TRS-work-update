import { DatabaseClient } from '../config/database.js';
import { OnDutyPurpose, OnDutyRequest, OnDutyStatus, UserRole } from '../types/index.js';

export class OnDutyRepository {
  constructor(private db: DatabaseClient) {}

  private mapOnDuty(row: any): OnDutyRequest {
    return {
      id: row.id,
      userId: row.user_id,
      userName: row.user_name,
      userRole: row.user_role as UserRole,
      department: row.department,
      adminId: row.admin_id || undefined,
      adminName: row.admin_name || undefined,
      date: row.date,
      purpose: row.purpose as OnDutyPurpose,
      clientName: row.client_name,
      location: row.location,
      duration: row.duration,
      hours: Number(row.hours || 8),
      notes: row.notes || '',
      status: row.status as OnDutyStatus,
      requestedAt: row.requested_at,
      reviewedAt: row.reviewed_at || undefined,
      reviewedBy: row.reviewed_by || undefined,
      feedback: row.feedback || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findById(id: string): Promise<OnDutyRequest | null> {
    const row = await this.db.queryOne('SELECT * FROM on_duty_requests WHERE id = ?', [id]);
    return row ? this.mapOnDuty(row) : null;
  }

  async findByUserId(userId: string): Promise<OnDutyRequest[]> {
    const rows = await this.db.query(
      'SELECT * FROM on_duty_requests WHERE user_id = ? ORDER BY date DESC, requested_at DESC',
      [userId]
    );
    return rows.map(r => this.mapOnDuty(r));
  }

  async findByAdminOrMemberIds(adminId: string, memberIds: string[]): Promise<OnDutyRequest[]> {
    if (memberIds.length === 0) {
      const rows = await this.db.query(
        'SELECT * FROM on_duty_requests WHERE admin_id = ? ORDER BY date DESC, requested_at DESC',
        [adminId]
      );
      return rows.map(r => this.mapOnDuty(r));
    }
    const placeholders = memberIds.map(() => '?').join(',');
    const rows = await this.db.query(
      `SELECT * FROM on_duty_requests 
       WHERE admin_id = ? OR user_id IN (${placeholders}) 
       ORDER BY date DESC, requested_at DESC`,
      [adminId, ...memberIds]
    );
    return rows.map(r => this.mapOnDuty(r));
  }

  async findAll(): Promise<OnDutyRequest[]> {
    const rows = await this.db.query(
      'SELECT * FROM on_duty_requests ORDER BY date DESC, requested_at DESC'
    );
    return rows.map(r => this.mapOnDuty(r));
  }

  async create(od: OnDutyRequest): Promise<OnDutyRequest> {
    await this.db.execute(
      `INSERT INTO on_duty_requests (
        id, user_id, user_name, user_role, department, admin_id, admin_name, date,
        purpose, client_name, location, duration, hours, notes, status, requested_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        od.id,
        od.userId,
        od.userName,
        od.userRole,
        od.department,
        od.adminId || null,
        od.adminName || null,
        od.date,
        od.purpose,
        od.clientName,
        od.location,
        od.duration || 'Full Day',
        od.hours || 8,
        od.notes || '',
        od.status || 'Pending',
        od.requestedAt
      ]
    );
    return od;
  }

  async updateReview(
    id: string,
    status: OnDutyStatus,
    reviewedBy: string,
    reviewedAt: string,
    feedback: string
  ): Promise<OnDutyRequest | null> {
    await this.db.execute(
      `UPDATE on_duty_requests SET
        status = ?, reviewed_by = ?, reviewed_at = ?, feedback = ?
       WHERE id = ?`,
      [status, reviewedBy, reviewedAt, feedback, id]
    );
    return this.findById(id);
  }

  async countPending(): Promise<number> {
    const row = await this.db.queryOne(
      "SELECT COUNT(*) as count FROM on_duty_requests WHERE status = 'Pending'"
    );
    return Number(row?.count || 0);
  }

  async countTotal(): Promise<number> {
    const row = await this.db.queryOne('SELECT COUNT(*) as count FROM on_duty_requests');
    return Number(row?.count || 0);
  }
}
