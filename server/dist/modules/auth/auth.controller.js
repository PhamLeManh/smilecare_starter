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
            return (0, response_1.sendSuccess)(res, result, 'Đăng ký tài khoản bệnh nhân thành công', 201);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi đăng ký tài khoản', 400);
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
}
exports.AuthController = AuthController;
exports.authController = new AuthController();
