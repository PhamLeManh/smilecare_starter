import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';
import { AuthUser } from '../../shared/types';
import { invoiceService } from '../invoices/invoice.service';

export interface VitalSignsInput {
  bloodPressure?: string;
  pulse?: number | string;
  temperature?: number | string;
  weight?: number | string;
}

export class EncounterService {
  // 1. TẠO PHIÊN KHÁM MỚI (Từ lịch hẹn hoặc khám trực tiếp theo bệnh nhân)
  async createEncounter(data: {
    appointmentId?: number;
    dentistId: number;
    patientId: number;
    isAdmin?: boolean;
    chiefComplaint?: string;
    vitalSigns?: VitalSignsInput;
    diagnosis?: string;
    treatmentPlan?: string;
    clinicalNotes?: string;
    nextAppointmentNote?: string;
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra bệnh nhân tồn tại
      const [patRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM patients WHERE id = ? LIMIT 1',
        [data.patientId]
      );
      if (patRows.length === 0) {
        throw new Error('Hồ sơ bệnh nhân không tồn tại');
      }

      let effectiveDentistId = data.dentistId;

      // Nếu gắn với lịch hẹn, kiểm tra hợp lệ và kiểm tra trùng
      if (data.appointmentId) {
        const [apptRows] = await connection.execute<RowDataPacket[]>(
          `SELECT a.id, a.patient_id, a.dentist_id, a.status, a.chief_complaint, a.notes
           FROM appointments a
           WHERE a.id = ?
           LIMIT 1`,
          [data.appointmentId]
        );

        if (apptRows.length === 0) {
          throw new Error('Lịch hẹn không tồn tại');
        }

        const apt = apptRows[0];
        if (Number(apt.patient_id) !== Number(data.patientId)) {
          throw new Error('Lịch hẹn không khớp với bệnh nhân đã chọn');
        }
        if (!data.isAdmin && Number(apt.dentist_id) !== Number(data.dentistId)) {
          throw new Error('Bạn không phải bác sĩ phụ trách lịch hẹn này');
        }
        if (apt.status === 'CANCELLED') {
          throw new Error('Không thể tạo bệnh án cho lịch hẹn đã hủy');
        }

        effectiveDentistId = Number(apt.dentist_id);

        const [existingEnc] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM encounters WHERE appointment_id = ? LIMIT 1',
          [data.appointmentId]
        );
        if (existingEnc.length > 0) {
          throw new Error(`Phiên khám cho lịch hẹn này đã tồn tại (Mã bệnh án #${existingEnc[0].id})`);
        }
      }

      const vitalSignsJson = data.vitalSigns ? JSON.stringify(data.vitalSigns) : null;

      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO encounters (
           appointment_id, dentist_id, patient_id, chief_complaint, vital_signs_json,
           diagnosis, treatment_plan, clinical_notes, next_appointment_note, status, started_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS', NOW())`,
        [
          data.appointmentId || null,
          effectiveDentistId,
          data.patientId,
          data.chiefComplaint?.trim() || null,
          vitalSignsJson,
          data.diagnosis?.trim() || null,
          data.treatmentPlan?.trim() || null,
          data.clinicalNotes?.trim() || null,
          data.nextAppointmentNote?.trim() || null,
        ]
      );

      if (data.appointmentId) {
        await connection.execute(
          `UPDATE appointments
           SET status = CASE WHEN status IN ('COMPLETED', 'CANCELLED') THEN status ELSE 'IN_PROGRESS' END,
               checked_in_at = COALESCE(checked_in_at, NOW())
           WHERE id = ?`,
          [data.appointmentId]
        );

        await connection.execute(
          `UPDATE queue_entries
           SET status = CASE WHEN status IN ('WAITING', 'CALLED') THEN 'SERVING' ELSE status END,
               service_start_time = COALESCE(service_start_time, NOW())
           WHERE appointment_id = ? AND queue_date = CURDATE()`,
          [data.appointmentId]
        );
      }

      await connection.commit();
      return this.getEncounterById(result.insertId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 2. DANH SÁCH PHIÊN KHÁM (Bác sĩ / Lễ tân / Admin)
  async listEncounters(
    currentUser: AuthUser,
    dentistId: number | null,
    filters: {
      patientId?: number;
      appointmentId?: number;
      status?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(50, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE 1=1';
    const params: any[] = [];

    // Nếu là bác sĩ xem danh sách chung (không lọc theo patientId cụ thể) thì chỉ lấy ca của bác sĩ đó
    if (currentUser.role === 'DENTIST' && dentistId && !filters.patientId) {
      where += ' AND e.dentist_id = ?';
      params.push(dentistId);
    }

    if (filters.patientId) {
      where += ' AND e.patient_id = ?';
      params.push(filters.patientId);
    }

    if (filters.appointmentId) {
      where += ' AND e.appointment_id = ?';
      params.push(filters.appointmentId);
    }

    if (filters.status && ['IN_PROGRESS', 'COMPLETED'].includes(filters.status)) {
      where += ' AND e.status = ?';
      params.push(filters.status);
    }

    if (filters.search && filters.search.trim()) {
      const like = `%${filters.search.trim()}%`;
      where += ' AND (p.full_name LIKE ? OR p.patient_code LIKE ? OR p.phone LIKE ? OR e.diagnosis LIKE ?)';
      params.push(like, like, like, like);
    }

    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM encounters e
       JOIN patients p ON e.patient_id = p.id
       ${where}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT e.*,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone, p.gender, p.dob,
              up.avatar_url AS patient_avatar_url,
              u.full_name AS dentist_name, d.specialty AS dentist_specialty,
              a.appointment_code, a.appointment_date, a.start_time, a.end_time,
              s.name AS service_name,
              (SELECT COUNT(*) FROM treatments t WHERE t.encounter_id = e.id AND t.status != 'CANCELLED') AS treatment_count,
              (SELECT COUNT(*) FROM prescriptions rx WHERE rx.encounter_id = e.id) AS prescription_count,
              (SELECT COALESCE(SUM(t.total_amount), 0) FROM treatments t WHERE t.encounter_id = e.id AND t.status != 'CANCELLED') AS total_treatment_amount
       FROM encounters e
       JOIN patients p ON e.patient_id = p.id
       LEFT JOIN users up ON p.user_id = up.id
       JOIN dentists d ON e.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       LEFT JOIN appointments a ON e.appointment_id = a.id
       LEFT JOIN services s ON a.service_id = s.id
       ${where}
       ORDER BY FIELD(e.status, 'IN_PROGRESS', 'COMPLETED'), e.started_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 3. XEM CHI TIẾT PHIÊN KHÁM (kèm thủ thuật, đơn thuốc, sơ đồ răng)
  async getEncounterById(encounterId: number, currentUser?: AuthUser) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT e.*,
              p.user_id AS patient_user_id,
              p.patient_code, p.full_name AS patient_name, p.gender, p.dob,
              p.phone AS patient_phone, p.blood_type, p.allergies, p.chronic_conditions,
              up.avatar_url AS patient_avatar_url,
              u.full_name AS dentist_name, d.specialty AS dentist_specialty,
              a.appointment_code, a.appointment_date, a.start_time, a.end_time,
              s.name AS service_name
       FROM encounters e
       JOIN patients p ON e.patient_id = p.id
       LEFT JOIN users up ON p.user_id = up.id
       JOIN dentists d ON e.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       LEFT JOIN appointments a ON e.appointment_id = a.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE e.id = ?
       LIMIT 1`,
      [encounterId]
    );

    if (rows.length === 0) {
      const err: any = new Error('Phiên khám không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    const encounter = rows[0];
    if (currentUser?.role === 'PATIENT' && Number(encounter.patient_user_id) !== Number(currentUser.id)) {
      const err: any = new Error('Bạn không có quyền xem bệnh án của bệnh nhân khác');
      err.statusCode = 403;
      throw err;
    }

    const [treatments] = await pool.execute<RowDataPacket[]>(
      `SELECT t.*, s.name AS service_name, s.price AS service_price
       FROM treatments t
       LEFT JOIN services s ON t.service_id = s.id
       WHERE t.encounter_id = ?
       ORDER BY t.created_at ASC, t.id ASC`,
      [encounterId]
    );

    const [prescriptions] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM prescriptions WHERE encounter_id = ? ORDER BY created_at ASC, id ASC`,
      [encounterId]
    );

    const [odontograms] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM odontograms WHERE encounter_id = ? ORDER BY tooth_number ASC`,
      [encounterId]
    );

    const [invoiceRows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM invoices WHERE encounter_id = ? AND status != 'CANCELLED' ORDER BY id DESC LIMIT 1`,
      [encounterId]
    );

    return {
      ...encounter,
      treatments,
      prescriptions,
      odontograms,
      invoice: invoiceRows[0] || null,
    };
  }

  // 4. CẬP NHẬT NỘI DUNG PHIÊN KHÁM
  async updateEncounter(
    encounterId: number,
    dentistId: number | null,
    isAdmin: boolean,
    data: {
      chiefComplaint?: string;
      vitalSigns?: VitalSignsInput | object;
      diagnosis?: string;
      treatmentPlan?: string;
      clinicalNotes?: string;
      nextAppointmentNote?: string;
    }
  ) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, dentist_id, status FROM encounters WHERE id = ? LIMIT 1',
      [encounterId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại');
    if (!isAdmin && Number(enc[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền chỉnh sửa phiên khám này');
      err.statusCode = 403;
      throw err;
    }
    if (enc[0].status === 'COMPLETED') {
      throw new Error('Phiên khám đã kết thúc, không thể chỉnh sửa');
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (data.chiefComplaint !== undefined) { fields.push('chief_complaint = ?'); values.push(data.chiefComplaint || null); }
    if (data.vitalSigns !== undefined) { fields.push('vital_signs_json = ?'); values.push(JSON.stringify(data.vitalSigns)); }
    if (data.diagnosis !== undefined) { fields.push('diagnosis = ?'); values.push(data.diagnosis || null); }
    if (data.treatmentPlan !== undefined) { fields.push('treatment_plan = ?'); values.push(data.treatmentPlan || null); }
    if (data.clinicalNotes !== undefined) { fields.push('clinical_notes = ?'); values.push(data.clinicalNotes || null); }
    if (data.nextAppointmentNote !== undefined) { fields.push('next_appointment_note = ?'); values.push(data.nextAppointmentNote || null); }

    if (fields.length === 0) throw new Error('Không có dữ liệu để cập nhật');

    fields.push('updated_at = NOW()');
    values.push(encounterId);

    await pool.execute(`UPDATE encounters SET ${fields.join(', ')} WHERE id = ?`, values);
    return this.getEncounterById(encounterId);
  }

  // 5. KẾT THÚC PHIÊN KHÁM (tự động lập hóa đơn & gửi QR về Gmail bệnh nhân)
  async completeEncounter(
    encounterId: number,
    dentistId: number | null,
    isAdmin: boolean,
    data: {
      diagnosis: string;
      treatmentPlan?: string;
      clinicalNotes?: string;
      nextAppointmentNote?: string;
      completePendingTreatments?: boolean;
      completedByUserId?: number | null;
    }
  ) {
    if (!data.diagnosis || !data.diagnosis.trim()) {
      throw new Error('Chẩn đoán xác định là bắt buộc trước khi kết thúc phiên khám');
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [enc] = await connection.execute<RowDataPacket[]>(
        'SELECT id, appointment_id, dentist_id, status FROM encounters WHERE id = ? LIMIT 1',
        [encounterId]
      );
      if (enc.length === 0) throw new Error('Phiên khám không tồn tại');
      if (!isAdmin && Number(enc[0].dentist_id) !== Number(dentistId)) {
        const err: any = new Error('Bạn không có quyền kết thúc phiên khám này');
        err.statusCode = 403;
        throw err;
      }
      if (enc[0].status === 'COMPLETED') throw new Error('Phiên khám đã kết thúc rồi');

      await connection.execute(
        `UPDATE encounters
         SET status = 'COMPLETED',
             diagnosis = ?,
             treatment_plan = COALESCE(?, treatment_plan),
             clinical_notes = COALESCE(?, clinical_notes),
             next_appointment_note = COALESCE(?, next_appointment_note),
             completed_at = NOW(),
             updated_at = NOW()
         WHERE id = ?`,
        [
          data.diagnosis.trim(),
          data.treatmentPlan !== undefined ? data.treatmentPlan : null,
          data.clinicalNotes !== undefined ? data.clinicalNotes : null,
          data.nextAppointmentNote !== undefined ? data.nextAppointmentNote : null,
          encounterId,
        ]
      );

      // Mặc định hoàn thành các thủ thuật đang thực hiện/dự kiến trong buổi khám (trừ CANCELLED)
      if (data.completePendingTreatments !== false) {
        await connection.execute(
          `UPDATE treatments
           SET status = 'COMPLETED', updated_at = NOW()
           WHERE encounter_id = ? AND status IN ('PLANNED', 'IN_PROGRESS')`,
          [encounterId]
        );
      }

      if (enc[0].appointment_id) {
        await connection.execute(
          `UPDATE appointments SET status = 'COMPLETED', completed_at = NOW() WHERE id = ?`,
          [enc[0].appointment_id]
        );
        await connection.execute(
          `UPDATE queue_entries
           SET status = 'COMPLETED', completed_time = COALESCE(completed_time, NOW())
           WHERE appointment_id = ? AND queue_date = CURDATE() AND status != 'COMPLETED'`,
          [enc[0].appointment_id]
        );
      }

      await connection.commit();

      const autoInvoice = await invoiceService.autoCreateAndNotifyForEncounter(
        encounterId,
        data.completedByUserId ?? null
      );

      const detail = await this.getEncounterById(encounterId);
      return {
        ...detail,
        invoice: autoInvoice.invoice || detail.invoice || null,
        invoiceEmailNotification: autoInvoice.emailNotification || null,
      };
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 6. THÊM ĐIỀU TRỊ / THỦ THUẬT VÀO PHIÊN KHÁM
  async addTreatment(
    encounterId: number,
    dentistId: number | null,
    isAdmin: boolean,
    data: {
      serviceId?: number;
      toothCode?: string;
      toothSurface?: string;
      procedureName: string;
      procedureNote?: string;
      quantity?: number;
      unitPrice: number;
      status?: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';
    }
  ) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, dentist_id, status FROM encounters WHERE id = ? LIMIT 1',
      [encounterId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại');
    if (!isAdmin && Number(enc[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền thêm thủ thuật cho phiên khám này');
      err.statusCode = 403;
      throw err;
    }
    if (enc[0].status === 'COMPLETED') throw new Error('Không thể thêm điều trị vào phiên khám đã kết thúc');

    const qty = Math.max(1, Number(data.quantity || 1));
    const unitPrice = Math.max(0, Number(data.unitPrice || 0));
    const totalAmount = qty * unitPrice;
    const status = data.status && ['PLANNED', 'IN_PROGRESS', 'COMPLETED'].includes(data.status) ? data.status : 'COMPLETED';

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO treatments (
         encounter_id, service_id, tooth_code, tooth_surface,
         procedure_name, procedure_note, quantity, unit_price, total_amount, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        encounterId,
        data.serviceId || null,
        data.toothCode?.trim() || null,
        data.toothSurface?.trim() || null,
        data.procedureName.trim(),
        data.procedureNote?.trim() || null,
        qty,
        unitPrice,
        totalAmount,
        status,
      ]
    );

    const [treatment] = await pool.execute<RowDataPacket[]>(
      `SELECT t.*, s.name AS service_name FROM treatments t
       LEFT JOIN services s ON t.service_id = s.id WHERE t.id = ?`,
      [result.insertId]
    );
    return treatment[0];
  }

  // 7. CẬP NHẬT TRẠNG THÁI ĐIỀU TRỊ
  async updateTreatmentStatus(
    treatmentId: number,
    dentistId: number | null,
    isAdmin: boolean,
    status: string,
    note?: string
  ) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT t.id, e.dentist_id, e.status AS encounter_status
       FROM treatments t
       JOIN encounters e ON t.encounter_id = e.id
       WHERE t.id = ? LIMIT 1`,
      [treatmentId]
    );
    if (rows.length === 0) throw new Error('Thủ thuật không tồn tại');
    if (!isAdmin && Number(rows[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền cập nhật thủ thuật này');
      err.statusCode = 403;
      throw err;
    }

    await pool.execute(
      `UPDATE treatments SET status = ?, procedure_note = COALESCE(?, procedure_note), updated_at = NOW() WHERE id = ?`,
      [status, note || null, treatmentId]
    );
    const [updated] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM treatments WHERE id = ?',
      [treatmentId]
    );
    return updated[0];
  }

  // 8. XÓA THỦ THUẬT TRONG PHIÊN KHÁM CHƯA HOÀN TẤT
  async deleteTreatment(encounterId: number, treatmentId: number, dentistId: number | null, isAdmin: boolean) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, dentist_id, status FROM encounters WHERE id = ? LIMIT 1',
      [encounterId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại');
    if (!isAdmin && Number(enc[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền xóa thủ thuật trong phiên khám này');
      err.statusCode = 403;
      throw err;
    }
    if (enc[0].status === 'COMPLETED') {
      throw new Error('Phiên khám đã hoàn tất, không thể xóa thủ thuật');
    }

    await pool.execute('DELETE FROM treatments WHERE id = ? AND encounter_id = ?', [treatmentId, encounterId]);
    return { deleted: true, treatmentId };
  }

  // 9. THÊM ĐƠN THUỐC
  async addPrescription(
    encounterId: number,
    dentistId: number | null,
    isAdmin: boolean,
    data: {
      medicationName: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions?: string;
    }
  ) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, patient_id, dentist_id, status FROM encounters WHERE id = ? LIMIT 1',
      [encounterId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại');
    if (!isAdmin && Number(enc[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền kê đơn cho phiên khám này');
      err.statusCode = 403;
      throw err;
    }
    if (enc[0].status === 'COMPLETED') {
      throw new Error('Phiên khám đã kết thúc, không thể thêm thuốc');
    }

    const prescribedBy = dentistId || Number(enc[0].dentist_id);

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO prescriptions (encounter_id, patient_id, medication_name, dosage, frequency, duration, instructions, prescribed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        encounterId,
        enc[0].patient_id,
        data.medicationName.trim(),
        data.dosage.trim(),
        data.frequency.trim(),
        data.duration.trim(),
        data.instructions?.trim() || null,
        prescribedBy,
      ]
    );

    const [prescription] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM prescriptions WHERE id = ?',
      [result.insertId]
    );
    return prescription[0];
  }

  // 10. XÓA DÒNG THUỐC TRONG ĐƠN
  async deletePrescription(encounterId: number, prescriptionId: number, dentistId: number | null, isAdmin: boolean) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, dentist_id, status FROM encounters WHERE id = ? LIMIT 1',
      [encounterId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại');
    if (!isAdmin && Number(enc[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền sửa đơn thuốc này');
      err.statusCode = 403;
      throw err;
    }
    if (enc[0].status === 'COMPLETED') {
      throw new Error('Phiên khám đã kết thúc, không thể xóa thuốc');
    }

    await pool.execute('DELETE FROM prescriptions WHERE id = ? AND encounter_id = ?', [prescriptionId, encounterId]);
    return { deleted: true, prescriptionId };
  }

  // 11. LẤY DANH SÁCH PHIÊN KHÁM THEO BỆNH NHÂN (kèm chi tiết thủ thuật & đơn thuốc)
  async getEncountersByPatient(patientId: number, params: { page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const [countRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM encounters WHERE patient_id = ?',
      [patientId]
    );
    const total = Number(countRows[0]?.total || 0);

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT e.*,
              u.full_name AS dentist_name, d.specialty,
              a.appointment_code, a.appointment_date, a.start_time, a.end_time,
              s.name AS service_name
       FROM encounters e
       JOIN dentists d ON e.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       LEFT JOIN appointments a ON e.appointment_id = a.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE e.patient_id = ?
       ORDER BY e.started_at DESC
       LIMIT ? OFFSET ?`,
      [patientId, limit, offset]
    );

    if (rows.length > 0) {
      const encounterIds = rows.map((r) => r.id);
      const placeholders = encounterIds.map(() => '?').join(',');
      const [treatmentRows] = await pool.query<RowDataPacket[]>(
        `SELECT t.*, s.name AS service_name
         FROM treatments t
         LEFT JOIN services s ON t.service_id = s.id
         WHERE t.encounter_id IN (${placeholders})
         ORDER BY t.id ASC`,
        encounterIds
      );
      const [rxRows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM prescriptions WHERE encounter_id IN (${placeholders}) ORDER BY id ASC`,
        encounterIds
      );

      for (const row of rows) {
        row.treatments = treatmentRows.filter((t) => Number(t.encounter_id) === Number(row.id));
        row.prescriptions = rxRows.filter((rx) => Number(rx.encounter_id) === Number(row.id));
      }
    }

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 12. BỆNH NHÂN XEM HỒ SƠ BỆNH ÁN CỦA MÌNH
  async getMyEncounters(userId: number, params: { page?: number; limit?: number }) {
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (patRows.length === 0) {
      return { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
    }
    return this.getEncountersByPatient(Number(patRows[0].id), params);
  }
}

export const encounterService = new EncounterService();
