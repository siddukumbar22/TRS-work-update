import { Request, Response, NextFunction } from 'express';
import { EmployeeService } from '../services/employee.service.js';
import { getDatabase } from '../config/database.js';

export class EmployeeController {
  static async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const data = await empService.getDashboard(req.user!);
      return res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }

  static async checkIn(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const result = await empService.checkIn(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async checkOut(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const result = await empService.checkOut(req.user!);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async onDuty(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const result = await empService.applyOnDuty(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async applyLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const result = await empService.applyLeave(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async createReport(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const submit = req.body?.action !== 'draft';
      const result = await empService.saveReport(req.user!, req.body || {}, submit);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async updateReport(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const submit = req.body?.action !== 'draft';
      const reportId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await empService.saveReport(req.user!, { ...req.body, id: reportId }, submit);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const result = await empService.updateProfile(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const empService = new EmployeeService(db);
      const result = await empService.changePassword(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
