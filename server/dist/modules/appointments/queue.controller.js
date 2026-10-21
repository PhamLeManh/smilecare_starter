"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.queueController = exports.QueueController = void 0;
const queue_service_1 = require("./queue.service");
const response_1 = require("../../shared/response");
class QueueController {
    // POST /api/queue/check-in (RECEPTIONIST hoặc ADMIN)
    async checkIn(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const result = await queue_service_1.queueService.checkIn(req.user, req.body);
            return (0, response_1.sendSuccess)(res, result, result.message, 201);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi tiếp nhận bệnh nhân vào hàng chờ', 400);
        }
    }
    // GET /api/queue/today
    async getTodayQueue(req, res, next) {
        try {
            const filters = {
                dentistId: req.query.dentistId ? parseInt(req.query.dentistId, 10) : undefined,
                status: req.query.status,
            };
            const result = await queue_service_1.queueService.getTodayQueue(filters);
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách hàng chờ hôm nay thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi lấy hàng chờ hôm nay', 400);
        }
    }
    // PATCH /api/queue/:id/call
    async call(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            const { roomNumber } = req.body;
            const result = await queue_service_1.queueService.callPatient(id, roomNumber);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi gọi bệnh nhân', 400);
        }
    }
    // PATCH /api/queue/:id/start-service
    async startService(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            const result = await queue_service_1.queueService.startService(id);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi bắt đầu khám', 400);
        }
    }
    // PATCH /api/queue/:id/complete
    async complete(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            const result = await queue_service_1.queueService.completeService(id);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi hoàn tất lượt khám', 400);
        }
    }
    // PATCH /api/queue/:id/skip
    async skip(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            const result = await queue_service_1.queueService.skipPatient(id);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi bỏ qua lượt chờ', 400);
        }
    }
}
exports.QueueController = QueueController;
exports.queueController = new QueueController();
