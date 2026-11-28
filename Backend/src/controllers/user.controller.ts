import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '../config/database.js';
import { UserRepository } from '../repositories/user.repository.js';
import { ApiError } from '../utils/errors.js';

export class UserController {
  static async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Authentication required.' });
      }

      const db = await getDatabase();
      const userRepo = new UserRepository(db);
      const user = await userRepo.findById(userId);

      if (!user) {
        return res.status(404).json({ message: 'User not found.' });
      }

      return res.status(200).json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          organization: user.organization,
          organizationId: user.organizationId,
          teamLead: user.teamLead,
          adminId: user.adminId,
          status: user.status,
          phone: user.phone,
          temporaryPassword: user.temporaryPassword,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateMe(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Authentication required.' });
      }

      const { name, phone } = req.body || {};
      const updates: { name?: string; phone?: string } = {};

      if (name !== undefined) {
        if (!name.trim()) throw ApiError.badRequest('Name cannot be empty.');
        updates.name = name.trim();
      }

      if (phone !== undefined) {
        updates.phone = phone.trim();
      }

      const db = await getDatabase();
      const userRepo = new UserRepository(db);
      const updated = await userRepo.update(userId, updates);

      if (!updated) {
        return res.status(404).json({ message: 'User not found.' });
      }

      return res.status(200).json({
        message: 'Profile updated successfully.',
        user: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          department: updated.department,
          organization: updated.organization,
          organizationId: updated.organizationId,
          teamLead: updated.teamLead,
          adminId: updated.adminId,
          status: updated.status,
          phone: updated.phone,
          temporaryPassword: updated.temporaryPassword,
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
}
