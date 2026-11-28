import { config } from './env.js';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

export interface DatabaseClient {
  type: 'mysql' | 'sqlite';
  query<T = any>(sql: string, params?: any[]): Promise<T[]>;
  queryOne<T = any>(sql: string, params?: any[]): Promise<T | null>;
  execute(sql: string, params?: any[]): Promise<{ affectedRows: number; insertId?: any }>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

class SQLiteAdapter implements DatabaseClient {
  public type: 'sqlite' = 'sqlite';
  private db: any;

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    this.db = new DatabaseSync(filePath);
    try {
      this.db.exec('PRAGMA journal_mode = WAL;');
      this.db.exec('PRAGMA busy_timeout = 5000;');
      this.db.exec('PRAGMA synchronous = NORMAL;');
    } catch {
      // Ignore in-memory pragma errors
    }
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    const sanitizedParams = params.map(p => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
    const rows = stmt.all(...sanitizedParams);
    return rows as T[];
  }

  async queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async execute(sql: string, params: any[] = []): Promise<{ affectedRows: number; insertId?: any }> {
    const stmt = this.db.prepare(sql);
    const sanitizedParams = params.map(p => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
    const result = stmt.run(...sanitizedParams);
    return {
      affectedRows: Number(result.changes || 0),
      insertId: result.lastInsertRowid
    };
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

class MySQLAdapter implements DatabaseClient {
  public type: 'mysql' = 'mysql';
  private pool: any;

  constructor(pool: any) {
    this.pool = pool;
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
    const sanitizedParams = params.map(p => (p === undefined ? null : p));
    const [rows] = await this.pool.execute(sql, sanitizedParams);
    return rows as T[];
  }

  async queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async execute(sql: string, params: any[] = []): Promise<{ affectedRows: number; insertId?: any }> {
    const sanitizedParams = params.map(p => (p === undefined ? null : p));
    const [result] = await this.pool.execute(sql, sanitizedParams);
    return {
      affectedRows: result.affectedRows,
      insertId: result.insertId
    };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

let dbInstance: DatabaseClient | null = null;

export async function getDatabase(): Promise<DatabaseClient> {
  if (dbInstance) return dbInstance;

  if (config.dbType === 'mysql') {
    try {
      const mysql = await import('mysql2/promise');
      const pool = mysql.createPool({
        host: config.dbHost,
        port: config.dbPort,
        user: config.dbUser,
        password: config.dbPassword,
        database: config.dbName,
        waitForConnections: true,
        connectionLimit: config.dbConnectionLimit,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0
      });

      // Test connection
      const connection = await pool.getConnection();
      connection.release();
      console.log(`[Database] Connected to MySQL database "${config.dbName}" on ${config.dbHost}:${config.dbPort}`);
      dbInstance = new MySQLAdapter(pool);
      return dbInstance;
    } catch (err: any) {
      console.warn(`[Database] Could not connect to MySQL (${err.message}). Falling back to local SQLite engine.`);
      dbInstance = new SQLiteAdapter(config.sqlitePath);
      return dbInstance;
    }
  }

  // SQLite mode
  const dbPath = config.sqlitePath;
  console.log(`[Database] Initializing SQLite database at "${dbPath}"`);
  dbInstance = new SQLiteAdapter(dbPath);
  return dbInstance;
}

export function setTestDatabase(testDb: DatabaseClient) {
  dbInstance = testDb;
}
