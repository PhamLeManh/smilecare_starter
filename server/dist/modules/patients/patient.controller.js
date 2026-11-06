"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.patientController = exports.PatientController = void 0;
const patient_service_1 = require("./patient.service");
const response_1 = require("../../shared/response");
class PatientController {
    // GET /api/patients — Danh sách bệnh nhân
    async listPatients(req, res) {
        try {
            const { page, limit, search, gender } = req.query;
            const result = await patient_service_1.patientService.listPatients({
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
                search: search,
                gender: gender,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách bệnh nhân thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // GET /api/patients/search — Tìm kiếm nhanh
    async searchPatient(req, res) {
        try {
            const { q } = req.query;
            if (!q || String(q).trim().length < 2) {
                return (0, response_1.sendError)(res, 'Từ khóa tìm kiếm phải có ít nhất 2 ký tự', 400);
            }
            const result = await patient_service_1.patientService.searchPatient(String(q).trim());
            return (0, response_1.sendSuccess)(res, result, 'Tìm kiếm bệnh nhân thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // GET /api/patients/me — Bệnh nhân xem hồ sơ của mình
    async getMyProfile(req, res) {
        try {
            const userId = req.user.id;
            const result = await patient_service_1.patientService.getPatientByUserId(userId);
            return (0, response_1.sendSuccess)(res, result, 'Lấy hồ sơ bệnh nhân thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 404);
        }
    }
    // GET /api/patients/:id — Chi tiết hồ sơ
    async getPatientById(req, res) {
        try {
            const { id } = req.params;
            const result = await patient_service_1.patientService.getPatientById(parseInt(id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy hồ sơ bệnh nhân thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 404);
        }
    }
    // PATCH /api/patients/me — Bệnh nhân cập nhật hồ sơ của mình
    async updateMyProfile(req, res) {
        try {
            const userId = req.user.id;
            const patient = await patient_service_1.patientService.getPatientByUserId(userId);
            const result = await patient_service_1.patientService.updatePatient(patient.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật hồ sơ thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // PATCH /api/patients/:id — Admin/Lễ tân cập nhật hồ sơ bệnh nhân
    async updatePatient(req, res) {
        try {
            const { id } = req.params;
            const result = await patient_service_1.patientService.updatePatient(parseInt(id), req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật hồ sơ bệnh nhân thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // POST /api/patients/walk-in — Lễ tân tạo hồ sơ walk-in
    async createWalkIn(req, res) {
        try {
            const result = await patient_service_1.patientService.createWalkInPatient(req.body);
            return (0, response_1.sendSuccess)(res, result, 'Tạo hồ sơ bệnh nhân walk-in thành công', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // GET /api/patients/:id/appointments — Lịch sử khám của bệnh nhân
    async getAppointmentHistory(req, res) {
        try {
            const { id } = req.params;
            const { page, limit } = req.query;
            const result = await patient_service_1.patientService.getPatientAppointmentHistory(parseInt(id), {
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy lịch sử khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
    // GET /api/patients/me/appointments — Bệnh nhân xem lịch sử khám của mình
    async getMyAppointmentHistory(req, res) {
        try {
            const userId = req.user.id;
            const patient = await patient_service_1.patientService.getPatientByUserId(userId);
            const { page, limit } = req.query;
            const result = await patient_service_1.patientService.getPatientAppointmentHistory(patient.id, {
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy lịch sử khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 500);
        }
    }
}
exports.PatientController = PatientController;
exports.patientController = new PatientController();
