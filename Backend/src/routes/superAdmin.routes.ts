import { Router } from 'express';
import { SuperAdminController } from '../controllers/superAdmin.controller.js';
import { createAuthMiddleware, requireRole } from '../middleware/auth.middleware.js';

const router = Router();
const auth = createAuthMiddleware();

// Super Admin routes accessible only by SUPER_ADMIN
router.use(auth);
router.use(requireRole('SUPER_ADMIN'));

router.get('/dashboard', SuperAdminController.getDashboard);
router.post('/organizations', SuperAdminController.createOrganization);
router.post('/admins', SuperAdminController.createAdmin);
router.post('/admins/:id/resend-credentials', SuperAdminController.resendAdminCredentials);
router.patch('/admins/:id/status', SuperAdminController.setAdminStatus);
router.get('/attendance', SuperAdminController.getAttendance);
router.get('/reports', SuperAdminController.getReports);
router.get('/leaves', SuperAdminController.getLeaves);
router.post('/leaves/:id/review', SuperAdminController.reviewLeave);
router.post('/leave/:id/review', SuperAdminController.reviewLeave);

export default router;
