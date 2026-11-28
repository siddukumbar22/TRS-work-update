import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';
import { ApiError } from '../utils/errors.js';
import { UserRole } from '../types/index.js';
import { getDatabase } from '../config/database.js';

function extractSessionToken(req: Request): string | null {
  // 1. From cookie-parser
  if (req.cookies && req.cookies.workpulse_session) {
    return req.cookies.workpulse_session;
  }

  // 2. From raw Cookie header
  const rawCookie = req.headers.cookie;
  if (rawCookie) {
    const match = rawCookie.match(/(?:^|;\s*)workpulse_session=([^;]+)/);
    if (match) {
      return decodeURIComponent(match[1]);
    }
  }

  // 3. From Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  // 4. From custom header
  const customHeader = req.headers['x-session-token'];
  if (typeof customHeader === 'string') {
    return customHeader.trim();
  }

  return null;
}

export function createAuthMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = extractSessionToken(req);
      if (!token) {
        throw ApiError.unauthorized('Your session has expired. Please sign in again.');
      }

      const db = await getDatabase();
      const authService = new AuthService(db);
      const user = await authService.validateSession(token);

      if (!user) {
        throw ApiError.unauthorized('Your session has expired or is invalid. Please sign in again.');
      }

      req.user = user;
      req.sessionToken = token;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }

    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Access restricted to ${roles.join(' or ')} role.`));
    }

    next();
  };
}
