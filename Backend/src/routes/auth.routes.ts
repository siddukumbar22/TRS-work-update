import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { createAuthMiddleware } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();
const auth = createAuthMiddleware();

router.post('/login', authLimiter, AuthController.login);
router.post('/logout', auth, AuthController.logout);
router.post('/change-password', auth, AuthController.changePassword);

export default router;
