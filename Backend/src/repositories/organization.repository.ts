import { DatabaseClient } from '../config/database.js';
import { Organization } from '../types/index.js';

export class OrganizationRepository {
  constructor(private db: DatabaseClient) {}

  private mapOrg(row: any): Organization {
    return {
      id: row.id,
      name: row.name,
      code: row.code,
      employees: Number(row.employees_count || 0),
      admins: Number(row.admins_count || 0),
      status: row.status as 'Active' | 'Inactive',
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  async findAll(): Promise<Organization[]> {
    const rows = await this.db.query('SELECT * FROM organizations ORDER BY created_at DESC');
    return rows.map(r => this.mapOrg(r));
  }

  async findById(id: string): Promise<Organization | null> {
    const row = await this.db.queryOne('SELECT * FROM organizations WHERE id = ?', [id]);
    return row ? this.mapOrg(row) : null;
  }

  async findByCode(code: string): Promise<Organization | null> {
    const row = await this.db.queryOne('SELECT * FROM organizations WHERE UPPER(code) = UPPER(?)', [code.trim()]);
    return row ? this.mapOrg(row) : null;
  }

  async create(org: Organization): Promise<Organization> {
    await this.db.execute(
      `INSERT INTO organizations (id, name, code, employees_count, admins_count, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [org.id, org.name, org.code.toUpperCase(), org.employees || 0, org.admins || 0, org.status || 'Active']
    );
    return org;
  }

  async incrementAdmins(orgId: string): Promise<void> {
    await this.db.execute(
      'UPDATE organizations SET admins_count = admins_count + 1 WHERE id = ?',
      [orgId]
    );
  }

  async incrementEmployees(orgId: string): Promise<void> {
    await this.db.execute(
      'UPDATE organizations SET employees_count = employees_count + 1 WHERE id = ?',
      [orgId]
    );
  }
}
