import { Request, Response } from 'express';
import { odontogramService } from './odontogram.service';
import { sendSuccess, sendError } from '../../shared/response';

export class OdontogramController {
  // GET /api/odontograms/my — Bệnh nhân xem sơ đồ răng của mình
  async getMyOdontogram(req: Request, res: Response): Promise<any> {
    try {
      const result = await odontogramService.getMyOdontogram(req.user!.id);
      return sendSuccess(res, result, 'Lấy sơ đồ răng FDI thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // GET /api/odontograms/patient/:patientId — Lấy sơ đồ răng FDI của bệnh nhân
  async getByPatient(req: Request, res: Response): Promise<any> {
    try {
      const patientId = parseInt(req.params.patientId, 10);
      if (isNaN(patientId) || patientId <= 0) {
        return sendError(res, 'patientId không hợp lệ', 400);
      }
      const encounterId = req.query.encounterId ? parseInt(req.query.encounterId as string, 10) : undefined;
      const result = await odontogramService.getPatientOdontogram(patientId, req.user, encounterId);
      return sendSuccess(res, result, 'Lấy sơ đồ răng FDI thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // PUT /api/odontograms/patient/:patientId — Lưu / cập nhật sơ đồ răng FDI
  async saveByPatient(req: Request, res: Response): Promise<any> {
    try {
      const patientId = parseInt(req.params.patientId, 10);
      if (isNaN(patientId) || patientId <= 0) {
        return sendError(res, 'patientId không hợp lệ', 400);
      }

      const { encounterId, teeth } = req.body;
      const result = await odontogramService.savePatientOdontogram(patientId, {
        encounterId: encounterId ? parseInt(encounterId, 10) : null,
        teeth,
      });
      return sendSuccess(res, result, 'Đã lưu sơ đồ răng FDI vào hồ sơ bệnh nhân');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }
}

export const odontogramController = new OdontogramController();
