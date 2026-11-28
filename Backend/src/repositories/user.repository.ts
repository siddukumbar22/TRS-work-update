import { DatabaseClient } from '../config/database.js';
import { User, UserRole, UserStatus } from '../types/index.js';

export class UserRepository {
  constructor(private db: DatabaseClient) {}

  private mapUser(row: any): User {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role as UserRole,
      department: row.department,
      organization: row.organization_name || 'Taaynadu Raghavendra Servicess Private Limited',
      organizationId: row.organization_id || undefined,
      teamLead: row.team_lead || undefined,
      adminId: row.admin_id || undefined,
      status: row.status as UserStatus,
      phone: row.phone || undefined,
      temporaryPassword: Boolean(row.temporary_password),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.db.queryOne('SELECT * FROM users WHERE id = ?', [id]);
    return row ? this.mapUser(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.db.queryOne('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()]);
    return row ? this.mapUser(row) : null;
  }

  async findByRole(role: UserRole): Promise<User[]> {
    const rows = await this.db.query('SELECT * FROM users WHERE role = ? ORDER BY name ASC', [role]);
    return rows.map(r => this.mapUser(r));
  }

  async findAll(): Promise<User[]> {
    const rows = await this.db.query('SELECT * FROM users ORDER BY created_at DESC');
    return rows.map(r => this.mapUser(r));
  }

  async findTeamMembers(adminId: string, department: string): Promise<User[]> {
    const rows = await this.db.query(
      `SELECT * FROM users 
       WHERE role = 'EMPLOYEE' AND (admin_id = ? OR department = ?)
       ORDER BY name ASC`,
      [adminId, department]
    );
    return rows.map(r => this.mapUser(r));
  }

  async create(user: User & { passwordHash: string }): Promise<User> {
    await this.db.execute(
      `INSERT INTO users (id, name, email, password_hash, role, department, organization_id, organization_name, team_lead, admin_id, status, phone, temporary_password)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        user.name,
        user.email.toLowerCase(),
        user.passwordHash,
        user.role,
        user.department || 'General',
        user.organizationId || null,
        user.organization || null,
        user.teamLead || null,
        user.adminId || null,
        user.status || 'Active',
        user.phone || null,
        user.temporaryPassword ? 1 : 0
      ]
    );
    return user;
  }

  async update(id: string, updates: Partial<User> & { passwordHash?: string }): Promise<User | null> {
    const current = await this.findById(id);
    if (!current) return null;

    const name = updates.name !== undefined ? updates.name : current.name;
    const phone = updates.phone !== undefined ? updates.phone : current.phone;
    const status = updates.status !== undefined ? updates.status : current.status;
    const temporaryPassword = updates.temporaryPassword !== undefined ? updates.temporaryPassword : current.temporaryPassword;
    const passwordHash = updates.passwordHash !== undefined ? updates.passwordHash : current.passwordHash;

    await this.db.execute(
      `UPDATE users 
       SET name = ?, phone = ?, status = ?, temporary_password = ?, password_hash = ?
       WHERE id = ?`,
      [name, phone || null, status, temporaryPassword ? 1 : 0, passwordHash, id]
    );

    return this.findById(id);
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.db.execute(
      'UPDATE users SET password_hash = ?, temporary_password = 0 WHERE id = ?',
      [passwordHash, id]
    );
  }

  async updateStatus(id: string, status: UserStatus): Promise<User | null> {
    await this.db.execute('UPDATE users SET status = ? WHERE id = ?', [status, id]);
    return this.findById(id);
  }
}
