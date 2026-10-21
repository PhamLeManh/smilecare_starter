import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';

export class EncounterService {
  // 1. TẠO PHIÊN KHÁM MỚI (Bác sĩ bắt đầu khám)
  async createEncounter(data: {
    appointmentId: number;
    dentistId: number;
    patientId: number;
    chiefComplaint?: string;
    vitalSigns?: {
      bloodPressure?: string;
      pulse?: number;
      temperature?: number;
      weight?: number;
    };
  }) {
    // Kiểm tra appointment hợp lệ
    const [apptRows] = await pool.execute<RowDataPacket[]>(
      `SELECT a.*, p.id as pat_id, d.id as dent_id
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN dentists d ON a.dentist_id = d.id
       WHERE a.id = ? AND a.dentist_id = ? AND a.patient_id = ?
       LIMIT 1`,
      [data.appointmentId, data.dentistId, data.patientId]
    );

    if (apptRows.length === 0) {
      throw new Error('Lịch hẹn không tồn tại hoặc bạn không có quyền tạo phiên khám này');
    }

    // Kiểm tra xem đã có encounter chưa
    const [existingEnc] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM encounters WHERE appointment_id = ? LIMIT 1',
      [data.appointmentId]
    );
    if (existingEnc.length > 0) {
      throw new Error('Phiên khám cho lịch hẹn này đã tồn tại');
    }

    const vitalSignsJson = data.vitalSigns ? JSON.stringify(data.vitalSigns) : null;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO encounters (appointment_id, dentist_id, patient_id, chief_complaint, vital_signs_json, status, started_at)
       VALUES (?, ?, ?, ?, ?, 'IN_PROGRESS', NOW())`,
      [
        data.appointmentId,
        data.dentistId,
        data.patientId,
        data.chiefComplaint || null,
        vitalSignsJson,
      ]
    );

    // Cập nhật trạng thái lịch hẹn → CHECKED_IN
    await pool.execute(
      `UPDATE appointments SET status = 'CHECKED_IN', checked_in_at = NOW() WHERE id = ?`,
      [data.appointmentId]
    );

    return this.getEncounterById(result.insertId);
  }

  // 2. XEM CHI TIẾT PHIÊN KHÁM
  async getEncounterById(encounterId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT e.*,
              p.patient_code, p.full_name as patient_name, p.gender, p.dob,
              p.phone as patient_phone, p.blood_type, p.allergies, p.chronic_conditions,
              u.full_name as dentist_name, d.specialty as dentist_specialty,
              a.appointment_date, a.start_time, a.end_time,
              s.name as service_name
       FROM encounters e
       JOIN patients p ON e.patient_id = p.id
       JOIN dentists d ON e.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       JOIN appointments a ON e.appointment_id = a.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE e.id = ?
       LIMIT 1`,
      [encounterId]
    );

    if (rows.length === 0) throw new Error('Phiên khám không tồn tại');

    // Lấy danh sách điều trị trong phiên khám
    const [treatments] = await pool.execute<RowDataPacket[]>(
      `SELECT t.*, s.name as service_name, s.price as service_price
       FROM treatments t
       LEFT JOIN services s ON t.service_id = s.id
       WHERE t.encounter_id = ?
       ORDER BY t.created_at ASC`,
      [encounterId]
    );

    // Lấy đơn thuốc
    const [prescriptions] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM prescriptions WHERE encounter_id = ? ORDER BY created_at ASC`,
      [encounterId]
    );

    return {
      ...rows[0],
      treatments,
      prescriptions,
    };
  }

  // 3. CẬP NHẬT NỘI DUNG PHIÊN KHÁM
  async updateEncounter(
    encounterId: number,
    dentistId: number,
    data: {
      chiefComplaint?: string;
      vitalSigns?: object;
      diagnosis?: string;
      treatmentPlan?: string;
      clinicalNotes?: string;
      nextAppointmentNote?: string;
    }
  ) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, status FROM encounters WHERE id = ? AND dentist_id = ? LIMIT 1',
      [encounterId, dentistId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại hoặc bạn không có quyền');
    if (enc[0].status === 'COMPLETED') throw new Error('Phiên khám đã kết thúc, không thể chỉnh sửa');

    const fields: string[] = [];
    const values: any[] = [];

    if (data.chiefComplaint !== undefined) { fields.push('chief_complaint = ?'); values.push(data.chiefComplaint); }
    if (data.vitalSigns !== undefined) { fields.push('vital_signs_json = ?'); values.push(JSON.stringify(data.vitalSigns)); }
    if (data.diagnosis !== undefined) { fields.push('diagnosis = ?'); values.push(data.diagnosis); }
    if (data.treatmentPlan !== undefined) { fields.push('treatment_plan = ?'); values.push(data.treatmentPlan); }
    if (data.clinicalNotes !== undefined) { fields.push('clinical_notes = ?'); values.push(data.clinicalNotes); }
    if (data.nextAppointmentNote !== undefined) { fields.push('next_appointment_note = ?'); values.push(data.nextAppointmentNote); }

    if (fields.length === 0) throw new Error('Không có dữ liệu để cập nhật');

    fields.push('updated_at = NOW()');
    values.push(encounterId);

    await pool.execute(`UPDATE encounters SET ${fields.join(', ')} WHERE id = ?`, values);
    return this.getEncounterById(encounterId);
  }

  // 4. KẾT THÚC PHIÊN KHÁM
  async completeEncounter(encounterId: number, dentistId: number, data: {
    diagnosis: string;
    clinicalNotes?: string;
    nextAppointmentNote?: string;
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [enc] = await connection.execute<RowDataPacket[]>(
        'SELECT id, appointment_id, status FROM encounters WHERE id = ? AND dentist_id = ? LIMIT 1',
        [encounterId, dentistId]
      );
      if (enc.length === 0) throw new Error('Phiên khám không tồn tại hoặc không có quyền');
      if (enc[0].status === 'COMPLETED') throw new Error('Phiên khám đã kết thúc rồi');

      await connection.execute(
        `UPDATE encounters
         SET status = 'COMPLETED', diagnosis = ?, clinical_notes = ?, 
             next_appointment_note = ?, completed_at = NOW(), updated_at = NOW()
         WHERE id = ?`,
        [data.diagnosis, data.clinicalNotes || null, data.nextAppointmentNote || null, encounterId]
      );

      // Cập nhật trạng thái lịch hẹn → COMPLETED
      await connection.execute(
        `UPDATE appointments SET status = 'COMPLETED', completed_at = NOW() WHERE id = ?`,
        [enc[0].appointment_id]
      );

      await connection.commit();
      return this.getEncounterById(encounterId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 5. THÊM ĐIỀU TRỊ VÀO PHIÊN KHÁM
  async addTreatment(encounterId: number, dentistId: number, data: {
    serviceId?: number;
    toothCode?: string;
    toothSurface?: string;
    procedureName: string;
    procedureNote?: string;
    quantity?: number;
    unitPrice: number;
  }) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, status FROM encounters WHERE id = ? AND dentist_id = ? LIMIT 1',
      [encounterId, dentistId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại hoặc không có quyền');
    if (enc[0].status === 'COMPLETED') throw new Error('Không thể thêm điều trị vào phiên khám đã kết thúc');

    const qty = data.quantity || 1;
    const totalAmount = qty * data.unitPrice;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO treatments (encounter_id, service_id, tooth_code, tooth_surface, 
        procedure_name, procedure_note, quantity, unit_price, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED')`,
      [
        encounterId,
        data.serviceId || null,
        data.toothCode || null,
        data.toothSurface || null,
        data.procedureName,
        data.procedureNote || null,
        qty,
        data.unitPrice,
        totalAmount,
      ]
    );

    const [treatment] = await pool.execute<RowDataPacket[]>(
      `SELECT t.*, s.name as service_name FROM treatments t 
       LEFT JOIN services s ON t.service_id = s.id WHERE t.id = ?`,
      [result.insertId]
    );
    return treatment[0];
  }

  // 6. CẬP NHẬT TRẠNG THÁI ĐIỀU TRỊ
  async updateTreatmentStatus(treatmentId: number, status: string, note?: string) {
    await pool.execute(
      `UPDATE treatments SET status = ?, procedure_note = COALESCE(?, procedure_note), updated_at = NOW() WHERE id = ?`,
      [status, note || null, treatmentId]
    );
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM treatments WHERE id = ?',
      [treatmentId]
    );
    return rows[0];
  }

  // 7. THÊM ĐƠN THUỐC
  async addPrescription(encounterId: number, dentistId: number, data: {
    medicationName: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string;
  }) {
    const [enc] = await pool.execute<RowDataPacket[]>(
      'SELECT id, patient_id FROM encounters WHERE id = ? AND dentist_id = ? LIMIT 1',
      [encounterId, dentistId]
    );
    if (enc.length === 0) throw new Error('Phiên khám không tồn tại hoặc không có quyền');

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO prescriptions (encounter_id, patient_id, medication_name, dosage, frequency, duration, instructions, prescribed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        encounterId,
        enc[0].patient_id,
        data.medicationName,
        data.dosage,
        data.frequency,
        data.duration,
        data.instructions || null,
        dentistId,
      ]
    );

    const [prescription] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM prescriptions WHERE id = ?',
      [result.insertId]
    );
    return prescription[0];
  }

  // 8. LẤY DANH SÁCH PHIÊN KHÁM THEO BỆNH NHÂN
  async getEncountersByPatient(patientId: number, params: { page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 10));
    const offset = (page - 1) * limit;

    const [countRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) as total FROM encounters WHERE patient_id = ?',
      [patientId]
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT e.id, e.status, e.diagnosis, e.chief_complaint, e.started_at, e.completed_at,
              u.full_name as dentist_name, d.specialty,
              a.appointment_date, s.name as service_name
       FROM encounters e
       JOIN dentists d ON e.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       JOIN appointments a ON e.appointment_id = a.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE e.patient_id = ?
       ORDER BY e.started_at DESC
       LIMIT ? OFFSET ?`,
      [patientId, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}

export const encounterService = new EncounterService();
