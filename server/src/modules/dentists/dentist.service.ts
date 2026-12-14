import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';

export class DentistService {
  // 1. DANH SÁCH BÁC SĨ (public)
  async listDentists(params: {
    page?: number;
    limit?: number;
    search?: string;
    specialty?: string;
    isActive?: boolean;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE 1=1';
    const args: any[] = [];

    if (params.isActive !== undefined) {
      where += ' AND d.is_active = ?';
      args.push(params.isActive ? 1 : 0);
      if (params.isActive) {
        where += " AND u.status = 'ACTIVE'";
      }
    }
    if (params.specialty) {
      where += ' AND d.specialty LIKE ?';
      args.push(`%${params.specialty}%`);
    }
    if (params.search) {
      where += ' AND (u.full_name LIKE ? OR d.specialty LIKE ?)';
      const like = `%${params.search}%`;
      args.push(like, like);
    }

    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM dentists d JOIN users u ON d.user_id = u.id ${where}`,
      args
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT d.id, d.employee_code, d.specialty, d.license_number, d.experience_years,
              d.bio, d.consultation_fee, d.room_number, d.is_active, d.created_at,
              u.full_name, u.email, u.phone, u.avatar_url,
              (SELECT COUNT(*) FROM appointments a 
               WHERE a.dentist_id = d.id AND a.status IN ('COMPLETED', 'CHECKED_IN')) as completed_appointments
       FROM dentists d
       JOIN users u ON d.user_id = u.id
       ${where}
       ORDER BY u.full_name ASC
       LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 2. CHI TIẾT BÁC SĨ
  async getDentistById(dentistId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT d.*, u.full_name, u.email, u.phone, u.avatar_url, u.status as user_status
       FROM dentists d
       JOIN users u ON d.user_id = u.id
       WHERE d.id = ?
       LIMIT 1`,
      [dentistId]
    );

    if (rows.length === 0) throw new Error('Bác sĩ không tồn tại');

    // Lấy lịch làm việc
    const [schedules] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM dentist_schedules WHERE dentist_id = ? AND is_active = 1 ORDER BY day_of_week ASC, start_time ASC`,
      [dentistId]
    );

    return { ...rows[0], schedules };
  }

  // 3. LẤY ID BÁC SĨ THEO USER_ID
  async getDentistByUserId(userId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT d.*, u.full_name, u.email, u.phone, u.avatar_url
       FROM dentists d JOIN users u ON d.user_id = u.id
       WHERE d.user_id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length === 0) throw new Error('Không tìm thấy hồ sơ bác sĩ');
    return rows[0];
  }

  // 4. CẬP NHẬT HỒ SƠ BÁC SĨ
  async updateDentistProfile(
    dentistId: number,
    data: {
      specialty?: string;
      licenseNumber?: string;
      experienceYears?: number;
      bio?: string;
      consultationFee?: number;
    }
  ) {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.specialty !== undefined) { fields.push('specialty = ?'); values.push(data.specialty); }
    if (data.licenseNumber !== undefined) { fields.push('license_number = ?'); values.push(data.licenseNumber); }
    if (data.experienceYears !== undefined) { fields.push('experience_years = ?'); values.push(data.experienceYears); }
    if (data.bio !== undefined) { fields.push('bio = ?'); values.push(data.bio); }
    if (data.consultationFee !== undefined) { fields.push('consultation_fee = ?'); values.push(data.consultationFee); }

    if (fields.length === 0) throw new Error('Không có dữ liệu để cập nhật');

    fields.push('updated_at = NOW()');
    values.push(dentistId);

    await pool.execute(`UPDATE dentists SET ${fields.join(', ')} WHERE id = ?`, values);
    return this.getDentistById(dentistId);
  }

  // ─── LỊCH LÀM VIỆC ──────────────────────────────────────────────────────────

  // 5. LẤY LỊCH LÀM VIỆC CỦA BÁC SĨ
  async getDentistSchedules(dentistId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM dentist_schedules WHERE dentist_id = ? ORDER BY day_of_week ASC, start_time ASC`,
      [dentistId]
    );
    return rows;
  }

  // 6. THIẾT LẬP / CẬP NHẬT LỊCH LÀM VIỆC (Admin / Bác sĩ tự thiết lập)
  async upsertSchedule(dentistId: number, data: {
    dayOfWeek: number; // 0-6
    startTime: string; // HH:mm
    endTime: string;   // HH:mm
    slotDurationMinutes?: number;
    isActive?: boolean;
  }) {
    if (data.dayOfWeek < 0 || data.dayOfWeek > 6) {
      throw new Error('dayOfWeek phải từ 0 (Chủ nhật) đến 6 (Thứ bảy)');
    }

    // Kiểm tra conflict với ca khác trong cùng ngày
    const [conflicts] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM dentist_schedules
       WHERE dentist_id = ? AND day_of_week = ? AND is_active = 1
         AND NOT (end_time <= ? OR start_time >= ?)`,
      [dentistId, data.dayOfWeek, data.startTime, data.endTime]
    );

    const [existing] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM dentist_schedules WHERE dentist_id = ? AND day_of_week = ? LIMIT 1`,
      [dentistId, data.dayOfWeek]
    );

    if (existing.length > 0) {
      await pool.execute(
        `UPDATE dentist_schedules 
         SET start_time = ?, end_time = ?, slot_duration_minutes = ?, is_active = ?, updated_at = NOW()
         WHERE dentist_id = ? AND day_of_week = ?`,
        [
          data.startTime,
          data.endTime,
          data.slotDurationMinutes || 30,
          data.isActive !== false ? 1 : 0,
          dentistId,
          data.dayOfWeek,
        ]
      );
    } else {
      await pool.execute(
        `INSERT INTO dentist_schedules (dentist_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          dentistId,
          data.dayOfWeek,
          data.startTime,
          data.endTime,
          data.slotDurationMinutes || 30,
          data.isActive !== false ? 1 : 0,
        ]
      );
    }

    return this.getDentistSchedules(dentistId);
  }

  // 7. XÓA / TẮT CA LÀM VIỆC
  async deactivateSchedule(dentistId: number, dayOfWeek: number) {
    await pool.execute(
      `UPDATE dentist_schedules SET is_active = 0, updated_at = NOW()
       WHERE dentist_id = ? AND day_of_week = ?`,
      [dentistId, dayOfWeek]
    );
    return { message: `Đã tắt ca làm việc ngày ${dayOfWeek}` };
  }

  // ─── NGÀY NGHỈ PHÉP ─────────────────────────────────────────────────────────

  // 8. ĐĂNG KÝ NGHỈ PHÉP
  async requestTimeOff(dentistId: number, data: {
    startDate: string;
    endDate: string;
    reason: string;
  }) {
    // Kiểm tra xem trong khoảng nghỉ có lịch hẹn nào chưa
    const [conflicts] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as cnt FROM appointments
       WHERE dentist_id = ? AND status IN ('SCHEDULED', 'CONFIRMED', 'WAITING')
         AND appointment_date BETWEEN ? AND ?`,
      [dentistId, data.startDate, data.endDate]
    );

    const conflictCount = conflicts[0].cnt;

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO dentist_time_offs (dentist_id, start_date, end_date, reason, status)
       VALUES (?, ?, ?, ?, 'PENDING')`,
      [dentistId, data.startDate, data.endDate, data.reason]
    );

    return {
      id: result.insertId,
      conflictCount,
      warning: conflictCount > 0
        ? `Cảnh báo: Có ${conflictCount} lịch hẹn trong khoảng thời gian này cần được xử lý`
        : null,
    };
  }

  // 9. DUYỆT / TỪ CHỐI NGHỈ PHÉP (Admin)
  async approveTimeOff(timeOffId: number, status: 'APPROVED' | 'REJECTED', adminNote?: string) {
    await pool.execute(
      `UPDATE dentist_time_offs SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, timeOffId]
    );
    return { message: `Đã ${status === 'APPROVED' ? 'duyệt' : 'từ chối'} đơn nghỉ phép` };
  }

  // 10. LẤY DANH SÁCH NGHỈ PHÉP
  async getTimeOffs(dentistId: number, status?: string) {
    let where = 'WHERE dentist_id = ?';
    const args: any[] = [dentistId];
    if (status) { where += ' AND status = ?'; args.push(status); }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM dentist_time_offs ${where} ORDER BY start_date DESC`,
      args
    );
    return rows;
  }

  // 11. LỊCH KHÁM HÔM NAY / TUẦN NÀY (dành cho bác sĩ)
  async getDentistAppointments(dentistId: number, params: {
    dateFrom: string;
    dateTo: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 50));
    const offset = (page - 1) * limit;

    let where = 'WHERE a.dentist_id = ? AND a.appointment_date BETWEEN ? AND ?';
    const args: any[] = [dentistId, params.dateFrom, params.dateTo];

    if (params.status) { where += ' AND a.status = ?'; args.push(params.status); }

    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM appointments a ${where}`,
      args
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT a.id, a.appointment_date, a.start_time, a.end_time, a.status,
              a.chief_complaint, a.notes, a.priority,
              p.id as patient_id, p.patient_code, p.full_name as patient_name,
              p.gender, p.dob, p.phone as patient_phone, p.allergies,
              s.name as service_name, s.duration_minutes,
              e.id as encounter_id, e.status as encounter_status
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN encounters e ON e.appointment_id = a.id
       ${where}
       ORDER BY a.appointment_date ASC, a.start_time ASC
       LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}

export const dentistService = new DentistService();
