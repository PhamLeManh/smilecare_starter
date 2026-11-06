"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const patient_controller_1 = require("./patient.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// ─── Tất cả routes đều yêu cầu đăng nhập ───────────────────────────────────
// Bệnh nhân quản lý hồ sơ của mình
router.get('/me', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('PATIENT'), (req, res) => patient_controller_1.patientController.getMyProfile(req, res));
router.patch('/me', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('PATIENT'), (req, res) => patient_controller_1.patientController.updateMyProfile(req, res));
router.get('/me/appointments', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('PATIENT'), (req, res) => patient_controller_1.patientController.getMyAppointmentHistory(req, res));
// Tìm kiếm nhanh (Lễ tân, Bác sĩ, Admin)
router.get('/search', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) => patient_controller_1.patientController.searchPatient(req, res));
// Lễ tân tạo hồ sơ walk-in
router.post('/walk-in', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN'), (req, res) => patient_controller_1.patientController.createWalkIn(req, res));
// Danh sách và chi tiết (Lễ tân, Bác sĩ, Admin)
router.get('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) => patient_controller_1.patientController.listPatients(req, res));
router.get('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) => patient_controller_1.patientController.getPatientById(req, res));
router.patch('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN'), (req, res) => patient_controller_1.patientController.updatePatient(req, res));
router.get('/:id/appointments', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) => patient_controller_1.patientController.getAppointmentHistory(req, res));
exports.default = router;
