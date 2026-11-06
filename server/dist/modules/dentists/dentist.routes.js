"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const dentist_controller_1 = require("./dentist.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// ─── PUBLIC ROUTES ───────────────────────────────────────────────────────────
router.get('/', (req, res) => dentist_controller_1.dentistController.listDentists(req, res));
router.get('/:id', (req, res) => dentist_controller_1.dentistController.getDentistById(req, res));
router.get('/:id/schedules', (req, res) => dentist_controller_1.dentistController.getSchedules(req, res));
// ─── DENTIST SELF-MANAGEMENT ─────────────────────────────────────────────────
router.get('/me/profile', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => dentist_controller_1.dentistController.getMyProfile(req, res));
router.patch('/me/profile', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => dentist_controller_1.dentistController.updateMyProfile(req, res));
router.put('/me/schedules', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST', 'ADMIN'), (req, res) => dentist_controller_1.dentistController.upsertMySchedule(req, res));
router.delete('/me/schedules/:day', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST', 'ADMIN'), (req, res) => dentist_controller_1.dentistController.deactivateMySchedule(req, res));
router.post('/me/time-offs', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => dentist_controller_1.dentistController.requestTimeOff(req, res));
router.get('/me/time-offs', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => dentist_controller_1.dentistController.getMyTimeOffs(req, res));
router.get('/me/appointments', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST'), (req, res) => dentist_controller_1.dentistController.getMyAppointments(req, res));
// ─── ADMIN MANAGEMENT ───────────────────────────────────────────────────────
router.patch('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => dentist_controller_1.dentistController.updateDentist(req, res));
router.put('/:id/schedules', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => dentist_controller_1.dentistController.upsertSchedule(req, res));
router.patch('/time-offs/:id/approve', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => dentist_controller_1.dentistController.approveTimeOff(req, res));
exports.default = router;
