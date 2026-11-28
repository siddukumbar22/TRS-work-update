import { Router } from 'express';
import { UserController } from '../controllers/user.controller.js';
import { createAuthMiddleware } from '../middleware/auth.middleware.js';

const router = Router();
const auth = createAuthMiddleware();

router.use(auth);

router.get('/me', UserController.getMe);
router.patch('/me', UserController.updateMe);

export default router;
