"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const invoice_controller_1 = require("./invoice.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
// ─── THỐNG KÊ (Admin) ────────────────────────────────────────────────────────
router.get('/stats/revenue', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => invoice_controller_1.invoiceController.getRevenueStats(req, res));
// ─── BỆNH NHÂN XEM HÓA ĐƠN CỦA MÌNH ─────────────────────────────────────────
router.get('/my', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('PATIENT'), (req, res) => invoice_controller_1.invoiceController.getMyInvoices(req, res));
// ─── DANH SÁCH & CHI TIẾT (Lễ tân, Admin) ───────────────────────────────────
router.get('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN', 'DENTIST'), (req, res) => invoice_controller_1.invoiceController.listInvoices(req, res));
router.get('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN', 'DENTIST', 'PATIENT'), (req, res) => invoice_controller_1.invoiceController.getInvoiceById(req, res));
// ─── TẠO HÓA ĐƠN (Lễ tân, Admin) ────────────────────────────────────────────
router.post('/', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN'), (req, res) => invoice_controller_1.invoiceController.createInvoice(req, res));
// ─── GIẢM GIÁ (Admin) ────────────────────────────────────────────────────────
router.patch('/:id/discount', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => invoice_controller_1.invoiceController.applyDiscount(req, res));
// ─── GHI NHẬN THANH TOÁN (Lễ tân, Admin) ────────────────────────────────────
router.post('/:id/payments', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('RECEPTIONIST', 'ADMIN'), (req, res) => invoice_controller_1.invoiceController.recordPayment(req, res));
// ─── HỦY HÓA ĐƠN (Admin) ────────────────────────────────────────────────────
router.delete('/:id', auth_middleware_1.authenticateJWT, (0, auth_middleware_1.authorizeRoles)('ADMIN'), (req, res) => invoice_controller_1.invoiceController.cancelInvoice(req, res));
exports.default = router;
