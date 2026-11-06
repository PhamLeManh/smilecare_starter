"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dentistController = exports.DentistController = void 0;
const dentist_service_1 = require("./dentist.service");
const response_1 = require("../../shared/response");
class DentistController {
    // GET /api/dentists
    async listDentists(req, res) {
        try {
            const { page, limit, search, specialty } = req.query;
            const isAdmin = req.user?.role === 'ADMIN';
            const result = await dentist_service_1.dentistService.listDentists({
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
                search: search,
                specialty: specialty,
                isActive: isAdmin ? undefined : true,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách bác sĩ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // GET /api/dentists/me — Bác sĩ xem hồ sơ của mình
    async getMyProfile(req, res) {
        try {
            const result = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            return (0, response_1.sendSuccess)(res, result, 'Lấy hồ sơ bác sĩ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 404);
        }
    }
    // GET /api/dentists/:id
    async getDentistById(req, res) {
        try {
            const result = await dentist_service_1.dentistService.getDentistById(parseInt(req.params.id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy thông tin bác sĩ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 404);
        }
    }
    // PATCH /api/dentists/me — Bác sĩ tự cập nhật hồ sơ
    async updateMyProfile(req, res) {
        try {
            const dentist = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            const result = await dentist_service_1.dentistService.updateDentistProfile(dentist.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật hồ sơ bác sĩ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // PATCH /api/dentists/:id — Admin cập nhật hồ sơ bác sĩ
    async updateDentist(req, res) {
        try {
            const result = await dentist_service_1.dentistService.updateDentistProfile(parseInt(req.params.id), req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật hồ sơ bác sĩ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // ─── LỊCH LÀM VIỆC ────────────────────────────────────────────────────────
    // GET /api/dentists/:id/schedules
    async getSchedules(req, res) {
        try {
            const result = await dentist_service_1.dentistService.getDentistSchedules(parseInt(req.params.id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy lịch làm việc thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // PUT /api/dentists/me/schedules — Bác sĩ thiết lập lịch
    async upsertMySchedule(req, res) {
        try {
            const dentist = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            const result = await dentist_service_1.dentistService.upsertSchedule(dentist.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật lịch làm việc thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // PUT /api/dentists/:id/schedules — Admin thiết lập lịch cho bác sĩ
    async upsertSchedule(req, res) {
        try {
            const result = await dentist_service_1.dentistService.upsertSchedule(parseInt(req.params.id), req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật lịch làm việc thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // DELETE /api/dentists/me/schedules/:day — Bác sĩ tắt ca
    async deactivateMySchedule(req, res) {
        try {
            const dentist = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            const result = await dentist_service_1.dentistService.deactivateSchedule(dentist.id, parseInt(req.params.day));
            return (0, response_1.sendSuccess)(res, result, 'Đã tắt ca làm việc');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // ─── NGHỈ PHÉP ────────────────────────────────────────────────────────────
    // POST /api/dentists/me/time-offs
    async requestTimeOff(req, res) {
        try {
            const dentist = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            const result = await dentist_service_1.dentistService.requestTimeOff(dentist.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Đã gửi đơn xin nghỉ phép', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // GET /api/dentists/me/time-offs
    async getMyTimeOffs(req, res) {
        try {
            const dentist = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            const result = await dentist_service_1.dentistService.getTimeOffs(dentist.id, req.query.status);
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách nghỉ phép thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // PATCH /api/dentists/time-offs/:id/approve — Admin duyệt nghỉ phép
    async approveTimeOff(req, res) {
        try {
            const { id } = req.params;
            const { status, adminNote } = req.body;
            if (!['APPROVED', 'REJECTED'].includes(status)) {
                return (0, response_1.sendError)(res, 'status phải là APPROVED hoặc REJECTED', 400);
            }
            const result = await dentist_service_1.dentistService.approveTimeOff(parseInt(id), status, adminNote);
            return (0, response_1.sendSuccess)(res, result, 'Xử lý đơn nghỉ phép thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // ─── LỊCH KHÁM ────────────────────────────────────────────────────────────
    // GET /api/dentists/me/appointments
    async getMyAppointments(req, res) {
        try {
            const dentist = await dentist_service_1.dentistService.getDentistByUserId(req.user.id);
            const today = new Date().toISOString().split('T')[0];
            const { dateFrom = today, dateTo, status, page, limit } = req.query;
            const dateToStr = dateTo || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
            const result = await dentist_service_1.dentistService.getDentistAppointments(dentist.id, {
                dateFrom: dateFrom,
                dateTo: dateToStr,
                status: status,
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy lịch khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
}
exports.DentistController = DentistController;
exports.dentistController = new DentistController();
