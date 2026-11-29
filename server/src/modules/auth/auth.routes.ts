import { Router } from 'express';
import { authController } from './auth.controller';
import { validateRequest } from '../../middlewares/validate.middleware';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';
import {
  registerPatientSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  inviteStaffSchema,
  activateAccountSchema,
  updateUserSchema,
} from './auth.validation';

const router = Router();

// 1. Đăng ký tài khoản bệnh nhân (Public - Gửi OTP về Gmail)
router.post(
  '/register-patient',
  validateRequest(registerPatientSchema),
  authController.registerPatient
);

// 1.1 Xác thực mã OTP gửi về Gmail (Public)
router.post(
  '/verify-otp',
  validateRequest(verifyOtpSchema),
  authController.verifyOtp
);

// 1.2 Gửi lại mã OTP về Gmail (Public)
router.post(
  '/resend-otp',
  validateRequest(resendOtpSchema),
  authController.resendOtp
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

// 6. Lấy danh sách tất cả nhân sự (Chỉ ADMIN)
router.get(
  '/users',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  authController.listUsers
);

// 7. Cập nhật thông tin nhân sự (Chỉ ADMIN)
router.put(
  '/users/:id',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validateRequest(updateUserSchema),
  authController.updateUser
);

// 8. Khóa / Mở khóa tài khoản nhân sự (Chỉ ADMIN)
router.patch(
  '/users/:id/status',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  authController.updateUserStatus
);

// 9. Xóa tài khoản nhân sự (Chỉ ADMIN)
router.delete(
  '/users/:id',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  authController.deleteUser
);

export default router;
