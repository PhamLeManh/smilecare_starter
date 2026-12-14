import { Request, Response, NextFunction } from 'express';
import { appointmentService } from './appointment.service';
import { sendSuccess, sendError } from '../../shared/response';

export class AppointmentController {
  // GET /api/appointments/available-slots?dentistId=X&date=YYYY-MM-DD&serviceId=Y
  async getAvailableSlots(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const dentistId = parseInt(req.query.dentistId as string, 10);
      const date = req.query.date as string;
      const serviceId = req.query.serviceId ? parseInt(req.query.serviceId as string, 10) : undefined;

      if (!dentistId || !date) {
        return sendError(res, 'Vui lòng cung cấp dentistId và date', 400);
      }

      const slots = await appointmentService.getAvailableSlots(dentistId, date, serviceId);
      return sendSuccess(res, slots, 'Lấy danh sách khung giờ trống thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi tính toán khung giờ trống', 400);
    }
  }

  // POST /api/appointments
  async book(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }

      const result = await appointmentService.bookAppointment(req.user, req.body);
      return sendSuccess(res, result, result.message, 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Không thể đặt lịch hẹn', 400);
    }
  }

  // GET /api/appointments
  async list(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }

      const filters = {
        date: req.query.date as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        dentistId: req.query.dentistId ? parseInt(req.query.dentistId as string, 10) : undefined,
        status: req.query.status as string,
        search: req.query.search as string,
      };

      const appointments = await appointmentService.getAppointments(req.user, filters);
      return sendSuccess(res, appointments, 'Lấy danh sách lịch hẹn thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi lấy danh sách lịch hẹn', 400);
    }
  }

  // GET /api/appointments/:id
  async getById(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }

      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        return sendError(res, 'ID lịch hẹn không hợp lệ', 400);
      }

      const appointment = await appointmentService.getAppointmentById(id, req.user);
      return sendSuccess(res, appointment, 'Lấy chi tiết lịch hẹn thành công');
    } catch (error: any) {
      const statusCode = error.message?.includes('không có quyền')
        ? 403
        : error.message?.includes('không tồn tại')
        ? 404
        : 400;
      return sendError(res, error.message || 'Lỗi khi lấy chi tiết lịch hẹn', statusCode);
    }
  }

  // PATCH /api/appointments/:id/status
  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }

      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        return sendError(res, 'ID lịch hẹn không hợp lệ', 400);
      }

      const { status, reason } = req.body;
      const result = await appointmentService.updateStatus(id, status, req.user, reason);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      const statusCode = error.message?.includes('không có quyền')
        ? 403
        : error.message?.includes('không tồn tại')
        ? 404
        : 400;
      return sendError(res, error.message || 'Lỗi khi cập nhật trạng thái lịch hẹn', statusCode);
    }
  }

  // PUT /api/appointments/:id/reschedule
  async reschedule(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }

      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        return sendError(res, 'ID lịch hẹn không hợp lệ', 400);
      }

      const result = await appointmentService.reschedule(id, req.user, req.body);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      const statusCode = error.message?.includes('không có quyền')
        ? 403
        : error.message?.includes('không tồn tại')
        ? 404
        : 400;
      return sendError(res, error.message || 'Lỗi khi dời lịch hẹn', statusCode);
    }
  }
}

export const appointmentController = new AppointmentController();
