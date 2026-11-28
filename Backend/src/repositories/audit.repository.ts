import { DatabaseClient } from '../config/database.js';
import { AuditLog } from '../types/index.js';

export class AuditRepository {
  constructor(private db: DatabaseClient) {}

  async log(actor: string, action: string, target: string, result: string): Promise<AuditLog> {
    const entry: AuditLog = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actor,
      action,
      target,
      result,
      createdAt: new Date().toISOString()
    };

    await this.db.execute(
      'INSERT INTO audit_logs (id, actor, action, target, result, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [entry.id, entry.actor, entry.action, entry.target, entry.result, entry.createdAt]
    );

    return entry;
  }

  async findAll(limit = 100): Promise<AuditLog[]> {
    const rows = await this.db.query(
      'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?',
      [limit]
    );
    return rows.map(r => ({
      id: r.id,
      actor: r.actor,
      action: r.action,
      target: r.target,
      result: r.result,
      createdAt: r.created_at
    }));
  }
}
