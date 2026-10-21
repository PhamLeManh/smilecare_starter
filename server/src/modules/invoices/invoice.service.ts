import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';

export class InvoiceService {
  // 1. TẠO HÓA ĐƠN TỪ PHIÊN KHÁM
  async createInvoiceFromEncounter(encounterId: number, createdByUserId: number) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra phiên khám
      const [encRows] = await connection.execute<RowDataPacket[]>(
        `SELECT e.id, e.patient_id, e.appointment_id, e.status
         FROM encounters e WHERE e.id = ? LIMIT 1`,
        [encounterId]
      );
      if (encRows.length === 0) throw new Error('Phiên khám không tồn tại');

      const encounter = encRows[0];

      // Kiểm tra đã có hóa đơn chưa
      const [existingInvoice] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM invoices WHERE encounter_id = ? LIMIT 1',
        [encounterId]
      );
      if (existingInvoice.length > 0) {
        throw new Error('Hóa đơn cho phiên khám này đã tồn tại');
      }

      // Lấy tất cả điều trị đã hoàn thành
      const [treatments] = await connection.execute<RowDataPacket[]>(
        `SELECT id, procedure_name, quantity, unit_price, total_amount
         FROM treatments
         WHERE encounter_id = ? AND status = 'COMPLETED'`,
        [encounterId]
      );

      if (treatments.length === 0) {
        throw new Error('Không có điều trị nào đã hoàn thành để lập hóa đơn');
      }

      // Tính tổng tiền
      const subtotal = treatments.reduce((sum: number, t: any) => sum + parseFloat(t.total_amount), 0);

      // Tạo mã hóa đơn
      const invoiceNumber = `INV-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-${Date.now().toString().slice(-6)}`;

      const [invoiceResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO invoices (encounter_id, patient_id, invoice_number, subtotal, discount_amount,
          tax_amount, total_amount, status, created_by)
         VALUES (?, ?, ?, ?, 0, 0, ?, 'PENDING', ?)`,
        [encounterId, encounter.patient_id, invoiceNumber, subtotal, subtotal, createdByUserId]
      );

      const invoiceId = invoiceResult.insertId;

      // Tạo invoice line items từ treatments
      for (const t of treatments) {
        await connection.execute(
          `INSERT INTO invoice_items (invoice_id, treatment_id, description, quantity, unit_price, total_amount)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [invoiceId, t.id, t.procedure_name, t.quantity, t.unit_price, t.total_amount]
        );
      }

      await connection.commit();
      return this.getInvoiceById(invoiceId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 2. LẤY CHI TIẾT HÓA ĐƠN
  async getInvoiceById(invoiceId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT i.*,
              p.patient_code, p.full_name as patient_name, p.phone as patient_phone,
              u_created.full_name as created_by_name
       FROM invoices i
       JOIN patients p ON i.patient_id = p.id
       LEFT JOIN users u_created ON i.created_by = u_created.id
       WHERE i.id = ?
       LIMIT 1`,
      [invoiceId]
    );

    if (rows.length === 0) throw new Error('Hóa đơn không tồn tại');

    // Lấy các dòng hóa đơn
    const [items] = await pool.execute<RowDataPacket[]>(
      `SELECT ii.*, t.tooth_code, t.tooth_surface
       FROM invoice_items ii
       LEFT JOIN treatments t ON ii.treatment_id = t.id
       WHERE ii.invoice_id = ?
       ORDER BY ii.id ASC`,
      [invoiceId]
    );

    // Lấy lịch sử thanh toán
    const [payments] = await pool.execute<RowDataPacket[]>(
      `SELECT p.*, u.full_name as received_by_name
       FROM payments p
       LEFT JOIN users u ON p.received_by = u.id
       WHERE p.invoice_id = ?
       ORDER BY p.payment_date DESC`,
      [invoiceId]
    );

    return {
      ...rows[0],
      items,
      payments,
    };
  }

  // 3. DANH SÁCH HÓA ĐƠN
  async listInvoices(params: {
    page?: number;
    limit?: number;
    patientId?: number;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE 1=1';
    const args: any[] = [];

    if (params.patientId) { where += ' AND i.patient_id = ?'; args.push(params.patientId); }
    if (params.status) { where += ' AND i.status = ?'; args.push(params.status); }
    if (params.dateFrom) { where += ' AND DATE(i.created_at) >= ?'; args.push(params.dateFrom); }
    if (params.dateTo) { where += ' AND DATE(i.created_at) <= ?'; args.push(params.dateTo); }

    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM invoices i ${where}`,
      args
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT i.id, i.invoice_number, i.subtotal, i.discount_amount, i.total_amount,
              i.status, i.paid_amount, i.created_at,
              p.patient_code, p.full_name as patient_name, p.phone as patient_phone
       FROM invoices i
       JOIN patients p ON i.patient_id = p.id
       ${where}
       ORDER BY i.created_at DESC
       LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 4. ÁP DỤNG GIẢM GIÁ
  async applyDiscount(invoiceId: number, discountAmount: number, note?: string) {
    const [inv] = await pool.execute<RowDataPacket[]>(
      'SELECT id, subtotal, tax_amount, status FROM invoices WHERE id = ? LIMIT 1',
      [invoiceId]
    );
    if (inv.length === 0) throw new Error('Hóa đơn không tồn tại');
    if (inv[0].status === 'PAID') throw new Error('Không thể chỉnh sửa hóa đơn đã thanh toán');
    if (discountAmount > inv[0].subtotal) throw new Error('Số tiền giảm giá không được vượt quá tổng tiền dịch vụ');

    const newTotal = parseFloat(inv[0].subtotal) - discountAmount + parseFloat(inv[0].tax_amount);

    await pool.execute(
      `UPDATE invoices SET discount_amount = ?, total_amount = ?, discount_note = ?, updated_at = NOW()
       WHERE id = ?`,
      [discountAmount, newTotal, note || null, invoiceId]
    );

    return this.getInvoiceById(invoiceId);
  }

  // 5. GHI NHẬN THANH TOÁN
  async recordPayment(invoiceId: number, data: {
    amount: number;
    method: 'CASH' | 'CARD' | 'TRANSFER' | 'INSURANCE';
    referenceCode?: string;
    receivedByUserId: number;
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [inv] = await connection.execute<RowDataPacket[]>(
        'SELECT id, total_amount, paid_amount, status FROM invoices WHERE id = ? FOR UPDATE',
        [invoiceId]
      );
      if (inv.length === 0) throw new Error('Hóa đơn không tồn tại');
      if (inv[0].status === 'PAID') throw new Error('Hóa đơn này đã được thanh toán đầy đủ');
      if (inv[0].status === 'CANCELLED') throw new Error('Hóa đơn đã bị hủy');

      const remaining = parseFloat(inv[0].total_amount) - parseFloat(inv[0].paid_amount);
      if (data.amount > remaining + 0.01) {
        throw new Error(`Số tiền thanh toán (${data.amount}) vượt quá số tiền còn lại (${remaining.toFixed(0)})`);
      }

      // Ghi nhận thanh toán
      await connection.execute(
        `INSERT INTO payments (invoice_id, amount, method, reference_code, received_by, payment_date)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [invoiceId, data.amount, data.method, data.referenceCode || null, data.receivedByUserId]
      );

      const newPaidAmount = parseFloat(inv[0].paid_amount) + data.amount;
      const totalAmount = parseFloat(inv[0].total_amount);
      const newStatus = newPaidAmount >= totalAmount - 0.01 ? 'PAID' : 'PARTIAL';

      await connection.execute(
        `UPDATE invoices SET paid_amount = ?, status = ?, 
          paid_at = ${newStatus === 'PAID' ? 'NOW()' : 'paid_at'},
          updated_at = NOW()
         WHERE id = ?`,
        [newPaidAmount, newStatus, invoiceId]
      );

      await connection.commit();
      return this.getInvoiceById(invoiceId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 6. HỦY HÓA ĐƠN
  async cancelInvoice(invoiceId: number, reason: string) {
    const [inv] = await pool.execute<RowDataPacket[]>(
      'SELECT id, status, paid_amount FROM invoices WHERE id = ? LIMIT 1',
      [invoiceId]
    );
    if (inv.length === 0) throw new Error('Hóa đơn không tồn tại');
    if (inv[0].status === 'PAID') throw new Error('Không thể hủy hóa đơn đã thanh toán đầy đủ');
    if (parseFloat(inv[0].paid_amount) > 0) {
      throw new Error('Hóa đơn đã có thanh toán một phần. Vui lòng hoàn tiền trước khi hủy');
    }

    await pool.execute(
      `UPDATE invoices SET status = 'CANCELLED', cancel_reason = ?, updated_at = NOW() WHERE id = ?`,
      [reason, invoiceId]
    );
    return { message: 'Đã hủy hóa đơn thành công' };
  }

  // 7. THỐNG KÊ DOANH THU (Admin)
  async getRevenueStats(params: { dateFrom: string; dateTo: string }) {
    const [daily] = await pool.execute<RowDataPacket[]>(
      `SELECT DATE(paid_at) as date, SUM(paid_amount) as revenue, COUNT(*) as invoices
       FROM invoices
       WHERE status = 'PAID' AND DATE(paid_at) BETWEEN ? AND ?
       GROUP BY DATE(paid_at)
       ORDER BY date ASC`,
      [params.dateFrom, params.dateTo]
    );

    const [summary] = await pool.execute<RowDataPacket[]>(
      `SELECT 
         SUM(CASE WHEN status = 'PAID' THEN paid_amount ELSE 0 END) as total_revenue,
         COUNT(CASE WHEN status = 'PAID' THEN 1 END) as paid_count,
         COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_count,
         COUNT(CASE WHEN status = 'PARTIAL' THEN 1 END) as partial_count,
         SUM(CASE WHEN status IN ('PENDING', 'PARTIAL') THEN (total_amount - paid_amount) ELSE 0 END) as outstanding_amount
       FROM invoices
       WHERE DATE(created_at) BETWEEN ? AND ?`,
      [params.dateFrom, params.dateTo]
    );

    const [byMethod] = await pool.execute<RowDataPacket[]>(
      `SELECT method, SUM(amount) as total, COUNT(*) as count
       FROM payments
       WHERE DATE(payment_date) BETWEEN ? AND ?
       GROUP BY method`,
      [params.dateFrom, params.dateTo]
    );

    return {
      daily,
      summary: summary[0],
      byPaymentMethod: byMethod,
    };
  }
}

export const invoiceService = new InvoiceService();
