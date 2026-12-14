import { Request, Response } from 'express';
import { treatmentPlanService } from './treatment-plan.service';
import { sendSuccess, sendError } from '../../shared/response';

export class TreatmentPlanController {
  async getMyPlans(req: Request, res: Response): Promise<any> {
    try {
      const result = await treatmentPlanService.getMyPlans(req.user!.id);
      return sendSuccess(res, result, 'Lấy danh sách phác đồ điều trị thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  async listPlans(req: Request, res: Response): Promise<any> {
    try {
      const isAdminOrReception = req.user!.role === 'ADMIN' || req.user!.role === 'RECEPTIONIST';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      const { patientId, status, search } = req.query;

      if (req.user!.role === 'DENTIST' && !dentist && !patientId) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 404);
      }

      const result = await treatmentPlanService.listPlans(
        req.user!,
        isAdminOrReception ? null : dentist?.id || null,
        {
          patientId: patientId ? parseInt(patientId as string, 10) : undefined,
          status: status as string,
          search: search as string,
        }
      );
      return sendSuccess(res, result, 'Lấy danh sách phác đồ điều trị thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  async getPlanById(req: Request, res: Response): Promise<any> {
    try {
      const result = await treatmentPlanService.getPlanById(parseInt(req.params.id, 10), req.user);
      return sendSuccess(res, result, 'Lấy chi tiết phác đồ thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 404);
    }
  }

  async createPlan(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getDentistIdFromUser(req.user!.id, req.body.dentistId, isAdmin);
      const { patientId, encounterId, title, diagnosis, status, notes, sessions } = req.body;

      if (!patientId) return sendError(res, 'patientId là bắt buộc', 400);

      const result = await treatmentPlanService.createPlan({
        patientId: parseInt(patientId, 10),
        dentistId: dentist.id,
        encounterId: encounterId ? parseInt(encounterId, 10) : null,
        title,
        diagnosis,
        status,
        notes,
        sessions,
      });
      return sendSuccess(res, result, 'Đã lập phác đồ điều trị nhiều buổi thành công', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  async updatePlan(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);

      const result = await treatmentPlanService.updatePlan(
        parseInt(req.params.id, 10),
        dentist?.id || null,
        isAdmin,
        req.body
      );
      return sendSuccess(res, result, 'Đã cập nhật phác đồ điều trị');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  async addSession(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);

      const result = await treatmentPlanService.addSession(
        parseInt(req.params.id, 10),
        dentist?.id || null,
        isAdmin,
        req.body
      );
      return sendSuccess(res, result, 'Đã thêm buổi điều trị mới vào phác đồ', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  async updateSession(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);

      const result = await treatmentPlanService.updateSession(
        parseInt(req.params.id, 10),
        parseInt(req.params.sessionId, 10),
        dentist?.id || null,
        isAdmin,
        req.body
      );
      return sendSuccess(res, result, 'Đã cập nhật buổi điều trị');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  async deleteSession(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);

      const result = await treatmentPlanService.deleteSession(
        parseInt(req.params.id, 10),
        parseInt(req.params.sessionId, 10),
        dentist?.id || null,
        isAdmin
      );
      return sendSuccess(res, result, 'Đã xóa buổi điều trị');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  async scheduleSessionAppointment(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      const { appointmentDate, startTime, serviceId, notes } = req.body;
      if (!appointmentDate || !startTime) {
        return sendError(res, 'appointmentDate và startTime là bắt buộc', 400);
      }

      const result = await treatmentPlanService.scheduleAppointmentForSession(
        parseInt(req.params.id, 10),
        parseInt(req.params.sessionId, 10),
        req.user!,
        dentist?.id || null,
        { appointmentDate, startTime, serviceId, notes }
      );
      return sendSuccess(res, result, 'Đã đặt lịch hẹn cho buổi điều trị thành công', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  private async getOptionalDentistIdFromUser(userId: number) {
    const { pool } = await import('../../database/db');
    const [rows] = await pool.execute<any[]>('SELECT id FROM dentists WHERE user_id = ? LIMIT 1', [
      userId,
    ]);
    return rows.length > 0 ? rows[0] : null;
  }

  private async getDentistIdFromUser(
    userId: number,
    requestedDentistId?: number,
    allowAdminFallback = false
  ) {
    const own = await this.getOptionalDentistIdFromUser(userId);
    if (own) return own;

    if (allowAdminFallback) {
      const { pool } = await import('../../database/db');
      if (requestedDentistId) {
        const [reqRows] = await pool.execute<any[]>(
          'SELECT id FROM dentists WHERE id = ? LIMIT 1',
          [requestedDentistId]
        );
        if (reqRows.length > 0) return reqRows[0];
      }
      const [anyRows] = await pool.execute<any[]>(
        'SELECT id FROM dentists WHERE is_active = 1 ORDER BY id ASC LIMIT 1'
      );
      if (anyRows.length > 0) return anyRows[0];
    }

    throw new Error('Không tìm thấy hồ sơ bác sĩ');
  }
}

export const treatmentPlanController = new TreatmentPlanController();
