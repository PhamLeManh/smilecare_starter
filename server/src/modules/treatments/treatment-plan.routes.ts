import { Router } from 'express';
import { treatmentPlanController } from './treatment-plan.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

router.get('/my', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  treatmentPlanController.getMyPlans(req, res)
);

router.get('/', authenticateJWT, authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN'), (req, res) =>
  treatmentPlanController.listPlans(req, res)
);

router.get(
  '/:id',
  authenticateJWT,
  authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN', 'PATIENT'),
  (req, res) => treatmentPlanController.getPlanById(req, res)
);

router.post('/', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  treatmentPlanController.createPlan(req, res)
);

router.patch('/:id', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  treatmentPlanController.updatePlan(req, res)
);

router.post('/:id/sessions', authenticateJWT, authorizeRoles('DENTIST', 'ADMIN'), (req, res) =>
  treatmentPlanController.addSession(req, res)
);

router.patch(
  '/:id/sessions/:sessionId',
  authenticateJWT,
  authorizeRoles('DENTIST', 'ADMIN'),
  (req, res) => treatmentPlanController.updateSession(req, res)
);

router.delete(
  '/:id/sessions/:sessionId',
  authenticateJWT,
  authorizeRoles('DENTIST', 'ADMIN'),
  (req, res) => treatmentPlanController.deleteSession(req, res)
);

router.post(
  '/:id/sessions/:sessionId/schedule',
  authenticateJWT,
  authorizeRoles('DENTIST', 'RECEPTIONIST', 'ADMIN'),
  (req, res) => treatmentPlanController.scheduleSessionAppointment(req, res)
);

export default router;
