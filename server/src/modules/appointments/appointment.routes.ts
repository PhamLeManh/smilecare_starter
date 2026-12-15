import { Router } from 'express';
import { appointmentController } from './appointment.controller';
import { validateRequest } from '../../middlewares/validate.middleware';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';
import {
  bookAppointmentSchema,
  updateAppointmentStatusSchema,
  rescheduleAppointmentSchema,
} from './appointment.validation';

const router = Router();

// 1. Tính toán khung giờ trống (Công khai để bệnh nhân xem trước khi đặt)
router.get('/available-slots', appointmentController.getAvailableSlots);

// 2. Đặt lịch khám mới (Bệnh nhân, Lễ tân, Bác sĩ, Quản trị viên)
router.post(
  '/',
  authenticateJWT,
  authorizeRoles('PATIENT', 'RECEPTIONIST', 'DENTIST', 'ADMIN'),
  validateRequest(bookAppointmentSchema),
  appointmentController.book
);

// 3. Danh sách lịch hẹn (Phân quyền theo vai trò)
router.get(
  '/',
  authenticateJWT,
  appointmentController.list
);

// 4. Chi tiết lịch hẹn
router.get(
  '/:id',
  authenticateJWT,
  appointmentController.getById
);

// 5. Cập nhật trạng thái lịch hẹn (Xác nhận, Hủy, Vắng mặt)
router.patch(
  '/:id/status',
  authenticateJWT,
  authorizeRoles('PATIENT', 'RECEPTIONIST', 'DENTIST', 'ADMIN'),
  validateRequest(updateAppointmentStatusSchema),
  appointmentController.updateStatus
);

// 6. Dời / Đổi lịch hẹn sang ngày hoặc giờ mới
router.put(
  '/:id/reschedule',
  authenticateJWT,
  authorizeRoles('PATIENT', 'RECEPTIONIST', 'DENTIST', 'ADMIN'),
  validateRequest(rescheduleAppointmentSchema),
  appointmentController.reschedule
);

export default router;
