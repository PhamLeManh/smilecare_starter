import { Router } from 'express';
import { queueController } from './queue.controller';
import { validateRequest } from '../../middlewares/validate.middleware';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';
import { checkInSchema, updateQueueStatusSchema } from './appointment.validation';

const router = Router();

// 1. Check-in bệnh nhân và cấp số thứ tự vào hàng chờ (Lễ tân, Quản trị viên)
router.post(
  '/check-in',
  authenticateJWT,
  authorizeRoles('RECEPTIONIST', 'ADMIN'),
  validateRequest(checkInSchema),
  queueController.checkIn
);

// 2. Lấy danh sách hàng chờ trực tiếp hôm nay (Lễ tân, Bác sĩ, Quản trị viên)
router.get(
  '/today',
  authenticateJWT,
  authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'),
  queueController.getTodayQueue
);

// 3. Gọi bệnh nhân vào phòng khám (STATUS: CALLED)
router.patch(
  '/:id/call',
  authenticateJWT,
  authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'),
  validateRequest(updateQueueStatusSchema),
  queueController.call
);

// 4. Bắt đầu điều trị/khám (STATUS: SERVING)
router.patch(
  '/:id/start-service',
  authenticateJWT,
  authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'),
  queueController.startService
);

// 5. Hoàn tất lượt khám (STATUS: COMPLETED)
router.patch(
  '/:id/complete',
  authenticateJWT,
  authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'),
  queueController.complete
);

// 6. Bỏ qua do bệnh nhân vắng khi gọi (STATUS: SKIPPED)
router.patch(
  '/:id/skip',
  authenticateJWT,
  authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'),
  queueController.skip
);

export default router;
