"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.encounterController = exports.EncounterController = void 0;
const encounter_service_1 = require("./encounter.service");
const response_1 = require("../../shared/response");
class EncounterController {
    // POST /api/encounters — Bác sĩ bắt đầu phiên khám
    async createEncounter(req, res) {
        try {
            const dentist = await this.getDentistIdFromUser(req.user.id);
            const { appointmentId, patientId, chiefComplaint, vitalSigns } = req.body;
            if (!appointmentId || !patientId) {
                return (0, response_1.sendError)(res, 'appointmentId và patientId là bắt buộc', 400);
            }
            const result = await encounter_service_1.encounterService.createEncounter({
                appointmentId: parseInt(appointmentId),
                dentistId: dentist.id,
                patientId: parseInt(patientId),
                chiefComplaint,
                vitalSigns,
            });
            return (0, response_1.sendSuccess)(res, result, 'Đã bắt đầu phiên khám', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
    // GET /api/encounters/:id — Chi tiết phiên khám
    async getEncounterById(req, res) {
        try {
            const result = await encounter_service_1.encounterService.getEncounterById(parseInt(req.params.id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy thông tin phiên khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 404);
        }
    }
    // PATCH /api/encounters/:id — Cập nhật phiên khám
    async updateEncounter(req, res) {
        try {
            const dentist = await this.getDentistIdFromUser(req.user.id);
            const result = await encounter_service_1.encounterService.updateEncounter(parseInt(req.params.id), dentist.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật phiên khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
    // POST /api/encounters/:id/complete — Kết thúc phiên khám
    async completeEncounter(req, res) {
        try {
            const dentist = await this.getDentistIdFromUser(req.user.id);
            const { diagnosis, clinicalNotes, nextAppointmentNote } = req.body;
            if (!diagnosis) {
                return (0, response_1.sendError)(res, 'Chẩn đoán (diagnosis) là bắt buộc khi kết thúc phiên khám', 400);
            }
            const result = await encounter_service_1.encounterService.completeEncounter(parseInt(req.params.id), dentist.id, { diagnosis, clinicalNotes, nextAppointmentNote });
            return (0, response_1.sendSuccess)(res, result, 'Đã kết thúc phiên khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
    // POST /api/encounters/:id/treatments — Thêm điều trị
    async addTreatment(req, res) {
        try {
            const dentist = await this.getDentistIdFromUser(req.user.id);
            const { procedureName, unitPrice } = req.body;
            if (!procedureName || unitPrice === undefined) {
                return (0, response_1.sendError)(res, 'procedureName và unitPrice là bắt buộc', 400);
            }
            const result = await encounter_service_1.encounterService.addTreatment(parseInt(req.params.id), dentist.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Đã thêm điều trị vào phiên khám', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
    // PATCH /api/treatments/:id/status — Cập nhật trạng thái điều trị
    async updateTreatmentStatus(req, res) {
        try {
            const { status, note } = req.body;
            const validStatuses = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
            if (!status || !validStatuses.includes(status)) {
                return (0, response_1.sendError)(res, `status phải là một trong: ${validStatuses.join(', ')}`, 400);
            }
            const result = await encounter_service_1.encounterService.updateTreatmentStatus(parseInt(req.params.id), status, note);
            return (0, response_1.sendSuccess)(res, result, 'Cập nhật trạng thái điều trị thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // POST /api/encounters/:id/prescriptions — Thêm đơn thuốc
    async addPrescription(req, res) {
        try {
            const dentist = await this.getDentistIdFromUser(req.user.id);
            const { medicationName, dosage, frequency, duration } = req.body;
            if (!medicationName || !dosage || !frequency || !duration) {
                return (0, response_1.sendError)(res, 'Thiếu thông tin đơn thuốc bắt buộc', 400);
            }
            const result = await encounter_service_1.encounterService.addPrescription(parseInt(req.params.id), dentist.id, req.body);
            return (0, response_1.sendSuccess)(res, result, 'Đã thêm đơn thuốc', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
    // GET /api/patients/:patientId/encounters — Lịch sử phiên khám của bệnh nhân
    async getEncountersByPatient(req, res) {
        try {
            const { patientId } = req.params;
            const { page, limit } = req.query;
            const result = await encounter_service_1.encounterService.getEncountersByPatient(parseInt(patientId), {
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy lịch sử phiên khám thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // Helper: Lấy dentistId từ userId
    async getDentistIdFromUser(userId) {
        const { pool } = await Promise.resolve().then(() => __importStar(require('../../database/db')));
        const [rows] = await pool.execute('SELECT id FROM dentists WHERE user_id = ? LIMIT 1', [userId]);
        if (rows.length === 0)
            throw new Error('Không tìm thấy hồ sơ bác sĩ');
        return rows[0];
    }
}
exports.EncounterController = EncounterController;
exports.encounterController = new EncounterController();
