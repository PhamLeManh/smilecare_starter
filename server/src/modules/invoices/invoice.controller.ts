import { Request, Response } from 'express';
import { pool } from '../../database/db';
import { invoiceService } from './invoice.service';
import { sendSuccess, sendError } from '../../shared/response';

export class InvoiceController {
  // POST /api/invoices — Tạo hóa đơn từ encounter
  async createInvoice(req: Request, res: Response): Promise<any> {
    try {
      const { encounterId } = req.body;
      if (!encounterId) return sendError(res, 'encounterId là bắt buộc', 400);
      const result = await invoiceService.createInvoiceFromEncounter(
        parseInt(encounterId),
        req.user!.id,
        { sendEmail: true, allowServiceFallback: true }
      );
      return sendSuccess(res, result, 'Tạo hóa đơn thành công', 201);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // POST /api/invoices/:id/send-email — Gửi lại hóa đơn kèm VietQR về Gmail bệnh nhân
  async resendInvoiceEmail(req: Request, res: Response): Promise<any> {
    try {
      const invoiceId = parseInt(req.params.id, 10);
      if (isNaN(invoiceId) || invoiceId <= 0) {
        return sendError(res, 'ID hóa đơn không hợp lệ', 400);
      }
      const emailResult = await invoiceService.sendInvoiceEmailNotification(invoiceId);
      return sendSuccess(res, emailResult, emailResult.message);
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // GET /api/invoices — Danh sách hóa đơn
  async listInvoices(req: Request, res: Response): Promise<any> {
    try {
      const { page, limit, patientId, status, dateFrom, dateTo } = req.query;
      const result = await invoiceService.listInvoices({
        page: page ? parseInt(page as string) : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
        patientId: patientId ? parseInt(patientId as string) : undefined,
        status: status as string,
        dateFrom: dateFrom as string,
        dateTo: dateTo as string,
      });
      return sendSuccess(res, result, 'Lấy danh sách hóa đơn thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }

  // GET /api/invoices/my — Bệnh nhân xem hóa đơn của mình
  async getMyInvoices(req: Request, res: Response): Promise<any> {
    try {
      const [patientRows] = await pool.execute<any[]>(
        'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
        [req.user!.id]
      );
      if (patientRows.length === 0) return sendError(res, 'Không tìm thấy hồ sơ bệnh nhân', 404);

      const { page, limit } = req.query;
      const result = await invoiceService.listInvoices({
        patientId: patientRows[0].id,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      return sendSuccess(res, result, 'Lấy danh sách hóa đơn thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }

  // GET /api/invoices/:id — Chi tiết hóa đơn (kiểm tra quyền sở hữu đối với bệnh nhân)
  async getInvoiceById(req: Request, res: Response): Promise<any> {
    try {
      const invoiceId = parseInt(req.params.id, 10);
      if (isNaN(invoiceId) || invoiceId <= 0) {
        return sendError(res, 'ID hóa đơn không hợp lệ', 400);
      }

      const result = (await invoiceService.getInvoiceById(invoiceId)) as any;

      if (req.user?.role === 'PATIENT') {
        const [patientRows] = await pool.execute<any[]>(
          'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
          [req.user.id]
        );
        if (patientRows.length === 0 || Number(patientRows[0].id) !== Number(result.patient_id)) {
          return sendError(res, 'Bạn không có quyền xem hóa đơn của bệnh nhân khác', 403);
        }
      }

      return sendSuccess(res, result, 'Lấy thông tin hóa đơn thành công');
    } catch (err: any) {
      return sendError(res, err.message, 404);
    }
  }

  // PATCH /api/invoices/:id/discount — Áp dụng giảm giá
  async applyDiscount(req: Request, res: Response): Promise<any> {
    try {
      const { discountAmount, note } = req.body;
      if (discountAmount === undefined || discountAmount < 0) {
        return sendError(res, 'discountAmount phải là số dương', 400);
      }
      const result = await invoiceService.applyDiscount(
        parseInt(req.params.id),
        parseFloat(discountAmount),
        note
      );
      return sendSuccess(res, result, 'Đã áp dụng giảm giá thành công');
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // POST /api/invoices/:id/payments — Ghi nhận thanh toán
  async recordPayment(req: Request, res: Response): Promise<any> {
    try {
      const { amount, method, referenceCode } = req.body;
      if (!amount || amount <= 0) return sendError(res, 'Số tiền thanh toán không hợp lệ', 400);
      if (!method) return sendError(res, 'Phương thức thanh toán là bắt buộc', 400);

      const validMethods = ['CASH', 'CARD', 'TRANSFER', 'INSURANCE'];
      if (!validMethods.includes(method)) {
        return sendError(res, `Phương thức thanh toán phải là: ${validMethods.join(', ')}`, 400);
      }

      const result = await invoiceService.recordPayment(parseInt(req.params.id), {
        amount: parseFloat(amount),
        method,
        referenceCode,
        receivedByUserId: req.user!.id,
      });
      return sendSuccess(res, result, 'Ghi nhận thanh toán thành công');
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // POST /api/invoices/:id/report-transfer — Bệnh nhân báo đã chuyển khoản VietQR
  async reportTransfer(req: Request, res: Response): Promise<any> {
    try {
      const invoiceId = parseInt(req.params.id, 10);
      if (isNaN(invoiceId) || invoiceId <= 0) {
        return sendError(res, 'ID hóa đơn không hợp lệ', 400);
      }
      const result = await invoiceService.reportTransferByPatient(
        invoiceId,
        req.user!.id,
        req.body?.referenceCode
      );
      return sendSuccess(res, result, 'Đã gửi thông báo chuyển khoản tới Lễ tân để kiểm tra & xác nhận');
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // POST /api/invoices/:id/confirm-paid — Lễ tân / Admin xác nhận đã nhận tiền -> Đã thanh toán
  async confirmPaid(req: Request, res: Response): Promise<any> {
    try {
      const invoiceId = parseInt(req.params.id, 10);
      if (isNaN(invoiceId) || invoiceId <= 0) {
        return sendError(res, 'ID hóa đơn không hợp lệ', 400);
      }
      const method = req.body?.method;
      const validMethods = ['CASH', 'CARD', 'TRANSFER', 'INSURANCE'];
      if (method && !validMethods.includes(method)) {
        return sendError(res, `Phương thức thanh toán phải là: ${validMethods.join(', ')}`, 400);
      }

      const result: any = await invoiceService.confirmFullPayment(invoiceId, req.user!.id, {
        method,
        referenceCode: req.body?.referenceCode,
        notes: req.body?.notes,
      });
      const mailNote = result?.emailNotification?.sent ? ' và đã gửi biên nhận về Gmail bệnh nhân' : '';
      return sendSuccess(res, result, `Đã xác nhận hóa đơn ĐÃ THANH TOÁN${mailNote}`);
    } catch (err: any) {
      return sendError(res, err.message, err.statusCode || 400);
    }
  }

  // DELETE /api/invoices/:id — Hủy hóa đơn
  async cancelInvoice(req: Request, res: Response): Promise<any> {
    try {
      const { reason } = req.body;
      if (!reason) return sendError(res, 'Lý do hủy là bắt buộc', 400);
      const result = await invoiceService.cancelInvoice(parseInt(req.params.id), reason);
      return sendSuccess(res, result, 'Đã hủy hóa đơn thành công');
    } catch (err: any) {
      return sendError(res, err.message, 400);
    }
  }

  // GET /api/invoices/stats/revenue — Thống kê doanh thu
  async getRevenueStats(req: Request, res: Response): Promise<any> {
    try {
      const today = new Date().toISOString().split('T')[0];
      const { dateFrom = today, dateTo = today } = req.query;
      const result = await invoiceService.getRevenueStats({
        dateFrom: dateFrom as string,
        dateTo: dateTo as string,
      });
      return sendSuccess(res, result, 'Lấy thống kê doanh thu thành công');
    } catch (err: any) {
      return sendError(res, err.message, 500);
    }
  }
}

export const invoiceController = new InvoiceController();
