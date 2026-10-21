import { Router } from 'express';
import { invoiceController } from './invoice.controller';
import { authenticateJWT, authorizeRoles } from '../../middlewares/auth.middleware';

const router = Router();

// ─── THỐNG KÊ (Admin) ────────────────────────────────────────────────────────
router.get('/stats/revenue', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  invoiceController.getRevenueStats(req, res)
);

// ─── BỆNH NHÂN XEM HÓA ĐƠN CỦA MÌNH ─────────────────────────────────────────
router.get('/my', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  invoiceController.getMyInvoices(req, res)
);

// ─── DANH SÁCH & CHI TIẾT (Lễ tân, Admin) ───────────────────────────────────
router.get('/', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN', 'DENTIST'), (req, res) =>
  invoiceController.listInvoices(req, res)
);
router.get('/:id', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN', 'DENTIST', 'PATIENT'), (req, res) =>
  invoiceController.getInvoiceById(req, res)
);

// ─── TẠO HÓA ĐƠN (Lễ tân, Admin) ────────────────────────────────────────────
router.post('/', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  invoiceController.createInvoice(req, res)
);

// ─── GIẢM GIÁ (Admin) ────────────────────────────────────────────────────────
router.patch('/:id/discount', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  invoiceController.applyDiscount(req, res)
);

// ─── GHI NHẬN THANH TOÁN (Lễ tân, Admin) ────────────────────────────────────
router.post('/:id/payments', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  invoiceController.recordPayment(req, res)
);

// ─── HỦY HÓA ĐƠN (Admin) ────────────────────────────────────────────────────
router.delete('/:id', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  invoiceController.cancelInvoice(req, res)
);

export default router;
