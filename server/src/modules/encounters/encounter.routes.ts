import { Router } from 'express';
import { encounterController } from './encounter.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

// ─── PHIÊN KHÁM ──────────────────────────────────────────────────────────────

// Bác sĩ bắt đầu phiên khám
router.post('/', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  encounterController.createEncounter(req, res)
);

// Xem chi tiết phiên khám (Bác sĩ, Lễ tân, Admin)
router.get('/:id', authenticateJWT, authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN'), (req, res) =>
  encounterController.getEncounterById(req, res)
);

// Bác sĩ cập nhật nội dung phiên khám
router.patch('/:id', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  encounterController.updateEncounter(req, res)
);

// Bác sĩ kết thúc phiên khám
router.post('/:id/complete', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  encounterController.completeEncounter(req, res)
);

// Thêm điều trị
router.post('/:id/treatments', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  encounterController.addTreatment(req, res)
);

// Thêm đơn thuốc
router.post('/:id/prescriptions', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  encounterController.addPrescription(req, res)
);

export default router;
