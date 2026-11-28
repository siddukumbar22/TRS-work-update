import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';
import { getDatabase } from '../config/database.js';
import { config } from '../config/env.js';

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, rememberMe, role } = req.body || {};
      const db = await getDatabase();
      const authService = new AuthService(db);

      const result = await authService.login(email, password, rememberMe === true, role);

      // Set HttpOnly, SameSite=Lax cookie
      const maxAgeMs = (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000;
      res.cookie('workpulse_session', result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.cookieSecure,
        path: '/',
        maxAge: maxAgeMs
      });

      return res.status(200).json({
        user: result.user,
        token: result.token,
        mustChangePassword: result.mustChangePassword
      });
    } catch (err) {
      next(err);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.sessionToken;
      if (token) {
        const db = await getDatabase();
        const authService = new AuthService(db);
        await authService.logout(token);
      }

      res.clearCookie('workpulse_session', { path: '/' });
      return res.status(200).json({ message: 'Signed out successfully.' });
    } catch (err) {
      next(err);
    }
  }

  static async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { currentPassword, newPassword } = req.body || {};
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
      }

      const db = await getDatabase();
      const authService = new AuthService(db);
      await authService.changePassword(userId, currentPassword, newPassword);

      return res.status(200).json({ message: 'Password updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
}
