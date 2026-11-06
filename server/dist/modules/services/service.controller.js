"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.serviceController = exports.ServiceController = void 0;
const service_service_1 = require("./service.service");
const response_1 = require("../../shared/response");
class ServiceController {
    // GET /api/services — Danh sách dịch vụ (public hoặc có filter)
    async listServices(req, res) {
        try {
            const { page, limit, category, search } = req.query;
            const isAdmin = req.user?.role === 'ADMIN';
            const result = await service_service_1.serviceCatalogService.listServices({
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
                category: category,
                search: search,
                isActive: isAdmin ? undefined : true, // Admin thấy tất cả, người dùng chỉ thấy active
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách dịch vụ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // GET /api/services/categories — Danh sách danh mục
    async getCategories(req, res) {
        try {
            const result = await service_service_1.serviceCatalogService.getCategories();
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách danh mục thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // GET /api/services/:id — Chi tiết dịch vụ
    async getServiceById(req, res) {
        try {
            const { id } = req.params;
            const result = await service_service_1.serviceCatalogService.getServiceById(parseInt(id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy thông tin dịch vụ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 404);
        }
    }
    // GET /api/services/:id/dentists — Bác sĩ thực hiện dịch vụ
    async getDentistsByService(req, res) {
        try {
            const { id } = req.params;
            const result = await service_service_1.serviceCatalogService.getDentistsByService(parseInt(id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách bác sĩ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // POST /api/services — Tạo dịch vụ (Admin)
    async createService(req, res) {
        try {
            const { name, category, description, price, durationMinutes, warrantyMonths } = req.body;
            if (!name || !category || price === undefined || !durationMinutes) {
                return (0, response_1.sendError)(res, 'Thiếu thông tin bắt buộc: name, category, price, durationMinutes', 400);
            }
            const result = await service_service_1.serviceCatalogService.createService(req.body);
            return (0, response_1.sendSuccess)(res, result, 'Tạo dịch vụ mới thành công', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // PATCH /api/services/:id — Cập nhật dịch vụ (Admin)
    async updateService(req, res) {
        try {
            const { id } = req.params;
            const result = await service_service_1.serviceCatalogService.updateService(parseInt(id), req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật dịch vụ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // DELETE /api/services/:id — Xóa mềm (Admin)
    async deleteService(req, res) {
        try {
            const { id } = req.params;
            const result = await service_service_1.serviceCatalogService.deleteService(parseInt(id));
            return (0, response_1.sendSuccess)(res, result, 'Đã ẩn dịch vụ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
}
exports.ServiceController = ServiceController;
exports.serviceController = new ServiceController();
