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

// ─── DANH SÁCH & CHI TIẾT (Lễ tân, Admin; Bệnh nhân xem chi tiết hóa đơn của mình) ───
router.get('/', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  invoiceController.listInvoices(req, res)
);
router.get('/:id', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN', 'PATIENT'), (req, res) =>
  invoiceController.getInvoiceById(req, res)
);

// ─── TẠO HÓA ĐƠN & GỬI EMAIL QR (Lễ tân, Bác sĩ, Admin) ──────────────────────
router.post('/', authenticateJWT, authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) =>
  invoiceController.createInvoice(req, res)
);
router.post('/:id/send-email', authenticateJWT, authorizeRoles('RECEPTIONIST', 'DENTIST', 'ADMIN'), (req, res) =>
  invoiceController.resendInvoiceEmail(req, res)
);

// ─── GIẢM GIÁ (Admin) ────────────────────────────────────────────────────────
router.patch('/:id/discount', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  invoiceController.applyDiscount(req, res)
);

// ─── BỆNH NHÂN BÁO ĐÃ CHUYỂN KHOẢN VIETQR ─────────────────────────────────────
router.post('/:id/report-transfer', authenticateJWT, authorizeRoles('PATIENT'), (req, res) =>
  invoiceController.reportTransfer(req, res)
);

// ─── GHI NHẬN THANH TOÁN & XÁC NHẬN ĐÃ THANH TOÁN (Lễ tân, Admin) ─────────────
router.post('/:id/payments', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  invoiceController.recordPayment(req, res)
);
router.post('/:id/confirm-paid', authenticateJWT, authorizeRoles('RECEPTIONIST', 'ADMIN'), (req, res) =>
  invoiceController.confirmPaid(req, res)
);

// ─── HỦY HÓA ĐƠN (Admin) ────────────────────────────────────────────────────
router.delete('/:id', authenticateJWT, authorizeRoles('ADMIN'), (req, res) =>
  invoiceController.cancelInvoice(req, res)
);

export default router;
