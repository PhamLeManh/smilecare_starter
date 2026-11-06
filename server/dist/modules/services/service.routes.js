"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const service_controller_1 = require("./service.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// ─── PUBLIC ROUTES (không cần đăng nhập) ────────────────────────────────────
router.get('/categories', (req, res) => service_controller_1.serviceController.getCategories(req, res));
router.get('/', (req, res) => service_controller_1.serviceController.listServices(req, res));
router.get('/:id', (req, res) => service_controller_1.serviceController.getServiceById(req, res));
router.get('/:id/dentists', (req, res) => service_controller_1.serviceController.getDentistsByService(req, res));
// ─── ADMIN-ONLY ROUTES ───────────────────────────────────────────────────────
router.post('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => service_controller_1.serviceController.createService(req, res));
router.patch('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => service_controller_1.serviceController.updateService(req, res));
router.delete('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => service_controller_1.serviceController.deleteService(req, res));
exports.default = router;
