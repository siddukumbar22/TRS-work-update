import { Request, Response, NextFunction } from 'express';
import { SuperAdminService } from '../services/superAdmin.service.js';
import { getDatabase } from '../config/database.js';

export class SuperAdminController {
  static async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const data = await superAdminService.getDashboard();
      return res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }

  static async createOrganization(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const result = await superAdminService.createOrganization(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async createAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const result = await superAdminService.createAdminUser(req.user!, req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async resendAdminCredentials(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const adminId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await superAdminService.resendAdminCredentials(req.user!, adminId);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async setAdminStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const adminId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status } = req.body || {};
      const result = await superAdminService.setAdminStatus(req.user!, adminId, status);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getAttendance(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const result = await superAdminService.getAllAttendance();
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getReports(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const result = await superAdminService.getAllReports();
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async reviewLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const { action, feedback } = req.body || {};
      const leaveId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const result = await superAdminService.reviewLeave(req.user!, leaveId, action, feedback);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getLeaves(req: Request, res: Response, next: NextFunction) {
    try {
      const db = await getDatabase();
      const superAdminService = new SuperAdminService(db);
      const result = await superAdminService.getAllLeaves();
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
