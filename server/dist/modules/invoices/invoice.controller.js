"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoiceController = exports.InvoiceController = void 0;
const invoice_service_1 = require("./invoice.service");
const response_1 = require("../../shared/response");
class InvoiceController {
    // POST /api/invoices — Tạo hóa đơn từ encounter
    async createInvoice(req, res) {
        try {
            const { encounterId } = req.body;
            if (!encounterId)
                return (0, response_1.sendError)(res, 'encounterId là bắt buộc', 400);
            const result = await invoice_service_1.invoiceService.createInvoiceFromEncounter(parseInt(encounterId), req.user.id);
            return (0, response_1.sendSuccess)(res, result, 'Tạo hóa đơn thành công', 201);
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, err.statusCode || 400);
        }
    }
    // GET /api/invoices — Danh sách hóa đơn
    async listInvoices(req, res) {
        try {
            const { page, limit, patientId, status, dateFrom, dateTo } = req.query;
            const result = await invoice_service_1.invoiceService.listInvoices({
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
                patientId: patientId ? parseInt(patientId) : undefined,
                status: status,
                dateFrom: dateFrom,
                dateTo: dateTo,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách hóa đơn thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // GET /api/invoices/my — Bệnh nhân xem hóa đơn của mình
    async getMyInvoices(req, res) {
        try {
            const { pool } = await Promise.resolve().then(() => __importStar(require('../../database/db')));
            const [patientRows] = await pool.execute('SELECT id FROM patients WHERE user_id = ? LIMIT 1', [req.user.id]);
            if (patientRows.length === 0)
                return (0, response_1.sendError)(res, 'Không tìm thấy hồ sơ bệnh nhân', 404);
            const { page, limit } = req.query;
            const result = await invoice_service_1.invoiceService.listInvoices({
                patientId: patientRows[0].id,
                page: page ? parseInt(page) : undefined,
                limit: limit ? parseInt(limit) : undefined,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy danh sách hóa đơn thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
    // GET /api/invoices/:id — Chi tiết hóa đơn
    async getInvoiceById(req, res) {
        try {
            const result = await invoice_service_1.invoiceService.getInvoiceById(parseInt(req.params.id));
            return (0, response_1.sendSuccess)(res, result, 'Lấy thông tin hóa đơn thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 404);
        }
    }
    // PATCH /api/invoices/:id/discount — Áp dụng giảm giá
    async applyDiscount(req, res) {
        try {
            const { discountAmount, note } = req.body;
            if (discountAmount === undefined || discountAmount < 0) {
                return (0, response_1.sendError)(res, 'discountAmount phải là số dương', 400);
            }
            const result = await invoice_service_1.invoiceService.applyDiscount(parseInt(req.params.id), parseFloat(discountAmount), note);
            return (0, response_1.sendSuccess)(res, result, 'Đã áp dụng giảm giá thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // POST /api/invoices/:id/payments — Ghi nhận thanh toán
    async recordPayment(req, res) {
        try {
            const { amount, method, referenceCode } = req.body;
            if (!amount || amount <= 0)
                return (0, response_1.sendError)(res, 'Số tiền thanh toán không hợp lệ', 400);
            if (!method)
                return (0, response_1.sendError)(res, 'Phương thức thanh toán là bắt buộc', 400);
            const validMethods = ['CASH', 'CARD', 'TRANSFER', 'INSURANCE'];
            if (!validMethods.includes(method)) {
                return (0, response_1.sendError)(res, `Phương thức thanh toán phải là: ${validMethods.join(', ')}`, 400);
            }
            const result = await invoice_service_1.invoiceService.recordPayment(parseInt(req.params.id), {
                amount: parseFloat(amount),
                method,
                referenceCode,
                receivedByUserId: req.user.id,
            });
            return (0, response_1.sendSuccess)(res, result, 'Ghi nhận thanh toán thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // DELETE /api/invoices/:id — Hủy hóa đơn
    async cancelInvoice(req, res) {
        try {
            const { reason } = req.body;
            if (!reason)
                return (0, response_1.sendError)(res, 'Lý do hủy là bắt buộc', 400);
            const result = await invoice_service_1.invoiceService.cancelInvoice(parseInt(req.params.id), reason);
            return (0, response_1.sendSuccess)(res, result, 'Đã hủy hóa đơn thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 400);
        }
    }
    // GET /api/invoices/stats/revenue — Thống kê doanh thu
    async getRevenueStats(req, res) {
        try {
            const today = new Date().toISOString().split('T')[0];
            const { dateFrom = today, dateTo = today } = req.query;
            const result = await invoice_service_1.invoiceService.getRevenueStats({
                dateFrom: dateFrom,
                dateTo: dateTo,
            });
            return (0, response_1.sendSuccess)(res, result, 'Lấy thống kê doanh thu thành công');
        }
        catch (err) {
            return (0, response_1.sendError)(res, err.message, 500);
        }
    }
}
exports.InvoiceController = InvoiceController;
exports.invoiceController = new InvoiceController();
