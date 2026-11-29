"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const auth_validation_1 = require("./auth.validation");
const router = (0, express_1.Router)();
// 1. Đăng ký tài khoản bệnh nhân (Public - Gửi OTP về Gmail)
router.post('/register-patient', (0, validate_middleware_1.validateRequest)(auth_validation_1.registerPatientSchema), auth_controller_1.authController.registerPatient);
// 1.1 Xác thực mã OTP gửi về Gmail (Public)
router.post('/verify-otp', (0, validate_middleware_1.validateRequest)(auth_validation_1.verifyOtpSchema), auth_controller_1.authController.verifyOtp);
// 1.2 Gửi lại mã OTP về Gmail (Public)
router.post('/resend-otp', (0, validate_middleware_1.validateRequest)(auth_validation_1.resendOtpSchema), auth_controller_1.authController.resendOtp);
// 2. Đăng nhập chung cho cả 4 phân hệ (Public)
router.post('/login', (0, validate_middleware_1.validateRequest)(auth_validation_1.loginSchema), auth_controller_1.authController.login);
// 3. Kích hoạt tài khoản dành cho Bác sĩ / Lễ tân qua Token (Public)
router.post('/activate', (0, validate_middleware_1.validateRequest)(auth_validation_1.activateAccountSchema), auth_controller_1.authController.activate);
// 4. Quản trị viên mời Bác sĩ / Lễ tân / Quản trị viên mới (Chỉ ADMIN)
router.post('/invite-staff', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (0, validate_middleware_1.validateRequest)(auth_validation_1.inviteStaffSchema), auth_controller_1.authController.inviteStaff);
// 5. Lấy thông tin tài khoản hiện tại (Protected - Bất kỳ ai đã đăng nhập)
router.get('/me', auth_middleware_1.authenticateJWT, auth_controller_1.authController.getMe);
// 6. Lấy danh sách tất cả nhân sự (Chỉ ADMIN)
router.get('/users', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), auth_controller_1.authController.listUsers);
// 7. Cập nhật thông tin nhân sự (Chỉ ADMIN)
router.put('/users/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (0, validate_middleware_1.validateRequest)(auth_validation_1.updateUserSchema), auth_controller_1.authController.updateUser);
// 8. Khóa / Mở khóa tài khoản nhân sự (Chỉ ADMIN)
router.patch('/users/:id/status', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), auth_controller_1.authController.updateUserStatus);
// 9. Xóa tài khoản nhân sự (Chỉ ADMIN)
router.delete('/users/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), auth_controller_1.authController.deleteUser);
exports.default = router;
