"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const queue_controller_1 = require("./queue.controller");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const appointment_validation_1 = require("./appointment.validation");
const router = (0, express_1.Router)();
// 1. Check-in bệnh nhân và cấp số thứ tự vào hàng chờ (Lễ tân, Quản trị viên)
router.post('/check-in', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN'), (0, validate_middleware_1.validateRequest)(appointment_validation_1.checkInSchema), queue_controller_1.queueController.checkIn);
// 2. Lấy danh sách hàng chờ trực tiếp hôm nay (Lễ tân, Bác sĩ, Quản trị viên)
router.get('/today', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), queue_controller_1.queueController.getTodayQueue);
// 3. Gọi bệnh nhân vào phòng khám (STATUS: CALLED)
router.patch('/:id/call', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), (0, validate_middleware_1.validateRequest)(appointment_validation_1.updateQueueStatusSchema), queue_controller_1.queueController.call);
// 4. Bắt đầu điều trị/khám (STATUS: SERVING)
router.patch('/:id/start-service', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST', 'ADMIN'), queue_controller_1.queueController.startService);
// 5. Hoàn tất lượt khám (STATUS: COMPLETED)
router.patch('/:id/complete', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('DENTIST', 'ADMIN'), queue_controller_1.queueController.complete);
// 6. Bỏ qua do bệnh nhân vắng khi gọi (STATUS: SKIPPED)
router.patch('/:id/skip', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'DENTIST', 'ADMIN'), queue_controller_1.queueController.skip);
exports.default = router;
