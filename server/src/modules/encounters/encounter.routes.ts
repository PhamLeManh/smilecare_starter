import { Router } from 'express';
import { encounterController } from './encounter.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

// ─── BỆNH NHÂN XEM BỆNH ÁN CỦA MÌNH ──────────────────────────────────────────
router.get('/my', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  encounterController.getMyEncounters(req, res)
);

// ─── DANH SÁCH & LỊCH SỬ BỆNH ÁN ─────────────────────────────────────────────
router.get('/', authenticateJWT, authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN'), (req, res) =>
  encounterController.listEncounters(req, res)
);

router.get('/patient/:patientId', authenticateJWT, authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN'), (req, res) =>
  encounterController.getEncountersByPatient(req, res)
);

// ─── PHIÊN KHÁM ──────────────────────────────────────────────────────────────
router.post('/', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.createEncounter(req, res)
);

router.get('/:id', authenticateJWT, authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN', 'PATIENT'), (req, res) =>
  encounterController.getEncounterById(req, res)
);

router.patch('/:id', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.updateEncounter(req, res)
);

router.post('/:id/complete', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.completeEncounter(req, res)
);

// ─── THỦ THUẬT & ĐƠN THUỐC ───────────────────────────────────────────────────
router.post('/:id/treatments', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.addTreatment(req, res)
);

router.patch('/treatments/:treatmentId/status', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.updateTreatmentStatus(req, res)
);

router.delete('/:id/treatments/:treatmentId', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.deleteTreatment(req, res)
);

router.post('/:id/prescriptions', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.addPrescription(req, res)
);

router.delete('/:id/prescriptions/:prescriptionId', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  encounterController.deletePrescription(req, res)
);

export default router;
