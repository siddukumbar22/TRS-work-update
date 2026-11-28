import { Request, Response, NextFunction } from 'express';
import { AdminService } from '../services/admin.service.js';
import { getDatabase } from '../config/database.js';

export class AdminController {
  static async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const data = await adminService.getDashboard(req.user!);
      return res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }

  static async checkIn(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const result = await adminService.checkIn(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async checkOut(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const result = await adminService.checkOut(req.user!);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async onDuty(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const result = await adminService.applyOnDuty(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async applyLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const result = await adminService.applyLeave(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async reviewReport(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const { action, feedback } = req.body || {};
      const reportId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await adminService.reviewReport(req.user!, reportId, action, feedback);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async reviewOnDuty(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const { action, feedback } = req.body || {};
      const onDutyId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await adminService.reviewOnDuty(req.user!, onDutyId, action, feedback);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async reviewLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const { action, feedback } = req.body || {};
      const leaveId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await adminService.reviewLeave(req.user!, leaveId, action, feedback);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async assignTask(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const result = await adminService.assignTask(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async createEmployee(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const result = await adminService.createEmployeeUser(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async resendEmployeeCredentials(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const adminService = new AdminService(db);
      const employeeId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await adminService.resendEmployeeCredentials(req.user!, employeeId);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
