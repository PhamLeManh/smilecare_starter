import { Request, Response } from 'express';
import { encounterService } from './encounter.service';
import { sendSuccess, sendError } from '../../shared/response';

export class EncounterController {
  // POST /api/encounters — Bác sĩ bắt đầu phiên khám
  async createEncounter(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await this.getDentistIdFromUser(req.user!.id);
      const { appointmentId, patientId, chiefComplaint, vitalSigns } = req.body;
      if (!appointmentId || !patientId) {
        return sendError(res, 'appointmentId và patientId là bắt buộc', 400);
      }
      const result = await encounterService.createEncounter({
        appointmentId: parseInt(appointmentId),
        dentistId: dentist.id,
        patientId: parseInt(patientId),
        chiefComplaint,
        vitalSigns,
      });
      return sendSuccess(res, result, 'Đã bắt đầu phiên khám', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // GET /api/encounters/:id — Chi tiết phiên khám
  async getEncounterById(req: Request, res: Response): Promise<any> {
    try {
      const result = await encounterService.getEncounterById(parseInt(req.params.id));
      return sendSuccess(res, result, 'Lấy thông tin phiên khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, 404);
    }
  }

  // PATCH /api/encounters/:id — Cập nhật phiên khám
  async updateEncounter(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await this.getDentistIdFromUser(req.user!.id);
      const result = await encounterService.updateEncounter(
        parseInt(req.params.id),
        dentist.id,
        req.body
      );
      return sendSuccess(res, result, 'Cập nhật phiên khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // POST /api/encounters/:id/complete — Kết thúc phiên khám
  async completeEncounter(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await this.getDentistIdFromUser(req.user!.id);
      const { diagnosis, clinicalNotes, nextAppointmentNote } = req.body;
      if (!diagnosis) {
        return sendError(res, 'Chẩn đoán (diagnosis) là bắt buộc khi kết thúc phiên khám', 400);
      }
      const result = await encounterService.completeEncounter(
        parseInt(req.params.id),
        dentist.id,
        { diagnosis, clinicalNotes, nextAppointmentNote }
      );
      return sendSuccess(res, result, 'Đã kết thúc phiên khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // POST /api/encounters/:id/treatments — Thêm điều trị
  async addTreatment(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await this.getDentistIdFromUser(req.user!.id);
      const { procedureName, unitPrice } = req.body;
      if (!procedureName || unitPrice === undefined) {
        return sendError(res, 'procedureName và unitPrice là bắt buộc', 400);
      }
      const result = await encounterService.addTreatment(
        parseInt(req.params.id),
        dentist.id,
        req.body
      );
      return sendSuccess(res, result, 'Đã thêm điều trị vào phiên khám', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // PATCH /api/treatments/:id/status — Cập nhật trạng thái điều trị
  async updateTreatmentStatus(req: Request, res: Response): Promise<any> {
    try {
      const { status, note } = req.body;
      const validStatuses = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
      if (!status || !validStatuses.includes(status)) {
        return sendError(res, `status phải là một trong: ${validStatuses.join(', ')}`, 400);
      }
      const result = await encounterService.updateTreatmentStatus(parseInt(req.params.id), status, note);
      return sendSuccess(res, result, 'Cập nhật trạng thái điều trị thành công');
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // POST /api/encounters/:id/prescriptions — Thêm đơn thuốc
  async addPrescription(req: Request, res: Response): Promise<any> {
    try {
      const dentist = await this.getDentistIdFromUser(req.user!.id);
      const { medicationName, dosage, frequency, duration } = req.body;
      if (!medicationName || !dosage || !frequency || !duration) {
        return sendError(res, 'Thiếu thông tin đơn thuốc bắt buộc', 400);
      }
      const result = await encounterService.addPrescription(
        parseInt(req.params.id),
        dentist.id,
        req.body
      );
      return sendSuccess(res, result, 'Đã thêm đơn thuốc', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // GET /api/patients/:patientId/encounters — Lịch sử phiên khám của bệnh nhân
  async getEncountersByPatient(req: Request, res: Response): Promise<any> {
    try {
      const { patientId } = req.params;
      const { page, limit } = req.query;
      const result = await encounterService.getEncountersByPatient(parseInt(patientId), {
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      return sendSuccess(res, result, 'Lấy lịch sử phiên khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }

  // Helper: Lấy dentistId từ userId
  private async getDentistIdFromUser(userId: number) {
    const { pool } = await import('../../database/db');
    const [rows] = await pool.execute<any[]>(
      'SELECT id FROM dentists WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (rows.length === 0) throw new Error('Không tìm thấy hồ sơ bác sĩ');
    return rows[0];
  }
}

export const encounterController = new EncounterController();
