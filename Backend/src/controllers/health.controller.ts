import { Request, Response } from 'express';
import { getDatabase } from '../config/database.js';

export class HealthController {
  static async check(req: Request, res: Response) {
    try {
      const db = await getDatabase();
      const test = await db.queryOne('SELECT 1 as alive');
      const isAlive = Boolean(test && (test.alive === 1 || test.alive === '1'));

      return res.status(200).json({
        status: 'ok',
        database: isAlive ? 'connected' : 'disconnected',
        databaseEngine: db.type,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      return res.status(503).json({
        status: 'error',
        database: 'unreachable',
        error: err.message,
        timestamp: new Date().toISOString()
      });
    }
  }
}
