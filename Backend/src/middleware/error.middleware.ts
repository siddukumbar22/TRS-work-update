import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/errors.js';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      message: err.message,
      ...(err.details ? { details: err.details } : {})
    });
  }

  // Handle express body-parser JSON parse errors
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON payload received.' });
  }

  console.error('[Unhandled Error]', err);
  const status = typeof err.status === 'number' ? err.status : 500;
  const message = err.message || 'An unexpected internal server error occurred.';

  return res.status(status).json({ message });
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ message: `API endpoint "${req.method} ${req.path}" not found.` });
}
