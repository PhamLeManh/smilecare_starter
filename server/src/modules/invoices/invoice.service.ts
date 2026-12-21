import crypto from 'crypto';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';
import { mailService } from '../../shared/mail.service';

export class InvoiceService {
  private generateInvoiceNumber(encounterId?: number): string {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    return encounterId ? `INV-${ym}-${String(encounterId).padStart(3, '0')}${rand}` : `INV-${ym}-${Date.now().toString().slice(-6)}`;
  }

  // Gửi email hóa đơn + ảnh VietQR tới Gmail bệnh nhân (không làm hỏng transaction nếu SMTP lỗi)
  async sendInvoiceEmailNotification(invoiceId: number) {
    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT i.*,
                p.patient_code, p.full_name AS patient_name,
                COALESCE(NULLIF(TRIM(p.email), ''), NULLIF(TRIM(up.email), '')) AS patient_email,
                e.diagnosis,
                ud.full_name AS dentist_name
         FROM invoices i
         JOIN patients p ON i.patient_id = p.id
         LEFT JOIN users up ON p.user_id = up.id
         LEFT JOIN encounters e ON i.encounter_id = e.id
         LEFT JOIN dentists d ON e.dentist_id = d.id
         LEFT JOIN users ud ON d.user_id = ud.id
         WHERE i.id = ?
         LIMIT 1`,
        [invoiceId]
      );

      if (rows.length === 0) {
        return {
          attempted: false,
          sent: false,
          mode: 'skipped' as const,
          recipientEmail: null as string | null,
          message: 'Không tìm thấy hóa đơn để gửi email',
        };
      }

      const inv = rows[0];
      const recipientEmail = inv.patient_email ? String(inv.patient_email).trim() : '';
      if (!recipientEmail) {
        return {
          attempted: false,
          sent: false,
          mode: 'no_email' as const,
          recipientEmail: null as string | null,
          message: 'Bệnh nhân chưa có địa chỉ Gmail nên chưa thể gửi email hóa đơn',
        };
      }

      const [items] = await pool.execute<RowDataPacket[]>(
        `SELECT ii.description, ii.quantity, ii.unit_price, ii.total_amount,
                t.tooth_code, t.tooth_surface
         FROM invoice_items ii
         LEFT JOIN treatments t ON ii.treatment_id = t.id
         WHERE ii.invoice_id = ?
         ORDER BY ii.id ASC`,
        [invoiceId]
      );

      const mailResult = await mailService.sendInvoiceEmail({
        toEmail: recipientEmail,
        patientName: inv.patient_name || 'Quý khách',
        patientCode: inv.patient_code || undefined,
        invoiceNumber: inv.invoice_number,
        dentistName: inv.dentist_name || undefined,
        diagnosis: inv.diagnosis || undefined,
        subtotal: Number(inv.subtotal || 0),
        discountAmount: Number(inv.discount_amount || 0),
        totalAmount: Number(inv.total_amount || 0),
        paidAmount: Number(inv.paid_amount || 0),
        status: inv.status,
        items: items.map((it) => ({
          description: it.description,
          toothCode: it.tooth_code,
          toothSurface: it.tooth_surface,
          quantity: Number(it.quantity || 1),
          unitPrice: Number(it.unit_price || 0),
          totalAmount: Number(it.total_amount || 0),
        })),
      });

      return {
        attempted: true,
        sent: mailResult.sent,
        mode: mailResult.mode,
        recipientEmail,
        message: mailResult.sent
          ? `Đã gửi hóa đơn & mã QR thanh toán tới Gmail ${recipientEmail}`
          : `Chưa gửi được email hóa đơn tới ${recipientEmail} (${mailResult.errorMessage || 'chưa cấu hình email'})`,
      };
    } catch (err: any) {
      console.warn('[Invoice Email Notification Warning]', err?.message || err);
      return {
        attempted: true,
        sent: false,
        mode: 'failed' as const,
        recipientEmail: null as string | null,
        message: `Lỗi gửi email hóa đơn: ${err?.message || 'Không xác định'}`,
      };
    }
  }

  // 1. TẠO HÓA ĐƠN TỪ PHIÊN KHÁM (hỗ trợ tự fallback sang dịch vụ lịch hẹn nếu bác sĩ chưa thêm thủ thuật lẻ)
  async createInvoiceFromEncounter(
    encounterId: number,
    createdByUserId: number | null,
    options: { sendEmail?: boolean; allowServiceFallback?: boolean; returnExistingIfFound?: boolean } = {}
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra phiên khám
      const [encRows] = await connection.execute<RowDataPacket[]>(
        `SELECT e.id, e.patient_id, e.appointment_id, e.status,
                a.service_id AS appointment_service_id,
                s.name AS appointment_service_name,
                s.price AS appointment_service_price
         FROM encounters e
         LEFT JOIN appointments a ON e.appointment_id = a.id
         LEFT JOIN services s ON a.service_id = s.id
         WHERE e.id = ?
         LIMIT 1`,
        [encounterId]
      );
      if (encRows.length === 0) throw new Error('Phiên khám không tồn tại');

      const encounter = encRows[0];

      // Kiểm tra đã có hóa đơn chưa (loại trừ hóa đơn đã hủy)
      const [existingInvoice] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM invoices WHERE encounter_id = ? AND status != 'CANCELLED' LIMIT 1`,
        [encounterId]
      );
      if (existingInvoice.length > 0) {
        if (options.returnExistingIfFound) {
          await connection.commit();
          return this.getInvoiceById(Number(existingInvoice[0].id));
        }
        throw new Error('Hóa đơn cho phiên khám này đã tồn tại');
      }

      // Lấy tất cả điều trị đã hoàn thành
      let [treatments] = await connection.execute<RowDataPacket[]>(
        `SELECT id, procedure_name, quantity, unit_price, total_amount
         FROM treatments
         WHERE encounter_id = ? AND status = 'COMPLETED'`,
        [encounterId]
      );

      // Nếu bác sĩ chưa nhập thủ thuật riêng nhưng buổi khám gắn dịch vụ từ lịch hẹn -> tự động ghi nhận thủ thuật từ dịch vụ đó
      if (
        treatments.length === 0 &&
        options.allowServiceFallback !== false &&
        encounter.appointment_service_id &&
        Number(encounter.appointment_service_price || 0) >= 0
      ) {
        const srvPrice = Number(encounter.appointment_service_price || 0);
        const srvName = encounter.appointment_service_name || 'Khám & Điều trị nha khoa';
        const [insTreat] = await connection.execute<ResultSetHeader>(
          `INSERT INTO treatments (
             encounter_id, service_id, procedure_name, procedure_note,
             quantity, unit_price, total_amount, status
           ) VALUES (?, ?, ?, 'Tự động ghi nhận từ dịch vụ đặt lịch khi hoàn tất khám', 1, ?, ?, 'COMPLETED')`,
          [encounterId, encounter.appointment_service_id, srvName, srvPrice, srvPrice]
        );
        treatments = [
          {
            id: insTreat.insertId,
            procedure_name: srvName,
            quantity: 1,
            unit_price: srvPrice,
            total_amount: srvPrice,
          } as RowDataPacket,
        ];
      }

      if (treatments.length === 0) {
        throw new Error('Không có điều trị nào đã hoàn thành để lập hóa đơn');
      }

      // Tính tổng tiền
      const subtotal = treatments.reduce((sum: number, t: any) => sum + parseFloat(t.total_amount), 0);

      // Tạo mã hóa đơn
      const invoiceNumber = this.generateInvoiceNumber(encounterId);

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

      const createdInvoice = await this.getInvoiceById(invoiceId);
      let emailNotification: any = undefined;
      if (options.sendEmail !== false) {
        emailNotification = await this.sendInvoiceEmailNotification(invoiceId);
      }

      return {
        ...createdInvoice,
        ...(emailNotification ? { emailNotification } : {}),
      };
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // Tự động lập hóa đơn + gửi Gmail khi bác sĩ kết thúc bệnh án (không ném lỗi nếu bệnh án miễn phí 0 thủ thuật)
  async autoCreateAndNotifyForEncounter(encounterId: number, createdByUserId: number | null) {
    try {
      const [existing] = await pool.execute<RowDataPacket[]>(
        `SELECT id FROM invoices WHERE encounter_id = ? AND status != 'CANCELLED' LIMIT 1`,
        [encounterId]
      );
      if (existing.length > 0) {
        const inv = await this.getInvoiceById(Number(existing[0].id));
        return { invoice: inv, emailNotification: null };
      }

      const created: any = await this.createInvoiceFromEncounter(encounterId, createdByUserId, {
        sendEmail: true,
        allowServiceFallback: true,
        returnExistingIfFound: true,
      });

      const { emailNotification, ...invoice } = created;
      return { invoice, emailNotification: emailNotification || null };
    } catch (err: any) {
      if (err?.message?.includes('Không có điều trị nào đã hoàn thành')) {
        return { invoice: null, emailNotification: null };
      }
      console.warn('[Auto Invoice Warning]', err?.message || err);
      return { invoice: null, emailNotification: null };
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

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT i.id, i.encounter_id, i.patient_id, i.invoice_number, i.subtotal, i.discount_amount,
              i.discount_note, i.tax_amount, i.total_amount, i.status, i.paid_amount, i.paid_at,
              i.transfer_reported_at, i.transfer_reported_ref, i.created_at,
              p.patient_code, p.full_name as patient_name, p.phone as patient_phone,
              COALESCE(NULLIF(TRIM(p.email), ''), NULLIF(TRIM(up.email), '')) AS patient_email,
              e.diagnosis, ud.full_name AS dentist_name
       FROM invoices i
       JOIN patients p ON i.patient_id = p.id
       LEFT JOIN users up ON p.user_id = up.id
       LEFT JOIN encounters e ON i.encounter_id = e.id
       LEFT JOIN dentists d ON e.dentist_id = d.id
       LEFT JOIN users ud ON d.user_id = ud.id
       ${where}
       ORDER BY
         CASE WHEN i.transfer_reported_at IS NOT NULL AND i.status IN ('PENDING', 'PARTIAL') THEN 0 ELSE 1 END ASC,
         FIELD(i.status, 'PENDING', 'PARTIAL', 'PAID', 'CANCELLED'),
         i.created_at DESC
       LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    if (rows.length > 0) {
      const invoiceIds = rows.map((r) => r.id);
      const placeholders = invoiceIds.map(() => '?').join(',');
      const [itemRows] = await pool.query<RowDataPacket[]>(
        `SELECT ii.*, t.tooth_code, t.tooth_surface
         FROM invoice_items ii
         LEFT JOIN treatments t ON ii.treatment_id = t.id
         WHERE ii.invoice_id IN (${placeholders})
         ORDER BY ii.id ASC`,
        invoiceIds
      );
      for (const row of rows) {
        row.items = itemRows.filter((it) => Number(it.invoice_id) === Number(row.id));
      }
    }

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

      await connection.execute(
        `INSERT INTO audit_logs (user_id, action, entity_name, entity_id, new_values)
         VALUES (?, ?, 'invoices', ?, ?)`,
        [
          data.receivedByUserId,
          newStatus === 'PAID' ? 'PAYMENT_CONFIRMED' : 'PAYMENT_RECORDED',
          invoiceId,
          JSON.stringify({ amount: data.amount, method: data.method, status: newStatus, referenceCode: data.referenceCode || null }),
        ]
      );

      await connection.commit();
      const updated = await this.getInvoiceById(invoiceId);
      if (newStatus === 'PAID') {
        const emailNotification = await this.sendInvoiceEmailNotification(invoiceId);
        return { ...updated, emailNotification };
      }
      return updated;
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 5.1 BỆNH NHÂN BÁO ĐÃ CHUYỂN KHOẢN (Chờ lễ tân kiểm tra tiền & xác nhận)
  async reportTransferByPatient(invoiceId: number, userId: number, referenceCode?: string) {
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (patRows.length === 0) {
      throw new Error('Không tìm thấy hồ sơ bệnh nhân');
    }

    const [invRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, patient_id, invoice_number, status FROM invoices WHERE id = ? LIMIT 1',
      [invoiceId]
    );
    if (invRows.length === 0) {
      throw new Error('Hóa đơn không tồn tại');
    }
    if (Number(invRows[0].patient_id) !== Number(patRows[0].id)) {
      const err: any = new Error('Bạn không có quyền thao tác hóa đơn của bệnh nhân khác');
      err.statusCode = 403;
      throw err;
    }
    if (invRows[0].status === 'PAID') {
      throw new Error('Hóa đơn này đã được xác nhận thanh toán đầy đủ rồi');
    }
    if (invRows[0].status === 'CANCELLED') {
      throw new Error('Hóa đơn đã bị hủy');
    }

    const ref = referenceCode ? referenceCode.trim().slice(0, 100) : null;
    await pool.execute(
      `UPDATE invoices
       SET transfer_reported_at = NOW(),
           transfer_reported_ref = COALESCE(?, transfer_reported_ref),
           updated_at = NOW()
       WHERE id = ?`,
      [ref, invoiceId]
    );

    await pool.execute(
      `INSERT INTO audit_logs (user_id, action, entity_name, entity_id, new_values)
       VALUES (?, 'PATIENT_REPORTED_TRANSFER', 'invoices', ?, ?)`,
      [userId, invoiceId, JSON.stringify({ invoiceNumber: invRows[0].invoice_number, referenceCode: ref })]
    );

    return this.getInvoiceById(invoiceId);
  }

  // 5.2 LỄ TÂN / ADMIN XÁC NHẬN ĐÃ NHẬN TIỀN & ĐÁNH DẤU ĐÃ THANH TOÁN (TOÀN BỘ SỐ DƯ)
  async confirmFullPayment(
    invoiceId: number,
    receivedByUserId: number,
    data: {
      method?: 'CASH' | 'CARD' | 'TRANSFER' | 'INSURANCE';
      referenceCode?: string;
      notes?: string;
    } = {}
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [invRows] = await connection.execute<RowDataPacket[]>(
        `SELECT id, invoice_number, encounter_id, total_amount, paid_amount, status, transfer_reported_ref
         FROM invoices
         WHERE id = ?
         FOR UPDATE`,
        [invoiceId]
      );
      if (invRows.length === 0) throw new Error('Hóa đơn không tồn tại');

      const inv = invRows[0];
      if (inv.status === 'PAID') throw new Error('Hóa đơn này đã ở trạng thái Đã thanh toán');
      if (inv.status === 'CANCELLED') throw new Error('Hóa đơn đã bị hủy, không thể xác nhận thanh toán');

      const totalAmount = parseFloat(inv.total_amount || 0);
      const paidAmount = parseFloat(inv.paid_amount || 0);
      const remaining = Math.max(0, totalAmount - paidAmount);
      const method = data.method || 'TRANSFER';
      const referenceCode = data.referenceCode?.trim() || inv.transfer_reported_ref || null;
      const notes = data.notes?.trim() || 'Lễ tân xác nhận đã nhận đủ thanh toán';

      if (remaining > 0.01) {
        await connection.execute(
          `INSERT INTO payments (invoice_id, amount, method, reference_code, received_by, payment_date, notes)
           VALUES (?, ?, ?, ?, ?, NOW(), ?)`,
          [invoiceId, remaining, method, referenceCode, receivedByUserId, notes]
        );
      }

      await connection.execute(
        `UPDATE invoices
         SET paid_amount = total_amount,
             status = 'PAID',
             paid_at = NOW(),
             updated_at = NOW()
         WHERE id = ?`,
        [invoiceId]
      );

      await connection.execute(
        `INSERT INTO audit_logs (user_id, action, entity_name, entity_id, new_values)
         VALUES (?, 'PAYMENT_CONFIRMED', 'invoices', ?, ?)`,
        [
          receivedByUserId,
          invoiceId,
          JSON.stringify({
            invoiceNumber: inv.invoice_number,
            amountConfirmed: remaining,
            method,
            referenceCode,
          }),
        ]
      );

      await connection.commit();
      const updated = await this.getInvoiceById(invoiceId);
      const emailNotification = await this.sendInvoiceEmailNotification(invoiceId);
      return { ...updated, emailNotification };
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
