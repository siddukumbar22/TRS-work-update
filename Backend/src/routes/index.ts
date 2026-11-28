import { Router } from 'express';
import authRoutes from './auth.routes.js';
import employeeRoutes from './employee.routes.js';
import adminRoutes from './admin.routes.js';
import superAdminRoutes from './superAdmin.routes.js';
import userRoutes from './user.routes.js';
import { HealthController } from '../controllers/health.controller.js';
import { SuperAdminController } from '../controllers/superAdmin.controller.js';
import { AdminController } from '../controllers/admin.controller.js';
import { createAuthMiddleware, requireRole } from '../middleware/auth.middleware.js';

const router = Router();
const auth = createAuthMiddleware();

// Health check
router.get('/health', HealthController.check);
router.get('/api/health', HealthController.check);

// Direct top-level requirement endpoints
// POST /api/admins — Super Admin creates an Admin
router.post('/api/admins', auth, requireRole('SUPER_ADMIN'), SuperAdminController.createAdmin);
router.post('/admins', auth, requireRole('SUPER_ADMIN'), SuperAdminController.createAdmin);

// POST /api/employees — Admin creates an Employee
router.post('/api/employees', auth, requireRole('ADMIN', 'SUPER_ADMIN'), AdminController.createEmployee);
router.post('/employees', auth, requireRole('ADMIN', 'SUPER_ADMIN'), AdminController.createEmployee);

// User profile endpoints: GET /api/users/me, PATCH /api/users/me
router.use('/users', userRoutes);
router.use('/api/users', userRoutes);

// Standard endpoints
router.use('/auth', authRoutes);
router.use('/employee', employeeRoutes);
router.use('/admin', adminRoutes);
router.use('/super-admin', superAdminRoutes);

// /api aliases for direct clients
router.use('/api/auth', authRoutes);
router.use('/api/employee', employeeRoutes);
router.use('/api/admin', adminRoutes);
router.use('/api/super-admin', superAdminRoutes);

export default router;
