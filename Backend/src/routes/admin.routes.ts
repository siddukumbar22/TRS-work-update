import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { createAuthMiddleware, requireRole } from '../middleware/auth.middleware.js';

const router = Router();
const auth = createAuthMiddleware();

// Admin routes accessible by ADMIN and SUPER_ADMIN
router.use(auth);
router.use(requireRole('ADMIN', 'SUPER_ADMIN'));

router.get('/dashboard', AdminController.getDashboard);
router.post('/attendance/check-in', AdminController.checkIn);
router.post('/attendance/check-out', AdminController.checkOut);
router.post('/attendance/on-duty', AdminController.onDuty);
router.post('/leave', AdminController.applyLeave);
router.post('/attendance/leave', AdminController.applyLeave);
router.post('/reports/:id/review', AdminController.reviewReport);
router.post('/on-duty/:id/review', AdminController.reviewOnDuty);
router.post('/leaves/:id/review', AdminController.reviewLeave);
router.post('/leave/:id/review', AdminController.reviewLeave);
router.post('/tasks', AdminController.assignTask);
router.post('/employees', AdminController.createEmployee);
router.post('/employees/:id/resend-credentials', AdminController.resendEmployeeCredentials);

export default router;
