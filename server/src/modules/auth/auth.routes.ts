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
  createPatientAccountSchema,
  updatePatientAccountSchema,
  updateAccountStatusSchema,
  resetPatientPasswordSchema,
  updateMyProfileSchema,
  uploadAvatarSchema,
  changePasswordSchema,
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

// 4.1 Gửi lại email kích hoạt cho nhân sự đang chờ kích hoạt (Chỉ ADMIN)
router.post(
  '/users/:id/resend-activation',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  authController.resendStaffActivation
);

// 5. Lấy thông tin tài khoản hiện tại (Protected - Bất kỳ ai đã đăng nhập)
router.get(
  '/me',
  authenticateJWT,
  authController.getMe
);

// 5.1 Cập nhật thông tin cá nhân (/me)
router.put(
  '/me',
  authenticateJWT,
  validateRequest(updateMyProfileSchema),
  authController.updateMe
);

// 5.2 Tải lên ảnh đại diện (/me/avatar)
router.post(
  '/me/avatar',
  authenticateJWT,
  validateRequest(uploadAvatarSchema),
  authController.uploadMyAvatar
);

// 5.3 Đổi mật khẩu tài khoản hiện tại
router.patch(
  '/change-password',
  authenticateJWT,
  validateRequest(changePasswordSchema),
  authController.changePassword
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

// 10. Quản lý tài khoản bệnh nhân (Chỉ ADMIN)
router.get(
  '/patients',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  authController.listPatients
);

router.post(
  '/patients',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validateRequest(createPatientAccountSchema),
  authController.createPatient
);

router.put(
  '/patients/:id',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validateRequest(updatePatientAccountSchema),
  authController.updatePatient
);

router.patch(
  '/patients/:id/status',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validateRequest(updateAccountStatusSchema),
  authController.updatePatientStatus
);

router.patch(
  '/patients/:id/reset-password',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validateRequest(resetPatientPasswordSchema),
  authController.resetPatientPassword
);

router.delete(
  '/patients/:id',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  authController.deletePatient
);

export default router;
