import { DatabaseClient } from '../config/database.js';
import { Task, TaskPriority, TaskStatus } from '../types/index.js';

export class TaskRepository {
  constructor(private db: DatabaseClient) {}

  private mapTask(row: any): Task {
    return {
      id: row.id,
      title: row.title,
      employeeId: row.employee_id,
      employeeName: row.employee_name,
      project: row.project,
      dueDate: row.due_date,
      priority: row.priority as TaskPriority,
      status: row.status as TaskStatus,
      progress: Number(row.progress || 0),
      description: row.description || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findById(id: string): Promise<Task | null> {
    const row = await this.db.queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
    return row ? this.mapTask(row) : null;
  }

  async findByEmployeeId(employeeId: string): Promise<Task[]> {
    const rows = await this.db.query(
      'SELECT * FROM tasks WHERE employee_id = ? ORDER BY due_date ASC, created_at DESC',
      [employeeId]
    );
    return rows.map(r => this.mapTask(r));
  }

  async findByEmployeeIds(employeeIds: string[]): Promise<Task[]> {
    if (employeeIds.length === 0) return [];
    const placeholders = employeeIds.map(() => '?').join(',');
    const rows = await this.db.query(
      `SELECT * FROM tasks WHERE employee_id IN (${placeholders}) ORDER BY due_date ASC, created_at DESC`,
      employeeIds
    );
    return rows.map(r => this.mapTask(r));
  }

  async findAll(): Promise<Task[]> {
    const rows = await this.db.query('SELECT * FROM tasks ORDER BY due_date ASC, created_at DESC');
    return rows.map(r => this.mapTask(r));
  }

  async create(task: Task): Promise<Task> {
    await this.db.execute(
      `INSERT INTO tasks (
        id, title, employee_id, employee_name, project, due_date,
        priority, status, progress, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        task.id,
        task.title,
        task.employeeId,
        task.employeeName,
        task.project,
        task.dueDate,
        task.priority || 'Medium',
        task.status || 'To do',
        task.progress || 0,
        task.description || null
      ]
    );
    return task;
  }

  async countInProgressForEmployees(employeeIds: string[]): Promise<number> {
    if (employeeIds.length === 0) return 0;
    const placeholders = employeeIds.map(() => '?').join(',');
    const row = await this.db.queryOne(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE employee_id IN (${placeholders}) AND status = 'In progress'`,
      employeeIds
    );
    return Number(row?.count || 0);
  }
}
