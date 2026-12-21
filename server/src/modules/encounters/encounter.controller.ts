import { Request, Response } from 'express';
import { encounterService } from './encounter.service';
import { sendSuccess, sendError } from '../../shared/response';

export class EncounterController {
  // POST /api/encounters — Bác sĩ/Admin bắt đầu phiên khám
  async createEncounter(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getDentistIdFromUser(req.user!.id, req.body.dentistId, isAdmin);
      const {
        appointmentId,
        patientId,
        chiefComplaint,
        vitalSigns,
        diagnosis,
        treatmentPlan,
        clinicalNotes,
        nextAppointmentNote,
      } = req.body;

      if (!patientId) {
        return sendError(res, 'patientId là bắt buộc', 400);
      }

      const result = await encounterService.createEncounter({
        appointmentId: appointmentId ? parseInt(appointmentId, 10) : undefined,
        dentistId: dentist.id,
        patientId: parseInt(patientId, 10),
        isAdmin,
        chiefComplaint,
        vitalSigns,
        diagnosis,
        treatmentPlan,
        clinicalNotes,
        nextAppointmentNote,
      });
      return sendSuccess(res, result, 'Đã bắt đầu phiên khám', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // GET /api/encounters — Danh sách phiên khám
  async listEncounters(req: Request, res: Response): Promise<any> {
    try {
      const isAdminOrReception = req.user!.role === 'ADMIN' || req.user!.role === 'RECEPTIONIST';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      const { patientId, appointmentId, status, search, page, limit } = req.query;

      if (req.user!.role === 'DENTIST' && !dentist && !patientId) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 404);
      }

      const result = await encounterService.listEncounters(
        req.user!,
        isAdminOrReception ? null : dentist?.id || null,
        {
          patientId: patientId ? parseInt(patientId as string, 10) : undefined,
          appointmentId: appointmentId ? parseInt(appointmentId as string, 10) : undefined,
          status: status as string,
          search: search as string,
          page: page ? parseInt(page as string, 10) : undefined,
          limit: limit ? parseInt(limit as string, 10) : undefined,
        }
      );
      return sendSuccess(res, result, 'Lấy danh sách bệnh án thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/encounters/my — Bệnh nhân xem lịch sử bệnh án của mình
  async getMyEncounters(req: Request, res: Response): Promise<any> {
    try {
      const { page, limit } = req.query;
      const result = await encounterService.getMyEncounters(req.user!.id, {
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      return sendSuccess(res, result, 'Lấy lịch sử bệnh án thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/encounters/patient/:patientId — Lịch sử phiên khám của bệnh nhân
  async getEncountersByPatient(req: Request, res: Response): Promise<any> {
    try {
      const { patientId } = req.params;
      const { page, limit } = req.query;
      const result = await encounterService.getEncountersByPatient(parseInt(patientId, 10), {
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      return sendSuccess(res, result, 'Lấy lịch sử phiên khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }

  // GET /api/encounters/:id — Chi tiết phiên khám
  async getEncounterById(req: Request, res: Response): Promise<any> {
    try {
      const result = await encounterService.getEncounterById(parseInt(req.params.id, 10), req.user);
      return sendSuccess(res, result, 'Lấy thông tin phiên khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 404);
    }
  }

  // PATCH /api/encounters/:id — Cập nhật phiên khám
  async updateEncounter(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const result = await encounterService.updateEncounter(
        parseInt(req.params.id, 10),
        dentist?.id || null,
        isAdmin,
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
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const { diagnosis, treatmentPlan, clinicalNotes, nextAppointmentNote, completePendingTreatments } = req.body;
      if (!diagnosis || !String(diagnosis).trim()) {
        return sendError(res, 'Chẩn đoán (diagnosis) là bắt buộc khi kết thúc phiên khám', 400);
      }

      const result = await encounterService.completeEncounter(
        parseInt(req.params.id, 10),
        dentist?.id || null,
        isAdmin,
        {
          diagnosis,
          treatmentPlan,
          clinicalNotes,
          nextAppointmentNote,
          completePendingTreatments,
          completedByUserId: req.user!.id,
        }
      );
      const emailMsg = result?.invoiceEmailNotification?.message;
      const responseMsg = result?.invoice
        ? `Đã kết thúc phiên khám và tự động tạo hóa đơn ${result.invoice.invoice_number}${emailMsg ? `. ${emailMsg}` : ''}`
        : 'Đã kết thúc phiên khám thành công';
      return sendSuccess(res, result, responseMsg);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // POST /api/encounters/:id/treatments — Thêm điều trị
  async addTreatment(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const { procedureName, unitPrice } = req.body;
      if (!procedureName || unitPrice === undefined) {
        return sendError(res, 'procedureName và unitPrice là bắt buộc', 400);
      }

      const result = await encounterService.addTreatment(
        parseInt(req.params.id, 10),
        dentist?.id || null,
        isAdmin,
        req.body
      );
      return sendSuccess(res, result, 'Đã thêm điều trị vào phiên khám', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // PATCH /api/encounters/treatments/:treatmentId/status — Cập nhật trạng thái điều trị
  async updateTreatmentStatus(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const { status, note } = req.body;
      const validStatuses = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
      if (!status || !validStatuses.includes(status)) {
        return sendError(res, `status phải là một trong: ${validStatuses.join(', ')}`, 400);
      }

      const result = await encounterService.updateTreatmentStatus(
        parseInt(req.params.treatmentId, 10),
        dentist?.id || null,
        isAdmin,
        status,
        note
      );
      return sendSuccess(res, result, 'Cập nhật trạng thái điều trị thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // DELETE /api/encounters/:id/treatments/:treatmentId — Xóa thủ thuật
  async deleteTreatment(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const result = await encounterService.deleteTreatment(
        parseInt(req.params.id, 10),
        parseInt(req.params.treatmentId, 10),
        dentist?.id || null,
        isAdmin
      );
      return sendSuccess(res, result, 'Đã xóa thủ thuật khỏi phiên khám');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // POST /api/encounters/:id/prescriptions — Thêm đơn thuốc
  async addPrescription(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const { medicationName, dosage, frequency, duration } = req.body;
      if (!medicationName || !dosage || !frequency || !duration) {
        return sendError(res, 'Thiếu thông tin đơn thuốc bắt buộc (tên thuốc, liều lượng, tần suất, thời gian)', 400);
      }

      const result = await encounterService.addPrescription(
        parseInt(req.params.id, 10),
        dentist?.id || null,
        isAdmin,
        req.body
      );
      return sendSuccess(res, result, 'Đã thêm thuốc vào đơn', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // DELETE /api/encounters/:id/prescriptions/:prescriptionId — Xóa thuốc khỏi đơn
  async deletePrescription(req: Request, res: Response): Promise<any> {
    try {
      const isAdmin = req.user!.role === 'ADMIN';
      const dentist = await this.getOptionalDentistIdFromUser(req.user!.id);
      if (!isAdmin && !dentist) {
        return sendError(res, 'Không tìm thấy hồ sơ bác sĩ', 403);
      }

      const result = await encounterService.deletePrescription(
        parseInt(req.params.id, 10),
        parseInt(req.params.prescriptionId, 10),
        dentist?.id || null,
        isAdmin
      );
      return sendSuccess(res, result, 'Đã xóa thuốc khỏi đơn');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  private async getOptionalDentistIdFromUser(userId: number) {
    const { pool } = await import('../../database/db');
    const [rows] = await pool.execute<any[]>(
      'SELECT id FROM dentists WHERE user_id = ? LIMIT 1',
      [userId]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  private async getDentistIdFromUser(userId: number, requestedDentistId?: number, allowAdminFallback = false) {
    const own = await this.getOptionalDentistIdFromUser(userId);
    if (own) return own;

    if (allowAdminFallback) {
      const { pool } = await import('../../database/db');
      if (requestedDentistId) {
        const [reqRows] = await pool.execute<any[]>('SELECT id FROM dentists WHERE id = ? LIMIT 1', [requestedDentistId]);
        if (reqRows.length > 0) return reqRows[0];
      }
      const [anyRows] = await pool.execute<any[]>('SELECT id FROM dentists WHERE is_active = 1 ORDER BY id ASC LIMIT 1');
      if (anyRows.length > 0) return anyRows[0];
    }

    throw new Error('Không tìm thấy hồ sơ bác sĩ');
  }
}

export const encounterController = new EncounterController();
