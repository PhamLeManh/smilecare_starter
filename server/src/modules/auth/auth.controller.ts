import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { sendSuccess, sendError } from '../../shared/response';

export class AuthController {
  // POST /api/auth/register-patient
  async registerPatient(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const result = await authService.registerPatient(req.body);
      return sendSuccess(res, result, result.message, 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi đăng ký tài khoản', 400);
    }
  }

  // POST /api/auth/verify-otp (Public)
  async verifyOtp(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const { email, otp } = req.body;
      const result = await authService.verifyRegistrationOtp(email, otp);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Xác thực mã OTP thất bại', 400);
    }
  }

  // POST /api/auth/resend-otp (Public)
  async resendOtp(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const { email } = req.body;
      const result = await authService.resendRegistrationOtp(email);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi gửi lại mã OTP', 400);
    }
  }

  // POST /api/auth/login
  async login(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const { identifier, password } = req.body;
      const result = await authService.login(identifier, password);
      return sendSuccess(res, result, 'Đăng nhập thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Đăng nhập thất bại', 401);
    }
  }

  // POST /api/auth/invite-staff (ADMIN Only)
  async inviteStaff(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const result = await authService.inviteStaffOrDentist(req.body);
      return sendSuccess(
        res,
        result,
        `Tạo tài khoản và tạo liên kết kích hoạt thành công cho vai trò: ${req.body.role}`,
        201
      );
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi tạo lời mời tài khoản', 400);
    }
  }

  // POST /api/auth/activate (Public - Token based)
  async activate(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const { token, password } = req.body;
      const result = await authService.activateAccount(token, password);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi kích hoạt tài khoản', 400);
    }
  }

  // GET /api/auth/me (Protected)
  async getMe(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }
      const profile = await authService.getCurrentUserProfile(req.user.id);
      return sendSuccess(res, profile, 'Lấy thông tin tài khoản thành công');
    } catch (error: any) {
      const statusCode = error.message?.includes('không tồn tại') ? 401 : 400;
      return sendError(res, error.message || 'Không thể lấy thông tin người dùng', statusCode);
    }
  }
  // GET /api/auth/users (ADMIN Only)
  async listUsers(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const staff = await authService.listAllStaff();
      return sendSuccess(res, staff, 'Lấy danh sách nhân sự thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi lấy danh sách nhân sự', 400);
    }
  }

  // PUT /api/auth/users/:id (ADMIN Only)
  async updateUser(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) return sendError(res, 'Chưa đăng nhập', 401);
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID người dùng không hợp lệ', 400);
      const result = await authService.updateUser(targetId, req.user.id, req.body);
      return sendSuccess(res, result, 'Cập nhật thông tin nhân sự thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi cập nhật thông tin', 400);
    }
  }

  // PATCH /api/auth/users/:id/status (ADMIN Only)
  async updateUserStatus(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) return sendError(res, 'Chưa đăng nhập', 401);
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID người dùng không hợp lệ', 400);
      const { status } = req.body;
      if (status !== 'ACTIVE' && status !== 'SUSPENDED') {
        return sendError(res, 'Trạng thái không hợp lệ. Chỉ chấp nhận: ACTIVE hoặc SUSPENDED', 400);
      }
      const result = await authService.updateUserStatus(targetId, req.user.id, status);
      return sendSuccess(res, result, `Đã ${status === 'SUSPENDED' ? 'khóa' : 'mở khóa'} tài khoản thành công`);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi cập nhật trạng thái', 400);
    }
  }

  // DELETE /api/auth/users/:id (ADMIN Only)
  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) return sendError(res, 'Chưa đăng nhập', 401);
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID người dùng không hợp lệ', 400);
      const result = await authService.deleteUser(targetId, req.user.id);
      return sendSuccess(res, result, 'Đã xóa tài khoản thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi xóa tài khoản', 400);
    }
  }
}

export const authController = new AuthController();
