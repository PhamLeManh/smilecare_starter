import { Request, Response } from 'express';
import { patientService } from './patient.service';
import { sendSuccess, sendError } from '../../shared/response';

export class PatientController {
  // GET /api/patients — Danh sách bệnh nhân
  async listPatients(req: Request, res: Response): Promise<any> {
    try {
      const { page, limit, search, gender } = req.query;
      const result = await patientService.listPatients({
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
        search: search as string,
        gender: gender as string,
      });
      return sendSuccess(res, result, 'Lấy danh sách bệnh nhân thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/patients/search — Tìm kiếm nhanh
  async searchPatient(req: Request, res: Response): Promise<any> {
    try {
      const { q } = req.query;
      if (!q || String(q).trim().length < 2) {
        return sendError(res, 'Từ khóa tìm kiếm phải có ít nhất 2 ký tự', 400);
      }
      const result = await patientService.searchPatient(String(q).trim());
      return sendSuccess(res, result, 'Tìm kiếm bệnh nhân thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/patients/me — Bệnh nhân xem hồ sơ của mình
  async getMyProfile(req: Request, res: Response): Promise<any> {
    try {
      const userId = req.user!.id;
      const result = await patientService.getPatientByUserId(userId);
      return sendSuccess(res, result, 'Lấy hồ sơ bệnh nhân thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 404);
    }
  }

  // GET /api/patients/:id — Chi tiết hồ sơ
  async getPatientById(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const result = await patientService.getPatientById(parseInt(id));
      return sendSuccess(res, result, 'Lấy hồ sơ bệnh nhân thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 404);
    }
  }

  // PATCH /api/patients/me — Bệnh nhân cập nhật hồ sơ của mình
  async updateMyProfile(req: Request, res: Response): Promise<any> {
    try {
      const userId = req.user!.id;
      const patient = await patientService.getPatientByUserId(userId);
      const result = await patientService.updatePatient(patient.id, req.body);
      return sendSuccess(res, result, 'Cập nhật hồ sơ thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // PATCH /api/patients/:id — Admin/Lễ tân cập nhật hồ sơ bệnh nhân
  async updatePatient(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const result = await patientService.updatePatient(parseInt(id), req.body);
      return sendSuccess(res, result, 'Cập nhật hồ sơ bệnh nhân thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // POST /api/patients/walk-in — Lễ tân tạo hồ sơ walk-in
  async createWalkIn(req: Request, res: Response): Promise<any> {
    try {
      const result = await patientService.createWalkInPatient(req.body);
      return sendSuccess(res, result, 'Tạo hồ sơ bệnh nhân walk-in thành công', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/patients/:id/appointments — Lịch sử khám của bệnh nhân
  async getAppointmentHistory(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const { page, limit } = req.query;
      const result = await patientService.getPatientAppointmentHistory(parseInt(id), {
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      return sendSuccess(res, result, 'Lấy lịch sử khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/patients/me/appointments — Bệnh nhân xem lịch sử khám của mình
  async getMyAppointmentHistory(req: Request, res: Response): Promise<any> {
    try {
      const userId = req.user!.id;
      const patient = await patientService.getPatientByUserId(userId);
      const { page, limit } = req.query;
      const result = await patientService.getPatientAppointmentHistory(patient.id, {
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      return sendSuccess(res, result, 'Lấy lịch sử khám thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 500);
    }
  }
}

export const patientController = new PatientController();
