import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller.js';
import { createAuthMiddleware, requireRole } from '../middleware/auth.middleware.js';

const router = Router();
const auth = createAuthMiddleware();

// Employee routes accessible by EMPLOYEE, ADMIN, and SUPER_ADMIN
router.use(auth);
router.use(requireRole('EMPLOYEE', 'ADMIN', 'SUPER_ADMIN'));

router.get('/dashboard', EmployeeController.getDashboard);
router.post('/attendance/check-in', EmployeeController.checkIn);
router.post('/attendance/check-out', EmployeeController.checkOut);
router.post('/attendance/on-duty', EmployeeController.onDuty);
router.post('/leave', EmployeeController.applyLeave);
router.post('/attendance/leave', EmployeeController.applyLeave);
router.post('/reports', EmployeeController.createReport);
router.patch('/reports/:id', EmployeeController.updateReport);
router.patch('/profile', EmployeeController.updateProfile);
router.post('/change-password', EmployeeController.changePassword);

export default router;
