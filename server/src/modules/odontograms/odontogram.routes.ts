import { Router } from 'express';
import { odontogramController } from './odontogram.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

router.get('/my', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  odontogramController.getMyOdontogram(req, res)
);

router.get(
  '/patient/:patientId',
  authenticateJWT,
  authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN', 'PATIENT'),
  (req, res) => odontogramController.getByPatient(req, res)
);

router.put(
  '/patient/:patientId',
  authenticateJWT,
  authorizeRoles('DENTIST', 'ADMIN'),
  (req, res) => odontogramController.saveByPatient(req, res)
);

export default router;
