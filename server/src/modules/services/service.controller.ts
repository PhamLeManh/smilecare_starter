import { Request, Response } from 'express';
import { serviceCatalogService } from './service.service';
import { sendSuccess, sendError } from '../../shared/response';

export class ServiceController {
  // GET /api/services — Danh sách dịch vụ (public hoặc có filter)
  async listServices(req: Request, res: Response): Promise<any> {
    try {
      const { page, limit, category, search } = req.query;
      const isAdmin = req.user?.role === 'ADMIN';

      const result = await serviceCatalogService.listServices({
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
        category: category as string,
        search: search as string,
        isActive: isAdmin ? undefined : true, // Admin thấy tất cả, người dùng chỉ thấy active
      });
      return sendSuccess(res, result, 'Lấy danh sách dịch vụ thành công');
    } catch (err: any) {
      console.error('[ServiceController.listServices Error]:', err);
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // GET /api/services/categories — Danh sách danh mục
  async getCategories(req: Request, res: Response): Promise<any> {
    try {
      const result = await serviceCatalogService.getCategories();
      return sendSuccess(res, result, 'Lấy danh sách danh mục thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }

  // GET /api/services/:id — Chi tiết dịch vụ
  async getServiceById(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const result = await serviceCatalogService.getServiceById(parseInt(id));
      return sendSuccess(res, result, 'Lấy thông tin dịch vụ thành công');
    } catch (err: any) {
      return sendError(res, err.message, 404);
    }
  }

  // GET /api/services/:id/dentists — Bác sĩ thực hiện dịch vụ
  async getDentistsByService(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const result = await serviceCatalogService.getDentistsByService(parseInt(id));
      return sendSuccess(res, result, 'Lấy danh sách bác sĩ thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }

  // POST /api/services — Tạo dịch vụ (Admin)
  async createService(req: Request, res: Response): Promise<any> {
    try {
      const { name, category, description, price, durationMinutes, warrantyMonths } = req.body;
      if (!name || !category || price === undefined || !durationMinutes) {
        return sendError(res, 'Thiếu thông tin bắt buộc: name, category, price, durationMinutes', 400);
      }
      const result = await serviceCatalogService.createService(req.body);
      return sendSuccess(res, result, 'Tạo dịch vụ mới thành công', 201);
    } catch (err: any) {
      console.error('[ServiceController.listServices Error]:', err);
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // PATCH /api/services/:id — Cập nhật dịch vụ (Admin)
  async updateService(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const result = await serviceCatalogService.updateService(parseInt(id), req.body);
      return sendSuccess(res, result, 'Cập nhật dịch vụ thành công');
    } catch (err: any) {
      console.error('[ServiceController.listServices Error]:', err);
      return sendError(res, err.message, err.statusCode || 500);
    }
  }

  // DELETE /api/services/:id — Xóa mềm (Admin)
  async deleteService(req: Request, res: Response): Promise<any> {
    try {
      const { id } = req.params;
      const result = await serviceCatalogService.deleteService(parseInt(id));
      return sendSuccess(res, result, 'Đã ẩn dịch vụ thành công');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }
}

export const serviceController = new ServiceController();
