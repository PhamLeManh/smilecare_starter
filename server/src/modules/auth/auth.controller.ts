import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { sendSuccess, sendError } from '../../shared/response';

export class AuthController {
  // POST /api/auth/register-patient
  async registerPatient(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const result = await authService.registerPatient(req.body);
      return sendSuccess(res, result, 'Đăng ký tài khoản bệnh nhân thành công', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi đăng ký tài khoản', 400);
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
}

export const authController = new AuthController();
