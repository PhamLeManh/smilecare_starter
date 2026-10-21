import { Request, Response, NextFunction } from 'express';
import { queueService } from './queue.service';
import { sendSuccess, sendError } from '../../shared/response';

export class QueueController {
  // POST /api/queue/check-in (RECEPTIONIST hoặc ADMIN)
  async checkIn(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      if (!req.user) {
        return sendError(res, 'Chưa đăng nhập', 401);
      }

      const result = await queueService.checkIn(req.user, req.body);
      return sendSuccess(res, result, result.message, 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi tiếp nhận bệnh nhân vào hàng chờ', 400);
    }
  }

  // GET /api/queue/today
  async getTodayQueue(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const filters = {
        dentistId: req.query.dentistId ? parseInt(req.query.dentistId as string, 10) : undefined,
        status: req.query.status as string,
      };

      const result = await queueService.getTodayQueue(filters);
      return sendSuccess(res, result, 'Lấy danh sách hàng chờ hôm nay thành công');
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi lấy hàng chờ hôm nay', 400);
    }
  }

  // PATCH /api/queue/:id/call
  async call(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const id = parseInt(req.params.id, 10);
      const { roomNumber } = req.body;
      const result = await queueService.callPatient(id, roomNumber);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi gọi bệnh nhân', 400);
    }
  }

  // PATCH /api/queue/:id/start-service
  async startService(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await queueService.startService(id);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi bắt đầu khám', 400);
    }
  }

  // PATCH /api/queue/:id/complete
  async complete(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await queueService.completeService(id);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi hoàn tất lượt khám', 400);
    }
  }

  // PATCH /api/queue/:id/skip
  async skip(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
      const id = parseInt(req.params.id, 10);
      const result = await queueService.skipPatient(id);
      return sendSuccess(res, result, result.message);
    } catch (error: any) {
      return sendError(res, error.message || 'Lỗi khi bỏ qua lượt chờ', 400);
    }
  }
}

export const queueController = new QueueController();
