import { Router } from 'express';
import { authController } from './auth.controller';
import { validateRequest } from '../../middlewares/validate.middleware';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';
import {
  registerPatientSchema,
  loginSchema,
  inviteStaffSchema,
  activateAccountSchema,
} from './auth.validation';

const router = Router();

// 1. Đăng ký tài khoản bệnh nhân (Public)
router.post(
  '/register-patient',
  validateRequest(registerPatientSchema),
  authController.registerPatient
);

// 2. Đăng nhập chung cho cả 4 phân hệ (Public)
router.post(
  '/login',
  validateRequest(loginSchema),
  authController.login
);

// 3. Kích hoạt tài khoản dành cho Bác sĩ / Lễ tân qua Token (Public)
router.post(
  '/activate',
  validateRequest(activateAccountSchema),
  authController.activate
);

// 4. Quản trị viên mời Bác sĩ / Lễ tân / Quản trị viên mới (Chỉ ADMIN)
router.post(
  '/invite-staff',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validateRequest(inviteStaffSchema),
  authController.inviteStaff
);

// 5. Lấy thông tin tài khoản hiện tại (Protected - Bất kỳ ai đã đăng nhập)
router.get(
  '/me',
  authenticateJWT,
  authController.getMe
);

export default router;
