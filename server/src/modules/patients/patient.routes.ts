import { Router } from 'express';
import { patientController } from './patient.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

// ─── Tất cả routes đều yêu cầu đăng nhập ───────────────────────────────────

// Bệnh nhân quản lý hồ sơ của mình
router.get('/me', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  patientController.getMyProfile(req, res)
);
router.patch('/me', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  patientController.updateMyProfile(req, res)
);
router.get('/me/appointments', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  patientController.getMyAppointmentHistory(req, res)
);

// Tìm kiếm nhanh (Lễ tân, Bác sĩ, Admin)
router.get('/search', authenticateJWT, authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) =>
  patientController.searchPatient(req, res)
);

// Lễ tân tạo hồ sơ walk-in
router.post('/walk-in', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  patientController.createWalkIn(req, res)
);

// Danh sách và chi tiết (Lễ tân, Bác sĩ, Admin)
router.get('/', authenticateJWT, authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) =>
  patientController.listPatients(req, res)
);
router.get('/:id', authenticateJWT, authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) =>
  patientController.getPatientById(req, res)
);
router.patch('/:id', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  patientController.updatePatient(req, res)
);
router.get('/:id/appointments', authenticateJWT, authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) =>
  patientController.getAppointmentHistory(req, res)
);

export default router;
