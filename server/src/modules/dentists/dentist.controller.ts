import { Request, Response } from 'express';
import { dentistService } from './dentist.service';
import { sendSuccess, sendError } from '../../shared/response';

export class DentistController {
  // GET /api/dentists
  async listDentists(req: Request, res: Response): Promise<any> {
    try {
      const { page, limit, search, specialty } = req.query;
      const isAdmin = req.user?.role === 'ADMIN';
      const result = await dentistService.listDentists({
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
        search: search as string,
        specialty: specialty as string,
        isActive: isAdmin ? undefined : true,
      });
      return sendSuccess(res, result, 'Lấy danh sách bác sĩ thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // GET /api/dentists/me — Bác sĩ xem hồ sơ của mình
  async getMyProfile(req: Request, res: Response): Promise<any> {
    try {
      const result = await dentistService.getDentistByUserId(req.user!.id);
      return sendSuccess(res, result, 'Lấy hồ sơ bác sĩ thành công');
    } catch (err: any) {
      return sendError(res, err.message, 404);
    }
  }

  // GET /api/dentists/:id
  async getDentistById(req: Request, res: Response): Promise<any> {
    try {
      const result = await dentistService.getDentistById(parseInt(req.params.id));
      return sendSuccess(res, result, 'Lấy thông tin bác sĩ thành công');
    } catch (err: any) {
      return sendError(res, err.message, 404);
    }
  }

  // PATCH /api/dentists/me — Bác sĩ tự cập nhật hồ sơ
  async updateMyProfile(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await dentistService.getDentistByUserId(req.user!.id);
      const result = await dentistService.updateDentistProfile(dentist.id, req.body);
      return sendSuccess(res, result, 'Cập nhật hồ sơ bác sĩ thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // PATCH /api/dentists/:id — Admin cập nhật hồ sơ bác sĩ
  async updateDentist(req: Request, res: Response): Promise<any> {
    try {
      const result = await dentistService.updateDentistProfile(parseInt(req.params.id), req.body);
      return sendSuccess(res, result, 'Cập nhật hồ sơ bác sĩ thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // ─── LỊCH LÀM VIỆC ────────────────────────────────────────────────────────

  // GET /api/dentists/:id/schedules
  async getSchedules(req: Request, res: Response): Promise<any> {
    try {
      const result = await dentistService.getDentistSchedules(parseInt(req.params.id));
      return sendSuccess(res, result, 'Lấy lịch làm việc thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // PUT /api/dentists/me/schedules — Bác sĩ thiết lập lịch
  async upsertMySchedule(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await dentistService.getDentistByUserId(req.user!.id);
      const result = await dentistService.upsertSchedule(dentist.id, req.body);
      return sendSuccess(res, result, 'Cập nhật lịch làm việc thành công');
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // PUT /api/dentists/:id/schedules — Admin thiết lập lịch cho bác sĩ
  async upsertSchedule(req: Request, res: Response): Promise<any> {
    try {
      const result = await dentistService.upsertSchedule(parseInt(req.params.id), req.body);
      return sendSuccess(res, result, 'Cập nhật lịch làm việc thành công');
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // DELETE /api/dentists/me/schedules/:day — Bác sĩ tắt ca
  async deactivateMySchedule(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await dentistService.getDentistByUserId(req.user!.id);
      const result = await dentistService.deactivateSchedule(dentist.id, parseInt(req.params.day));
      return sendSuccess(res, result, 'Đã tắt ca làm việc');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // ─── NGHỈ PHÉP ────────────────────────────────────────────────────────────

  // POST /api/dentists/me/time-offs
  async requestTimeOff(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await dentistService.getDentistByUserId(req.user!.id);
      const result = await dentistService.requestTimeOff(dentist.id, req.body);
      return sendSuccess(res, result, 'Đã gửi đơn xin nghỉ phép', 201);
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // GET /api/dentists/me/time-offs
  async getMyTimeOffs(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await dentistService.getDentistByUserId(req.user!.id);
      const result = await dentistService.getTimeOffs(dentist.id, req.query.status as string);
      return sendSuccess(res, result, 'Lấy danh sách nghỉ phép thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // PATCH /api/dentists/time-offs/:id/approve — Admin duyệt nghỉ phép
  async approveTimeOff(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const { status, adminNote } = req.body;
      if (!['APPROVED', 'REJECTED'].includes(status)) {
        return sendError(res, 'status phải là APPROVED hoặc REJECTED', 400);
      }
      const result = await dentistService.approveTimeOff(parseInt(id), status, adminNote);
      return sendSuccess(res, result, 'Xử lý đơn nghỉ phép thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }

  // ─── LỊCH KHÁM ────────────────────────────────────────────────────────────

  // GET /api/dentists/me/appointments
  async getMyAppointments(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await dentistService.getDentistByUserId(req.user!.id);
      const today = new Date().toISOString().split('T')[0];
      const { dateFrom = today, dateTo, status, page, limit } = req.query;
      const dateToStr = dateTo as string || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

      const result = await dentistService.getDentistAppointments(dentist.id, {
        dateFrom: dateFrom as string,
        dateTo: dateToStr,
        status: status as string,
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      return sendSuccess(res, result, 'Lấy lịch khám thành công');
    } catch (err: any) {
      console.error('[DentistController.listDentists Error]:', err);
      return sendError(res, err.message, 500);
    }
  }
}

export const dentistController = new DentistController();
