import { Router } from 'express';
import { dentistController } from './dentist.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

// ─── PUBLIC ROUTES ───────────────────────────────────────────────────────────
router.get('/', (req, res) => dentistController.listDentists(req, res));
router.get('/:id', (req, res) => dentistController.getDentistById(req, res));
router.get('/:id/schedules', (req, res) => dentistController.getSchedules(req, res));

// ─── DENTIST SELF-MANAGEMENT ─────────────────────────────────────────────────
router.get('/me/profile', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  dentistController.getMyProfile(req, res)
);
router.patch('/me/profile', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  dentistController.updateMyProfile(req, res)
);
router.put('/me/schedules', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  dentistController.upsertMySchedule(req, res)
);
router.delete('/me/schedules/:day', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  dentistController.deactivateMySchedule(req, res)
);
router.post('/me/time-offs', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  dentistController.requestTimeOff(req, res)
);
router.get('/me/time-offs', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  dentistController.getMyTimeOffs(req, res)
);
router.get('/me/appointments', authenticateJWT, authorizeRoles('DENTIST'), (req, res) =>
  dentistController.getMyAppointments(req, res)
);

// ─── ADMIN MANAGEMENT ───────────────────────────────────────────────────────
router.patch('/:id', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  dentistController.updateDentist(req, res)
);
router.put('/:id/schedules', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  dentistController.upsertSchedule(req, res)
);
router.patch('/time-offs/:id/approve', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  dentistController.approveTimeOff(req, res)
);

export default router;
