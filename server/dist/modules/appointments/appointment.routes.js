"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const appointment_controller_1 = require("./appointment.controller");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const appointment_validation_1 = require("./appointment.validation");
const router = (0, express_1.Router)();
// 1. Tính toán khung giờ trống (Công khai để bệnh nhân xem trước khi đặt)
router.get('/available-slots', appointment_controller_1.appointmentController.getAvailableSlots);
// 2. Đặt lịch khám mới (Cần đăng nhập: Bệnh nhân, Lễ tân, Quản trị viên)
router.post('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('PATIENT', 'RECEPTIONIST', 'ADMIN'), (0, validate_middleware_1.validateRequest)(appointment_validation_1.bookAppointmentSchema), appointment_controller_1.appointmentController.book);
// 3. Danh sách lịch hẹn (Phân quyền theo vai trò)
router.get('/', auth_middleware_1.authenticateJWT, appointment_controller_1.appointmentController.list);
// 4. Chi tiết lịch hẹn
router.get('/:id', auth_middleware_1.authenticateJWT, appointment_controller_1.appointmentController.getById);
// 5. Cập nhật trạng thái lịch hẹn (Xác nhận, Hủy, Vắng mặt)
router.patch('/:id/status', auth_middleware_1.authenticateJWT, (0, validate_middleware_1.validateRequest)(appointment_validation_1.updateAppointmentStatusSchema), appointment_controller_1.appointmentController.updateStatus);
// 6. Dời / Đổi lịch hẹn sang ngày hoặc giờ mới
router.put('/:id/reschedule', auth_middleware_1.authenticateJWT, (0, validate_middleware_1.validateRequest)(appointment_validation_1.rescheduleAppointmentSchema), appointment_controller_1.appointmentController.reschedule);
exports.default = router;
