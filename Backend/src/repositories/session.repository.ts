import { DatabaseClient } from '../config/database.js';
import { Session, User } from '../types/index.js';

export class SessionRepository {
  constructor(private db: DatabaseClient) {}

  async createSession(token: string, userId: string, maxAgeDays = 30): Promise<Session> {
    const expiresAt = new Date(Date.now() + maxAgeDays * 24 * 60 * 60 * 1000).toISOString();
    await this.db.execute(
      'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)',
      [token, userId, expiresAt]
    );
    return { token, userId, expiresAt };
  }

  async findSession(token: string): Promise<{ session: Session; user: any } | null> {
    const row = await this.db.queryOne(
      `SELECT s.token, s.user_id, s.expires_at, u.id, u.name, u.email, u.role, u.department, 
              u.organization_name, u.organization_id, u.team_lead, u.admin_id, u.status, u.phone, u.temporary_password
       FROM sessions s
       JOIN users u ON s.user_id = u.id
       WHERE s.token = ?`,
      [token]
    );

    if (!row) return null;

    // Check expiration
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await this.deleteSession(token);
      return null;
    }

    const session: Session = {
      token: row.token,
      userId: row.user_id,
      expiresAt: row.expires_at
    };

    const user: User = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      department: row.department,
      organization: row.organization_name || 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: row.organization_id || undefined,
      teamLead: row.team_lead || undefined,
      adminId: row.admin_id || undefined,
      status: row.status,
      phone: row.phone || undefined,
      temporaryPassword: Boolean(row.temporary_password)
    };

    return { session, user };
  }

  async deleteSession(token: string): Promise<void> {
    await this.db.execute('DELETE FROM sessions WHERE token = ?', [token]);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.execute('DELETE FROM sessions WHERE user_id = ?', [userId]);
  }
}
