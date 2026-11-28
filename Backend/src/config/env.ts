import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  sessionSecret: process.env.SESSION_SECRET || 'trs-workpulse-secure-session-key-dev-2026',
  sessionMaxAgeDays: parseInt(process.env.SESSION_MAX_AGE_DAYS || '30', 10),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',

  // Database settings
  dbType: (process.env.DB_TYPE || 'sqlite').toLowerCase() as 'mysql' | 'sqlite',
  dbHost: process.env.DB_HOST || '127.0.0.1',
  dbPort: parseInt(process.env.DB_PORT || '3306', 10),
  dbUser: process.env.DB_USER || 'root',
  dbPassword: process.env.DB_PASSWORD || '',
  dbName: process.env.DB_NAME || 'workpulse_db',
  dbConnectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  sqlitePath: process.env.SQLITE_DB_PATH || path.resolve(process.cwd(), 'data/workpulse.db'),

  // Email / SMTP Settings
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || '"WorkPulse Security" <noreply@trs-work-updates.com>'
};
