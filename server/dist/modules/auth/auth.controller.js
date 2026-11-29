"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = exports.AuthController = void 0;
const auth_service_1 = require("./auth.service");
const response_1 = require("../../shared/response");
class AuthController {
    // POST /api/auth/register-patient
    async registerPatient(req, res, next) {
        try {
            const result = await auth_service_1.authService.registerPatient(req.body);
            return (0, response_1.sendSuccess)(res, result, result.message, 201);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi đăng ký tài khoản', 400);
        }
    }
    // POST /api/auth/verify-otp (Public)
    async verifyOtp(req, res, next) {
        try {
            const { email, otp } = req.body;
            const result = await auth_service_1.authService.verifyRegistrationOtp(email, otp);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Xác thực mã OTP thất bại', 400);
        }
    }
    // POST /api/auth/resend-otp (Public)
    async resendOtp(req, res, next) {
        try {
            const { email } = req.body;
            const result = await auth_service_1.authService.resendRegistrationOtp(email);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi gửi lại mã OTP', 400);
        }
    }
    // POST /api/auth/login
    async login(req, res, next) {
        try {
            const { identifier, password } = req.body;
            const result = await auth_service_1.authService.login(identifier, password);
            return (0, response_1.sendSuccess)(res, result, 'Đăng nhập thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Đăng nhập thất bại', 401);
        }
    }
    // POST /api/auth/invite-staff (ADMIN Only)
    async inviteStaff(req, res, next) {
        try {
            const result = await auth_service_1.authService.inviteStaffOrDentist(req.body);
            return (0, response_1.sendSuccess)(res, result, `Tạo tài khoản và tạo liên kết kích hoạt thành công cho vai trò: ${req.body.role}`, 201);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi tạo lời mời tài khoản', 400);
        }
    }
    // POST /api/auth/activate (Public - Token based)
    async activate(req, res, next) {
        try {
            const { token, password } = req.body;
            const result = await auth_service_1.authService.activateAccount(token, password);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi kích hoạt tài khoản', 400);
        }
    }
    // GET /api/auth/me (Protected)
    async getMe(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const profile = await auth_service_1.authService.getCurrentUserProfile(req.user.id);
            return (0, response_1.sendSuccess)(res, profile, 'Lấy thông tin tài khoản thành công');
        }
        catch (error) {
            const statusCode = error.message?.includes('không tồn tại') ? 401 : 400;
            return (0, response_1.sendError)(res, error.message || 'Không thể lấy thông tin người dùng', statusCode);
        }
    }
    // GET /api/auth/users (ADMIN Only)
    async listUsers(req, res, next) {
        try {
            const staff = await auth_service_1.authService.listAllStaff();
            return (0, response_1.sendSuccess)(res, staff, 'Lấy danh sách nhân sự thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi lấy danh sách nhân sự', 400);
        }
    }
    // PUT /api/auth/users/:id (ADMIN Only)
    async updateUser(req, res, next) {
        try {
            if (!req.user)
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            const targetId = parseInt(req.params.id, 10);
            if (isNaN(targetId))
                return (0, response_1.sendError)(res, 'ID người dùng không hợp lệ', 400);
            const result = await auth_service_1.authService.updateUser(targetId, req.user.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật thông tin nhân sự thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi cập nhật thông tin', 400);
        }
    }
    // PATCH /api/auth/users/:id/status (ADMIN Only)
    async updateUserStatus(req, res, next) {
        try {
            if (!req.user)
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            const targetId = parseInt(req.params.id, 10);
            if (isNaN(targetId))
                return (0, response_1.sendError)(res, 'ID người dùng không hợp lệ', 400);
            const { status } = req.body;
            if (status !== 'ACTIVE' && status !== 'SUSPENDED') {
                return (0, response_1.sendError)(res, 'Trạng thái không hợp lệ. Chỉ chấp nhận: ACTIVE hoặc SUSPENDED', 400);
            }
            const result = await auth_service_1.authService.updateUserStatus(targetId, req.user.id, status);
            return (0, response_1.sendSuccess)(res, result, `Đã ${status === 'SUSPENDED' ? 'khóa' : 'mở khóa'} tài khoản thành công`);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi cập nhật trạng thái', 400);
        }
    }
    // DELETE /api/auth/users/:id (ADMIN Only)
    async deleteUser(req, res, next) {
        try {
            if (!req.user)
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            const targetId = parseInt(req.params.id, 10);
            if (isNaN(targetId))
                return (0, response_1.sendError)(res, 'ID người dùng không hợp lệ', 400);
            const result = await auth_service_1.authService.deleteUser(targetId, req.user.id);
            return (0, response_1.sendSuccess)(res, result, 'Đã xóa tài khoản thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi xóa tài khoản', 400);
        }
    }
}
exports.AuthController = AuthController;
exports.authController = new AuthController();
