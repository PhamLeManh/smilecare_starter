"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.appointmentController = exports.AppointmentController = void 0;
const appointment_service_1 = require("./appointment.service");
const response_1 = require("../../shared/response");
class AppointmentController {
    // GET /api/appointments/available-slots?dentistId=X&date=YYYY-MM-DD&serviceId=Y
    async getAvailableSlots(req, res, next) {
        try {
            const dentistId = parseInt(req.query.dentistId, 10);
            const date = req.query.date;
            const serviceId = req.query.serviceId ? parseInt(req.query.serviceId, 10) : undefined;
            if (!dentistId || !date) {
                return (0, response_1.sendError)(res, 'Vui lòng cung cấp dentistId và date', 400);
            }
            const slots = await appointment_service_1.appointmentService.getAvailableSlots(dentistId, date, serviceId);
            return (0, response_1.sendSuccess)(res, slots, 'Lấy danh sách khung giờ trống thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi tính toán khung giờ trống', 400);
        }
    }
    // POST /api/appointments
    async book(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const result = await appointment_service_1.appointmentService.bookAppointment(req.user, req.body);
            return (0, response_1.sendSuccess)(res, result, result.message, 201);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Không thể đặt lịch hẹn', 400);
        }
    }
    // GET /api/appointments
    async list(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const filters = {
                date: req.query.date,
                startDate: req.query.startDate,
                endDate: req.query.endDate,
                dentistId: req.query.dentistId ? parseInt(req.query.dentistId, 10) : undefined,
                status: req.query.status,
                search: req.query.search,
            };
            const appointments = await appointment_service_1.appointmentService.getAppointments(req.user, filters);
            return (0, response_1.sendSuccess)(res, appointments, 'Lấy danh sách lịch hẹn thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi lấy danh sách lịch hẹn', 400);
        }
    }
    // GET /api/appointments/:id
    async getById(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const id = parseInt(req.params.id, 10);
            const appointment = await appointment_service_1.appointmentService.getAppointmentById(id, req.user);
            return (0, response_1.sendSuccess)(res, appointment, 'Lấy chi tiết lịch hẹn thành công');
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi lấy chi tiết lịch hẹn', 400);
        }
    }
    // PATCH /api/appointments/:id/status
    async updateStatus(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const id = parseInt(req.params.id, 10);
            const { status, reason } = req.body;
            const result = await appointment_service_1.appointmentService.updateStatus(id, status, req.user, reason);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            const statusCode = error.message?.includes('không tồn tại') ? 404 : 400;
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi cập nhật trạng thái lịch hẹn', statusCode);
        }
    }
    // PUT /api/appointments/:id/reschedule
    async reschedule(req, res, next) {
        try {
            if (!req.user) {
                return (0, response_1.sendError)(res, 'Chưa đăng nhập', 401);
            }
            const id = parseInt(req.params.id, 10);
            const result = await appointment_service_1.appointmentService.reschedule(id, req.user, req.body);
            return (0, response_1.sendSuccess)(res, result, result.message);
        }
        catch (error) {
            return (0, response_1.sendError)(res, error.message || 'Lỗi khi dời lịch hẹn', 400);
        }
    }
}
exports.AppointmentController = AppointmentController;
exports.appointmentController = new AppointmentController();
