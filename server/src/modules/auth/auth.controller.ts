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
      console.error('[AuthController.registerPatient Error]:', error?.message || error);
      return sendError(res, error.message || 'Lỗi khi đăng ký tài khoản', error.statusCode || 400);
    }
  }

  // POST /api/auth/verify-otp (Public)
  async verifyOtp(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const { email, otp } = req.body;
      const result = await authService.verifyRegistrationOtp(email, otp);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      console.error('[AuthController.verifyOtp Error]:', error?.message || error);
      return sendError(res, error.message || 'Xác thực mã OTP thất bại', error.statusCode || 400);
    }
  }

  // POST /api/auth/resend-otp (Public)
  async resendOtp(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const { email } = req.body;
      const result = await authService.resendRegistrationOtp(email);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      console.error('[AuthController.resendOtp Error]:', error?.message || error);
      return sendError(res, error.message || 'Lỗi khi gửi lại mã OTP', error.statusCode || 400);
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
      const message = result.emailSent
        ? `Tạo tài khoản và đã gửi liên kết kích hoạt tới Gmail ${result.email}`
        : `Tạo tài khoản thành công cho vai trò ${req.body.role} (chưa gửi được qua SMTP, vui lòng dùng link kích hoạt)`;
      return sendSuccess(res, result, message, 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi tạo lời mời tài khoản', 400);
    }
  }

  // POST /api/auth/users/:id/resend-activation (ADMIN Only)
  async resendStaffActivation(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID người dùng không hợp lệ', 400);
      const result = await authService.resendStaffActivation(targetId);
      const message = result.emailSent
        ? `Đã gửi lại liên kết kích hoạt tới Gmail ${result.email}`
        : `Đã tạo liên kết kích hoạt mới nhưng chưa gửi được qua SMTP`;
      return sendSuccess(res, result, message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi gửi lại liên kết kích hoạt', 400);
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

  // GET /api/auth/patients (ADMIN Only)
  async listPatients(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const patients = await authService.listPatientAccounts(search, status);
      return sendSuccess(res, patients, 'Lấy danh sách tài khoản bệnh nhân thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi lấy danh sách tài khoản bệnh nhân', 400);
    }
  }

  // POST /api/auth/patients (ADMIN Only)
  async createPatient(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const result = await authService.createPatientAccount(req.body);
      return sendSuccess(res, result, 'Tạo tài khoản bệnh nhân thành công', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi tạo tài khoản bệnh nhân', 400);
    }
  }

  // PUT /api/auth/patients/:id (ADMIN Only)
  async updatePatient(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID tài khoản không hợp lệ', 400);
      const result = await authService.updatePatientAccount(targetId, req.body);
      return sendSuccess(res, result, 'Cập nhật thông tin tài khoản bệnh nhân thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi cập nhật tài khoản bệnh nhân', 400);
    }
  }

  // PATCH /api/auth/patients/:id/status (ADMIN Only)
  async updatePatientStatus(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID tài khoản không hợp lệ', 400);
      const { status } = req.body;
      const result = await authService.updatePatientAccountStatus(targetId, status);
      const msg =
        status === 'SUSPENDED'
          ? 'Đã khóa tài khoản bệnh nhân thành công'
          : 'Đã kích hoạt / mở khóa tài khoản bệnh nhân thành công';
      return sendSuccess(res, result, msg);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi cập nhật trạng thái tài khoản bệnh nhân', 400);
    }
  }

  // PATCH /api/auth/patients/:id/reset-password (ADMIN Only)
  async resetPatientPassword(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID tài khoản không hợp lệ', 400);
      const result = await authService.resetPatientPassword(targetId, req.body.password);
      return sendSuccess(res, result, 'Đặt lại mật khẩu cho bệnh nhân thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi đặt lại mật khẩu', 400);
    }
  }

  // DELETE /api/auth/patients/:id (ADMIN Only)
  async deletePatient(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const targetId = parseInt(req.params.id, 10);
      if (isNaN(targetId)) return sendError(res, 'ID tài khoản không hợp lệ', 400);
      const result = await authService.deletePatientAccount(targetId);
      const msg = result.preservedClinicalRecord
        ? 'Đã xóa tài khoản đăng nhập (giữ lại hồ sơ khám bệnh liên quan)'
        : 'Đã xóa tài khoản bệnh nhân thành công';
      return sendSuccess(res, result, msg);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi xóa tài khoản bệnh nhân', 400);
    }
  }

  // PUT /api/auth/me (Protected)
  async updateMe(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) return sendError(res, 'Chưa đăng nhập', 401);
      const profile = await authService.updateMyProfile(req.user.id, req.body);
      return sendSuccess(res, profile, 'Cập nhật thông tin cá nhân thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi cập nhật thông tin cá nhân', 400);
    }
  }

  // POST /api/auth/me/avatar (Protected)
  async uploadMyAvatar(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) return sendError(res, 'Chưa đăng nhập', 401);
      const profile = await authService.uploadMyAvatar(req.user.id, req.body.imageBase64);
      return sendSuccess(res, profile, 'Cập nhật ảnh đại diện thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi tải lên ảnh đại diện', 400);
    }
  }

  // PATCH /api/auth/change-password (Protected)
  async changePassword(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) return sendError(res, 'Chưa đăng nhập', 401);
      const { currentPassword, newPassword } = req.body;
      const result = await authService.changePassword(req.user.id, currentPassword, newPassword);
      return sendSuccess(res, result, 'Đổi mật khẩu thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi đổi mật khẩu', 400);
    }
  }
}

export const authController = new AuthController();
