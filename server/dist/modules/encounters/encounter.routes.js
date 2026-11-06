"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const encounter_controller_1 = require("./encounter.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// ─── PHIÊN KHÁM ──────────────────────────────────────────────────────────────
// Bác sĩ bắt đầu phiên khám
router.post('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => encounter_controller_1.encounterController.createEncounter(req, res));
// Xem chi tiết phiên khám (Bác sĩ, Lễ tân, Admin)
router.get('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST', 'RECEPTIONIST', 'ADMIN'), (req, res) => encounter_controller_1.encounterController.getEncounterById(req, res));
// Bác sĩ cập nhật nội dung phiên khám
router.patch('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => encounter_controller_1.encounterController.updateEncounter(req, res));
// Bác sĩ kết thúc phiên khám
router.post('/:id/complete', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => encounter_controller_1.encounterController.completeEncounter(req, res));
// Thêm điều trị
router.post('/:id/treatments', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => encounter_controller_1.encounterController.addTreatment(req, res));
// Thêm đơn thuốc
router.post('/:id/prescriptions', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => encounter_controller_1.encounterController.addPrescription(req, res));
exports.default = router;
