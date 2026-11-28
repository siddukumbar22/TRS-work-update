import { DatabaseClient } from '../config/database.js';
import { ReportStatus, WorkReport } from '../types/index.js';

export class ReportRepository {
  constructor(private db: DatabaseClient) {}

  private mapReport(row: any): WorkReport {
    return {
      id: row.id,
      employeeId: row.employee_id,
      employeeName: row.employee_name,
      department: row.department,
      date: row.date,
      project: row.project,
      completed: row.completed,
      hours: Number(row.hours || 8),
      blockers: row.blockers || '',
      nextPlan: row.next_plan || '',
      status: row.status as ReportStatus,
      feedback: row.feedback || undefined,
      reviewedBy: row.reviewed_by || undefined,
      reviewedAt: row.reviewed_at || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findById(id: string): Promise<WorkReport | null> {
    const row = await this.db.queryOne('SELECT * FROM work_reports WHERE id = ?', [id]);
    return row ? this.mapReport(row) : null;
  }

  async findByEmployeeId(employeeId: string): Promise<WorkReport[]> {
    const rows = await this.db.query(
      'SELECT * FROM work_reports WHERE employee_id = ? ORDER BY date DESC, created_at DESC',
      [employeeId]
    );
    return rows.map(r => this.mapReport(r));
  }

  async findByEmployeeIds(employeeIds: string[]): Promise<WorkReport[]> {
    if (employeeIds.length === 0) return [];
    const placeholders = employeeIds.map(() => '?').join(',');
    const rows = await this.db.query(
      `SELECT * FROM work_reports WHERE employee_id IN (${placeholders}) ORDER BY date DESC, created_at DESC`,
      employeeIds
    );
    return rows.map(r => this.mapReport(r));
  }

  async findAll(): Promise<WorkReport[]> {
    const rows = await this.db.query('SELECT * FROM work_reports ORDER BY date DESC, created_at DESC');
    return rows.map(r => this.mapReport(r));
  }

  async create(rep: WorkReport): Promise<WorkReport> {
    await this.db.execute(
      `INSERT INTO work_reports (
        id, employee_id, employee_name, department, date, project, completed,
        hours, blockers, next_plan, status, feedback, reviewed_by, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rep.id,
        rep.employeeId,
        rep.employeeName,
        rep.department,
        rep.date,
        rep.project,
        rep.completed,
        rep.hours || 8,
        rep.blockers || '',
        rep.nextPlan || '',
        rep.status || 'Draft',
        rep.feedback || null,
        rep.reviewedBy || null,
        rep.reviewedAt || null
      ]
    );
    return rep;
  }

  async update(rep: WorkReport): Promise<WorkReport> {
    await this.db.execute(
      `UPDATE work_reports SET
        project = ?, completed = ?, hours = ?, blockers = ?, next_plan = ?, status = ?
       WHERE id = ?`,
      [
        rep.project,
        rep.completed,
        rep.hours || 8,
        rep.blockers || '',
        rep.nextPlan || '',
        rep.status,
        rep.id
      ]
    );
    return rep;
  }

  async updateReview(
    id: string,
    status: ReportStatus,
    reviewedBy: string,
    reviewedAt: string,
    feedback: string
  ): Promise<WorkReport | null> {
    await this.db.execute(
      `UPDATE work_reports SET
        status = ?, reviewed_by = ?, reviewed_at = ?, feedback = ?
       WHERE id = ?`,
      [status, reviewedBy, reviewedAt, feedback, id]
    );
    return this.findById(id);
  }

  async countPending(): Promise<number> {
    const row = await this.db.queryOne(
      "SELECT COUNT(*) as count FROM work_reports WHERE status = 'Pending'"
    );
    return Number(row?.count || 0);
  }
}
