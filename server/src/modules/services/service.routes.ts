import { Router, Request, Response } from 'express';
import { serviceController } from './service.controller';
import { authenticateJWT, authorizeRoles, optionalAuthenticateJWT } from '../../middlewares/auth.middleware';

const router = Router();

// ─── PUBLIC ROUTES (không cần đăng nhập) ────────────────────────────────────
router.get('/categories', (req, res) => serviceController.getCategories(req, res));
router.get('/', optionalAuthenticateJWT, (req, res) => serviceController.listServices(req, res));
router.get('/:id', (req, res) => serviceController.getServiceById(req, res));
router.get('/:id/dentists', (req, res) => serviceController.getDentistsByService(req, res));

// ─── ADMIN-ONLY ROUTES ───────────────────────────────────────────────────────
router.post('/', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  serviceController.createService(req, res)
);
router.patch('/:id', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  serviceController.updateService(req, res)
);
router.delete('/:id', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  serviceController.deleteService(req, res)
);

export default router;
