import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';

export interface PatientProfile {
  id: number;
  userId?: number;
  patientCode: string;
  fullName: string;
  gender: string;
  dob?: string;
  phone: string;
  email?: string;
  address?: string;
  bloodType?: string;
  allergies?: string;
  chronicConditions?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notes?: string;
  createdAt: string;
}

export class PatientService {
  // 1. LẤY DANH SÁCH BỆNH NHÂN (ADMIN, RECEPTIONIST, DENTIST)
  async listPatients(params: {
    page?: number;
    limit?: number;
    search?: string;
    gender?: string;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;
    const search = params.search ? `%${params.search}%` : null;

    let whereClause = 'WHERE 1=1';
    const queryParams: any[] = [];

    if (search) {
      whereClause += ' AND (p.full_name LIKE ? OR p.phone LIKE ? OR p.patient_code LIKE ? OR p.email LIKE ?)';
      queryParams.push(search, search, search, search);
    }
    if (params.gender) {
      whereClause += ' AND p.gender = ?';
      queryParams.push(params.gender);
    }

    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM patients p ${whereClause}`,
      queryParams
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT p.id, p.patient_code, p.full_name, p.gender, p.dob, p.phone, p.email,
              p.blood_type, p.allergies, p.created_at,
              u.avatar_url,
              (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id AND a.status != 'CANCELLED') as total_appointments
       FROM patients p
       LEFT JOIN users u ON p.user_id = u.id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // 2. LẤY CHI TIẾT HỒ SƠ BỆNH NHÂN
  async getPatientById(patientId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT p.*,
              u.email as user_email, u.status as user_status
       FROM patients p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id = ?
       LIMIT 1`,
      [patientId]
    );

    if (rows.length === 0) {
      throw new Error('Không tìm thấy hồ sơ bệnh nhân');
    }

    return rows[0];
  }

  // 3. LẤY HỒ SƠ BỆNH NHÂN THEO USER_ID (để bệnh nhân xem hồ sơ của mình)
  async getPatientByUserId(userId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM patients WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (rows.length === 0) {
      throw new Error('Không tìm thấy hồ sơ bệnh nhân');
    }
    return rows[0];
  }

  // 4. CẬP NHẬT HỒ SƠ BỆNH NHÂN
  async updatePatient(
    patientId: number,
    data: {
      fullName?: string;
      gender?: string;
      dob?: string;
      phone?: string;
      email?: string;
      address?: string;
      bloodType?: string;
      allergies?: string;
      chronicConditions?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      notes?: string;
    }
  ) {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.fullName !== undefined) { fields.push('full_name = ?'); values.push(data.fullName); }
    if (data.gender !== undefined) { fields.push('gender = ?'); values.push(data.gender); }
    if (data.dob !== undefined) { fields.push('dob = ?'); values.push(data.dob || null); }
    if (data.phone !== undefined) { fields.push('phone = ?'); values.push(data.phone); }
    if (data.email !== undefined) { fields.push('email = ?'); values.push(data.email || null); }
    if (data.address !== undefined) { fields.push('address = ?'); values.push(data.address); }
    if (data.bloodType !== undefined) { fields.push('blood_type = ?'); values.push(data.bloodType || null); }
    if (data.allergies !== undefined) { fields.push('allergies = ?'); values.push(data.allergies || null); }
    if (data.chronicConditions !== undefined) { fields.push('chronic_conditions = ?'); values.push(data.chronicConditions || null); }
    if (data.emergencyContactName !== undefined) { fields.push('emergency_contact_name = ?'); values.push(data.emergencyContactName || null); }
    if (data.emergencyContactPhone !== undefined) { fields.push('emergency_contact_phone = ?'); values.push(data.emergencyContactPhone || null); }
    if (data.notes !== undefined) { fields.push('notes = ?'); values.push(data.notes || null); }

    if (fields.length === 0) {
      throw new Error('Không có dữ liệu nào để cập nhật');
    }

    fields.push('updated_at = NOW()');
    values.push(patientId);

    await pool.execute(
      `UPDATE patients SET ${fields.join(', ')} WHERE id = ?`,
      values
    );

    return this.getPatientById(patientId);
  }

  // 5. TẠO HỒ SƠ BỆNH NHÂN WALK-IN (Lễ tân tạo cho khách đến trực tiếp không có tài khoản)
  async createWalkInPatient(data: {
    fullName: string;
    gender: string;
    dob?: string;
    phone: string;
    email?: string;
    address?: string;
    bloodType?: string;
    allergies?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    notes?: string;
  }) {
    // Kiểm tra SĐT đã tồn tại chưa
    const [existing] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE phone = ? LIMIT 1',
      [data.phone]
    );
    if (existing.length > 0) {
      throw new Error(`Số điện thoại ${data.phone} đã có hồ sơ trong hệ thống. Mã hồ sơ: ${existing[0].patient_code || ''}`);
    }

    // Tạo patient_code tạm thời
    const tempCode = `WI-${Date.now()}`;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO patients (patient_code, full_name, gender, dob, phone, email, address,
        blood_type, allergies, emergency_contact_name, emergency_contact_phone, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tempCode,
        data.fullName,
        data.gender,
        data.dob || null,
        data.phone,
        data.email || null,
        data.address || null,
        data.bloodType || null,
        data.allergies || null,
        data.emergencyContactName || null,
        data.emergencyContactPhone || null,
        data.notes || null,
      ]
    );

    const patientId = result.insertId;
    const patientCode = `WI-${new Date().getFullYear()}-${String(patientId).padStart(4, '0')}`;

    await pool.execute('UPDATE patients SET patient_code = ? WHERE id = ?', [patientCode, patientId]);

    return this.getPatientById(patientId);
  }

  // 6. LẤY LỊCH SỬ KHÁM CỦA BỆNH NHÂN
  async getPatientAppointmentHistory(patientId: number, params: { page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 10));
    const offset = (page - 1) * limit;

    const [countRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) as total FROM appointments WHERE patient_id = ?',
      [patientId]
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT a.id, a.appointment_date, a.start_time, a.end_time, a.status, a.chief_complaint, a.notes,
              a.created_at, a.cancelled_at, a.cancellation_reason,
              d.id as dentist_id,
              u.full_name as dentist_name,
              d.specialty as dentist_specialty,
              s.name as service_name, s.category as service_category,
              e.id as encounter_id, e.diagnosis, e.status as encounter_status
       FROM appointments a
       JOIN dentists d ON a.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN encounters e ON e.appointment_id = a.id
       WHERE a.patient_id = ?
       ORDER BY a.appointment_date DESC, a.start_time DESC
       LIMIT ? OFFSET ?`,
      [patientId, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 7. TÌM KIẾM BỆNH NHÂN THEO SĐT HOẶC MÃ BỆNH NHÂN (dùng khi lễ tân tra cứu nhanh)
  async searchPatient(query: string) {
    const like = `%${query}%`;
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, patient_code, full_name, gender, dob, phone, email, blood_type, allergies,
              (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = patients.id) as total_appointments
       FROM patients
       WHERE phone LIKE ? OR patient_code LIKE ? OR full_name LIKE ? OR email LIKE ?
       ORDER BY full_name ASC
       LIMIT 20`,
      [like, like, like, like]
    );
    return rows;
  }
}

export const patientService = new PatientService();
