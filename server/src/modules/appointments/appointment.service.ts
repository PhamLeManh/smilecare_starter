import crypto from 'crypto';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';
import { AuthUser } from '../../shared/types';
import { mailService } from '../../shared/mail.service';

export interface TimeSlot {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  isAvailable: boolean;
  reason?: string;
}

export class AppointmentService {
  // Tiện ích chuyển đổi thời gian 'HH:mm' hoặc 'HH:mm:ss' sang phút
  private timeToMinutes(timeStr: string): number {
    const [hours, minutes] = timeStr.split(':').map((num) => parseInt(num, 10));
    return hours * 60 + minutes;
  }

  // Tiện ích chuyển đổi số phút sang 'HH:mm:ss'
  private minutesToTime(minutes: number): string {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
  }

  // Tiện ích định dạng ngắn 'HH:mm'
  private formatShortTime(timeStr: string): string {
    return timeStr.slice(0, 5);
  }

  private formatActorLabel(currentUser: AuthUser): string {
    const name = currentUser.fullName ? ` ${currentUser.fullName}` : '';
    if (currentUser.role === 'DENTIST') return `Bác sĩ${name}`;
    if (currentUser.role === 'RECEPTIONIST') return `Lễ tân${name}`;
    if (currentUser.role === 'ADMIN') return `Quản trị viên${name}`;
    return `Bệnh nhân${name}`;
  }

  private async notifyPatientAppointmentEmail(params: {
    appointmentId: number;
    eventType: 'CREATED' | 'RESCHEDULED' | 'CONFIRMED' | 'CANCELLED';
    currentUser: AuthUser;
    notes?: string;
  }) {
    if (params.currentUser.role === 'PATIENT') {
      return {
        attempted: false,
        sent: false,
        mode: 'skipped' as const,
        recipientEmail: null as string | null,
        message: 'Bệnh nhân tự đặt lịch',
      };
    }

    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT a.appointment_code, a.appointment_date, a.start_time, a.end_time, a.notes,
                p.full_name AS patient_name,
                COALESCE(NULLIF(TRIM(p.email), ''), NULLIF(TRIM(up.email), '')) AS patient_email,
                ud.full_name AS dentist_name, d.specialty AS dentist_specialty, d.room_number,
                s.name AS service_name
         FROM appointments a
         JOIN patients p ON a.patient_id = p.id
         LEFT JOIN users up ON p.user_id = up.id
         JOIN dentists d ON a.dentist_id = d.id
         JOIN users ud ON d.user_id = ud.id
         LEFT JOIN services s ON a.service_id = s.id
         WHERE a.id = ?
         LIMIT 1`,
        [params.appointmentId]
      );

      if (rows.length === 0) {
        return {
          attempted: false,
          sent: false,
          mode: 'skipped' as const,
          recipientEmail: null as string | null,
          message: 'Không tìm thấy thông tin lịch hẹn để gửi email',
        };
      }

      const info = rows[0];
      const recipientEmail = info.patient_email ? String(info.patient_email).trim() : '';
      if (!recipientEmail) {
        return {
          attempted: false,
          sent: false,
          mode: 'no_email' as const,
          recipientEmail: null as string | null,
          message: 'Bệnh nhân chưa cập nhật địa chỉ Gmail nên chưa thể gửi email thông báo',
        };
      }

      const dateStr =
        info.appointment_date instanceof Date
          ? info.appointment_date.toISOString().slice(0, 10)
          : String(info.appointment_date).slice(0, 10);

      const mailRes = await mailService.sendAppointmentNotificationEmail({
        toEmail: recipientEmail,
        patientName: info.patient_name || 'Quý khách',
        eventType: params.eventType,
        appointmentCode: info.appointment_code,
        appointmentDate: dateStr,
        startTime: String(info.start_time || '').slice(0, 5),
        endTime: info.end_time ? String(info.end_time).slice(0, 5) : undefined,
        dentistName: info.dentist_name || 'Bác sĩ SmileCare',
        dentistSpecialty: info.dentist_specialty || undefined,
        roomNumber: info.room_number || undefined,
        serviceName: info.service_name || 'Khám & Điều trị nha khoa',
        scheduledByLabel: this.formatActorLabel(params.currentUser),
        notes: params.notes || info.notes || undefined,
      });

      return {
        attempted: true,
        sent: mailRes.sent,
        mode: mailRes.mode,
        recipientEmail,
        message: mailRes.sent
          ? `Đã gửi thông báo lịch hẹn tới Gmail ${recipientEmail}`
          : `Chưa gửi được email tới ${recipientEmail} (${mailRes.errorMessage || 'chưa cấu hình SMTP'})`,
      };
    } catch (err: any) {
      console.warn('[Appointment Email Notification Warning]', err?.message || err);
      return {
        attempted: true,
        sent: false,
        mode: 'failed' as const,
        recipientEmail: null as string | null,
        message: `Lỗi gửi email thông báo: ${err?.message || 'Không xác định'}`,
      };
    }
  }

  private getTodayLocalString(now: Date = new Date()): string {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private async validateDentistAvailability(
    connection: { execute: typeof pool.execute },
    dentistId: number,
    appointmentDate: string,
    startMinutes: number,
    endMinutes: number
  ) {
    const targetDate = new Date(`${appointmentDate}T00:00:00`);
    if (isNaN(targetDate.getTime())) {
      throw new Error('Định dạng ngày khám không hợp lệ');
    }

    const now = new Date();
    const todayLocal = this.getTodayLocalString(now);
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    if (appointmentDate < todayLocal) {
      throw new Error('Không thể đặt lịch cho ngày trong quá khứ');
    }
    if (appointmentDate === todayLocal && startMinutes <= currentMinutes) {
      throw new Error('Khung giờ đã qua. Vui lòng chọn khung giờ trong tương lai');
    }

    const [timeOffs] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM dentist_time_offs
       WHERE dentist_id = ? AND status = 'APPROVED'
         AND ? BETWEEN start_date AND end_date
       LIMIT 1`,
      [dentistId, appointmentDate]
    );
    if (timeOffs.length > 0) {
      throw new Error('Bác sĩ đang nghỉ phép vào ngày này. Vui lòng chọn ngày hoặc bác sĩ khác');
    }

    const dayOfWeek = targetDate.getDay();
    const [scheduleRows] = await connection.execute<RowDataPacket[]>(
      `SELECT start_time, end_time, is_active
       FROM dentist_schedules
       WHERE dentist_id = ? AND day_of_week = ?`,
      [dentistId, dayOfWeek]
    );

    const activeSchedules =
      scheduleRows.length === 0
        ? [{ start_time: '08:00:00', end_time: '17:30:00' }]
        : scheduleRows.filter((s) => Number(s.is_active) === 1);

    if (activeSchedules.length === 0) {
      throw new Error('Bác sĩ không có ca làm việc vào ngày đã chọn');
    }

    const fitsShift = activeSchedules.some((shift) => {
      const shiftStart = this.timeToMinutes(shift.start_time);
      const shiftEnd = this.timeToMinutes(shift.end_time);
      return startMinutes >= shiftStart && endMinutes <= shiftEnd;
    });
    if (!fitsShift) {
      throw new Error('Khung giờ nằm ngoài ca làm việc của bác sĩ');
    }
  }

  // 1. TÍNH TOÁN CÁC KHUNG GIỜ TRỐNG (AVAILABLE SLOTS)
  async getAvailableSlots(dentistId: number, dateStr: string, serviceId?: number): Promise<TimeSlot[]> {
    const targetDate = new Date(`${dateStr}T00:00:00`);
    if (isNaN(targetDate.getTime())) {
      throw new Error('Định dạng ngày không hợp lệ');
    }

    let effectiveDentistId = dentistId;
    const [dentistCheck] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM dentists WHERE id = ? LIMIT 1',
      [dentistId]
    );
    if (dentistCheck.length === 0) {
      const paddedCode = `BS-${String(dentistId).padStart(2, '0')}`;
      const [byCode] = await pool.execute<RowDataPacket[]>(
        'SELECT id FROM dentists WHERE employee_code = ? LIMIT 1',
        [paddedCode]
      );
      if (byCode.length > 0) {
        effectiveDentistId = byCode[0].id;
      }
    }

    const dayOfWeek = targetDate.getDay(); // 0 = Chủ nhật, 1 = Thứ 2, ..., 6 = Thứ 7

    // a. Kiểm tra bác sĩ có đang trong kỳ nghỉ phép đã được duyệt hay không
    const [timeOffs] = await pool.execute<RowDataPacket[]>(
      `SELECT id, reason FROM dentist_time_offs
       WHERE dentist_id = ? AND status = 'APPROVED'
       AND ? BETWEEN start_date AND end_date
       LIMIT 1`,
      [effectiveDentistId, dateStr]
    );

    if (timeOffs.length > 0) {
      return []; // Bác sĩ nghỉ phép nguyên ngày hoặc trong khoảng thời gian này
    }

    // b. Lấy lịch làm việc của bác sĩ trong ngày này trong tuần
    // Nếu bác sĩ chưa cấu hình lịch riêng cho thứ này, áp dụng lịch mặc định cả tuần 08:00 - 17:30
    const [scheduleRows] = await pool.execute<RowDataPacket[]>(
      `SELECT start_time, end_time, slot_duration_minutes, is_active
       FROM dentist_schedules
       WHERE dentist_id = ? AND day_of_week = ?
       ORDER BY start_time ASC`,
      [effectiveDentistId, dayOfWeek]
    );

    const schedules =
      scheduleRows.length === 0
        ? [{ start_time: '08:00:00', end_time: '17:30:00', slot_duration_minutes: 30 }]
        : scheduleRows.filter((s) => Number(s.is_active) === 1);

    if (schedules.length === 0) {
      return []; // Bác sĩ đã tắt ca làm việc vào thứ này
    }

    // c. Xác định thời lượng điều trị (duration minutes)
    let durationMinutes = 30; // Mặc định 30 phút
    if (serviceId) {
      const [serviceRows] = await pool.execute<RowDataPacket[]>(
        'SELECT duration_minutes FROM services WHERE id = ? AND is_active = 1 LIMIT 1',
        [serviceId]
      );
      if (serviceRows.length > 0 && serviceRows[0].duration_minutes) {
        durationMinutes = serviceRows[0].duration_minutes;
      }
    }

    // d. Lấy tất cả lịch hẹn hiện có của bác sĩ trong ngày này (trừ các lịch đã HỦY)
    const [existingAppointments] = await pool.execute<RowDataPacket[]>(
      `SELECT start_time, end_time, status
       FROM appointments
       WHERE dentist_id = ? AND appointment_date = ? AND status NOT IN ('CANCELLED')
       ORDER BY start_time ASC`,
      [effectiveDentistId, dateStr]
    );

    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const isToday = dateStr === todayLocal;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const slots: TimeSlot[] = [];

    // e. Duyệt qua từng ca làm việc (shifts) của bác sĩ
    for (const shift of schedules) {
      const shiftStartMin = this.timeToMinutes(shift.start_time);
      const shiftEndMin = this.timeToMinutes(shift.end_time);

      let slotStartMin = shiftStartMin;

      while (slotStartMin + durationMinutes <= shiftEndMin) {
        const slotEndMin = slotStartMin + durationMinutes;

        // Kiểm tra xem slot có nằm trong quá khứ nếu là hôm nay
        const isInPast = isToday && slotStartMin <= currentMinutes + 30; // buffer 30 phút

        // Kiểm tra xung đột với các lịch hẹn đã có: Overlap rule (startA < endB && endA > startB)
        const isOverlapping = existingAppointments.some((apt) => {
          const aptStart = this.timeToMinutes(apt.start_time);
          const aptEnd = this.timeToMinutes(apt.end_time);
          return slotStartMin < aptEnd && slotEndMin > aptStart;
        });

        const isAvailable = !isInPast && !isOverlapping;
        let reason: string | undefined = undefined;

        if (isInPast) {
          reason = 'Khung giờ đã qua';
        } else if (isOverlapping) {
          reason = 'Đã có lịch hẹn';
        }

        slots.push({
          startTime: this.formatShortTime(this.minutesToTime(slotStartMin)),
          endTime: this.formatShortTime(this.minutesToTime(slotEndMin)),
          isAvailable,
          reason,
        });

        // Nhảy tiếp theo bước nhảy (slot duration)
        slotStartMin += shift.slot_duration_minutes || 30;
      }
    }

    return slots;
  }

  // 2. ĐẶT LỊCH HẸN VỚI CƠ CHẾ KHÓA GIAO DỊCH CHỐNG TRÙNG (CONCURRENCY LOCKING)
  async bookAppointment(
    currentUser: AuthUser,
    data: {
      dentistId: number;
      serviceId: number;
      appointmentDate: string;
      startTime: string;
      bookingNotes?: string;
      patientId?: number;
      newPatient?: {
        fullName: string;
        phone: string;
        email?: string;
        gender?: 'MALE' | 'FEMALE' | 'OTHER';
        dob?: string;
        address?: string;
      };
    }
  ) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      let patientId: number;

      // a. Xác định bệnh nhân
      if (currentUser.role === 'PATIENT') {
        const [patients] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
          [currentUser.id]
        );
        if (patients.length === 0) {
          const [uRows] = await connection.execute<RowDataPacket[]>(
            'SELECT full_name, phone, email FROM users WHERE id = ? LIMIT 1',
            [currentUser.id]
          );
          if (uRows.length === 0) {
            throw new Error('Không tìm thấy thông tin bệnh nhân cho tài khoản này');
          }
          const patientCode = `BN-${new Date().getFullYear()}-${String(currentUser.id).padStart(4, '0')}`;
          const [pIns] = await connection.execute<ResultSetHeader>(
            `INSERT INTO patients (user_id, patient_code, full_name, phone, email, gender)
             VALUES (?, ?, ?, ?, ?, 'OTHER')`,
            [currentUser.id, patientCode, uRows[0].full_name, uRows[0].phone || '', uRows[0].email || null]
          );
          patientId = pIns.insertId;
        } else {
          patientId = patients[0].id;
        }
      } else {
        // Lễ tân hoặc Admin đặt lịch
        if (data.patientId) {
          patientId = data.patientId;
        } else if (data.newPatient) {
          // Tạo nhanh hồ sơ bệnh nhân vãng lai
          const patientCode = `BN-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
          const [newPatientResult] = await connection.execute<ResultSetHeader>(
            `INSERT INTO patients (patient_code, full_name, phone, email, gender, dob, address)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              patientCode,
              data.newPatient.fullName,
              data.newPatient.phone,
              data.newPatient.email?.trim() || null,
              data.newPatient.gender || 'OTHER',
              data.newPatient.dob || null,
              data.newPatient.address || null,
            ]
          );
          patientId = newPatientResult.insertId;
        } else {
          throw new Error('Vui lòng cung cấp mã bệnh nhân hoặc thông tin bệnh nhân mới');
        }
      }

      // a2. Khóa hàng bác sĩ (`FOR UPDATE`) để tuần tự hóa các giao dịch đặt trùng 1 bác sĩ, tránh gap-lock deadlock
      let effectiveDentistId = data.dentistId;
      let [dentistRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id, is_active FROM dentists WHERE id = ? LIMIT 1 FOR UPDATE',
        [effectiveDentistId]
      );

      if (dentistRows.length === 0) {
        const paddedCode = `BS-${String(data.dentistId).padStart(2, '0')}`;
        const [byCode] = await connection.execute<RowDataPacket[]>(
          'SELECT id, is_active FROM dentists WHERE employee_code = ? LIMIT 1 FOR UPDATE',
          [paddedCode]
        );
        if (byCode.length > 0) {
          effectiveDentistId = byCode[0].id;
          dentistRows = byCode;
        }
      }

      if (dentistRows.length === 0) {
        throw new Error('Bác sĩ nha khoa được chọn không tồn tại trong hệ thống');
      }
      if (!dentistRows[0].is_active) {
        throw new Error('Bác sĩ nha khoa hiện không nhận lịch khám');
      }

      // b. Lấy thông tin dịch vụ & tính thời lượng
      const [serviceRows] = await connection.execute<RowDataPacket[]>(
        'SELECT duration_minutes, name, price FROM services WHERE id = ? AND is_active = 1 LIMIT 1',
        [data.serviceId]
      );
      if (serviceRows.length === 0) {
        throw new Error('Dịch vụ nha khoa được chọn không tồn tại hoặc đã ngừng hoạt động');
      }

      const durationMinutes = serviceRows[0].duration_minutes || 30;
      const startMinutes = this.timeToMinutes(data.startTime);
      const endMinutes = startMinutes + durationMinutes;

      await this.validateDentistAvailability(
        connection,
        effectiveDentistId,
        data.appointmentDate,
        startMinutes,
        endMinutes
      );

      const startTimeSql = this.minutesToTime(startMinutes);
      const endTimeSql = this.minutesToTime(endMinutes);

      // c. KIỂM TRA CHỐNG TRÙNG LỊCH VỚI LOCK `FOR UPDATE` TRONG TRANSACTION
      // Kiểm tra có bất kỳ lịch hẹn nào của bác sĩ bị trùng trong khung giờ này
      const [conflicts] = await connection.execute<RowDataPacket[]>(
        `SELECT id, appointment_code, start_time, end_time, status
         FROM appointments
         WHERE dentist_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND (start_time < ? AND end_time > ?)
         FOR UPDATE`,
        [effectiveDentistId, data.appointmentDate, endTimeSql, startTimeSql]
      );

      if (conflicts.length > 0) {
        throw new Error(
          `Khung giờ từ ${data.startTime.slice(0, 5)} đến ${this.formatShortTime(endTimeSql)} đã có bệnh nhân khác đặt hoặc trùng lịch khám của bác sĩ. Vui lòng chọn khung giờ khác.`
        );
      }

      // d. Kiểm tra xem bệnh nhân này đã có lịch hẹn nào trùng giờ trong ngày không (khóa FOR UPDATE)
      const [patientConflicts] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM appointments
         WHERE patient_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND (start_time < ? AND end_time > ?)
         LIMIT 1
         FOR UPDATE`,
        [patientId, data.appointmentDate, endTimeSql, startTimeSql]
      );

      if (patientConflicts.length > 0) {
        throw new Error('Bạn đã có một lịch khám khác trùng với khung giờ này trong ngày');
      }

      // e. Sinh mã lịch hẹn duy nhất không bị đụng khi đặt đồng thời: LH-YYYYMMDD-XXXXXX
      const datePart = data.appointmentDate.replace(/-/g, '');
      const uniqueSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const appointmentCode = `LH-${datePart}-${uniqueSuffix}`;

      const bookedBy = currentUser.role === 'PATIENT' ? 'PATIENT' : 'RECEPTIONIST';
      const initialStatus = 'CONFIRMED'; // Mặc định xác nhận khi đặt đúng slot

      // f. Lưu lịch hẹn
      const [insertResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO appointments (
          appointment_code, patient_id, dentist_id, service_id,
          appointment_date, start_time, end_time, status,
          booked_by, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          appointmentCode,
          patientId,
          effectiveDentistId,
          data.serviceId,
          data.appointmentDate,
          startTimeSql,
          endTimeSql,
          initialStatus,
          bookedBy,
          data.bookingNotes || null,
        ]
      );

      const appointmentId = insertResult.insertId;

      // g. Ghi vết nhật ký trạng thái (appointment_status_logs)
      await connection.execute(
        `INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
         VALUES (?, NULL, ?, ?, 'Tạo mới lịch hẹn khám')`,
        [appointmentId, initialStatus, currentUser.id]
      );

      await connection.commit();

      const emailNotification = await this.notifyPatientAppointmentEmail({
        appointmentId,
        eventType: 'CREATED',
        currentUser,
        notes: data.bookingNotes,
      });

      return {
        id: appointmentId,
        appointmentCode,
        patientId,
        dentistId: effectiveDentistId,
        serviceName: serviceRows[0].name,
        appointmentDate: data.appointmentDate,
        startTime: this.formatShortTime(startTimeSql),
        endTime: this.formatShortTime(endTimeSql),
        status: initialStatus,
        emailNotification,
        message: emailNotification.sent
          ? `Đặt lịch khám thành công! ${emailNotification.message}`
          : 'Đặt lịch khám thành công!',
      };
    } catch (error: any) {
      await connection.rollback();
      if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.errno === 1452 || error.message?.includes('foreign key constraint')) {
        if (error.message?.includes('fk_apt_dentist')) {
          throw new Error('Bác sĩ nha khoa được chọn không tồn tại trong hệ thống');
        }
        if (error.message?.includes('fk_apt_service')) {
          throw new Error('Dịch vụ nha khoa được chọn không tồn tại trong hệ thống');
        }
        if (error.message?.includes('fk_apt_patient')) {
          throw new Error('Hồ sơ bệnh nhân không tồn tại trong hệ thống');
        }
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  // 3. DANH SÁCH LỊCH HẸN KÈM BỘ LỌC PHÂN QUYỀN
  async getAppointments(
    currentUser: AuthUser,
    filters: {
      date?: string;
      startDate?: string;
      endDate?: string;
      dentistId?: number;
      status?: string;
      search?: string;
    }
  ) {
    let sql = `
      SELECT 
        a.id, a.appointment_code, a.appointment_date, a.start_time, a.end_time,
        a.status, a.booked_by, a.notes as booking_notes, a.created_at,
        p.id as patient_id, p.patient_code, p.full_name as patient_name, p.phone as patient_phone,
        up.avatar_url as patient_avatar_url,
        d.id as dentist_id, d.employee_code as dentist_code, ud.full_name as dentist_name,
        ud.avatar_url as dentist_avatar_url, d.specialty, d.room_number,
        s.id as service_id, s.name as service_name, s.duration_minutes, s.price as service_price
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      LEFT JOIN users up ON p.user_id = up.id
      JOIN dentists d ON a.dentist_id = d.id
      JOIN users ud ON d.user_id = ud.id
      LEFT JOIN services s ON a.service_id = s.id
      WHERE 1=1
    `;
    const params: any[] = [];

    // Phân quyền dữ liệu
    if (currentUser.role === 'PATIENT') {
      sql += ' AND p.user_id = ?';
      params.push(currentUser.id);
    } else if (currentUser.role === 'DENTIST') {
      sql += ' AND d.user_id = ?';
      params.push(currentUser.id);
    }

    // Bộ lọc
    if (filters.date) {
      sql += ' AND a.appointment_date = ?';
      params.push(filters.date);
    }
    if (filters.startDate && filters.endDate) {
      sql += ' AND a.appointment_date BETWEEN ? AND ?';
      params.push(filters.startDate, filters.endDate);
    }
    if (filters.dentistId && currentUser.role !== 'DENTIST') {
      sql += ' AND a.dentist_id = ?';
      params.push(filters.dentistId);
    }
    if (filters.status) {
      sql += ' AND a.status = ?';
      params.push(filters.status);
    }
    if (filters.search) {
      sql += ' AND (p.full_name LIKE ? OR p.phone LIKE ? OR a.appointment_code LIKE ?)';
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    sql += ' ORDER BY a.appointment_date ASC, a.start_time ASC';

    const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
    return rows;
  }

  // 4. CHI TIẾT LỊCH HẸN
  async getAppointmentById(id: number, currentUser: AuthUser) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT 
        a.*,
        p.patient_code, p.full_name as patient_name, p.phone as patient_phone, p.gender as patient_gender, p.dob as patient_dob,
        up.avatar_url as patient_avatar_url,
        d.employee_code as dentist_code, ud.full_name as dentist_name, ud.avatar_url as dentist_avatar_url, d.specialty, d.room_number,
        s.name as service_name, s.duration_minutes, s.price as service_price
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       LEFT JOIN users up ON p.user_id = up.id
       JOIN dentists d ON a.dentist_id = d.id
       JOIN users ud ON d.user_id = ud.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE a.id = ?
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      throw new Error('Lịch hẹn không tồn tại');
    }

    const appointment = rows[0];

    // Kiểm tra quyền truy cập của Bệnh nhân và Bác sĩ
    if (currentUser.role === 'PATIENT') {
      const [patients] = await pool.execute<RowDataPacket[]>(
        'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
        [currentUser.id]
      );
      if (patients.length === 0 || Number(patients[0].id) !== Number(appointment.patient_id)) {
        throw new Error('Bạn không có quyền xem thông tin lịch hẹn này');
      }
    } else if (currentUser.role === 'DENTIST') {
      const [dentists] = await pool.execute<RowDataPacket[]>(
        'SELECT id FROM dentists WHERE user_id = ? LIMIT 1',
        [currentUser.id]
      );
      if (dentists.length === 0 || Number(dentists[0].id) !== Number(appointment.dentist_id)) {
        throw new Error('Bạn không có quyền xem lịch hẹn của bác sĩ khác');
      }
    }

    // Lấy lịch sử thay đổi trạng thái
    const [logs] = await pool.execute<RowDataPacket[]>(
      `SELECT l.*, u.full_name as changed_by_name
       FROM appointment_status_logs l
       LEFT JOIN users u ON l.changed_by_user_id = u.id
       WHERE l.appointment_id = ?
       ORDER BY l.created_at ASC`,
      [id]
    );

    return {
      ...appointment,
      statusLogs: logs,
    };
  }

  // 5. CẬP NHẬT TRẠNG THÁI LỊCH HẸN (XÁC NHẬN, HỦY, VẮNG MẶT)
  async updateStatus(
    id: number,
    newStatus: 'CONFIRMED' | 'CANCELLED' | 'NO_SHOW',
    currentUser: AuthUser,
    reason?: string
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        'SELECT id, patient_id, dentist_id, appointment_date, start_time, status FROM appointments WHERE id = ? FOR UPDATE',
        [id]
      );

      if (rows.length === 0) {
        throw new Error('Lịch hẹn không tồn tại');
      }

      const appointment = rows[0];

      if (appointment.status === newStatus) {
        return {
          id,
          fromStatus: appointment.status,
          toStatus: newStatus,
          message: `Lịch hẹn đã ở trạng thái ${newStatus}`,
        };
      }

      if (appointment.status === 'COMPLETED' || appointment.status === 'CANCELLED') {
        throw new Error('Không thể thay đổi trạng thái lịch hẹn đã hoàn thành hoặc đã hủy');
      }

      // Kiểm tra quyền thao tác theo vai trò
      if (currentUser.role === 'PATIENT') {
        const [patients] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
          [currentUser.id]
        );
        if (patients.length === 0 || Number(patients[0].id) !== Number(appointment.patient_id)) {
          throw new Error('Bạn không có quyền thay đổi trạng thái lịch hẹn này');
        }
        if (newStatus !== 'CANCELLED') {
          throw new Error('Bệnh nhân chỉ có thể yêu cầu hủy lịch hẹn');
        }

        // Định dạng ngày chuẩn YYYY-MM-DD tránh lỗi NaN
        const dateStr = appointment.appointment_date instanceof Date
          ? appointment.appointment_date.toISOString().slice(0, 10)
          : String(appointment.appointment_date).slice(0, 10);
        const aptDateTime = new Date(`${dateStr}T${appointment.start_time}`);
        const hoursDiff = (aptDateTime.getTime() - Date.now()) / (1000 * 3600);
        if (!isNaN(hoursDiff) && hoursDiff < 4 && hoursDiff > 0) {
          throw new Error('Lịch hẹn chỉ có thể hủy trước giờ khám tối thiểu 4 tiếng. Vui lòng liên hệ hotline phòng khám');
        }
      } else if (currentUser.role === 'DENTIST') {
        const [dentists] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM dentists WHERE user_id = ? LIMIT 1',
          [currentUser.id]
        );
        if (dentists.length === 0 || Number(dentists[0].id) !== Number(appointment.dentist_id)) {
          throw new Error('Bạn không có quyền cập nhật lịch hẹn của bác sĩ khác');
        }
      } else if (currentUser.role !== 'RECEPTIONIST' && currentUser.role !== 'ADMIN') {
        throw new Error('Bạn không có quyền cập nhật trạng thái lịch hẹn');
      }

      const oldStatus = appointment.status;

      await connection.execute(
        `UPDATE appointments 
         SET status = ?, 
             cancellation_reason = CASE WHEN ? = 'CANCELLED' THEN ? ELSE cancellation_reason END,
             cancelled_at = CASE WHEN ? = 'CANCELLED' THEN NOW() ELSE cancelled_at END
         WHERE id = ?`,
        [newStatus, newStatus, reason || null, newStatus, id]
      );

      // Ghi log
      await connection.execute(
        `INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
         VALUES (?, ?, ?, ?, ?)`,
        [id, oldStatus, newStatus, currentUser.id, reason || `Cập nhật trạng thái thành ${newStatus}`]
      );

      await connection.commit();

      const emailEvent =
        newStatus === 'CONFIRMED'
          ? 'CONFIRMED'
          : newStatus === 'CANCELLED'
          ? 'CANCELLED'
          : null;
      const emailNotification = emailEvent
        ? await this.notifyPatientAppointmentEmail({
            appointmentId: id,
            eventType: emailEvent,
            currentUser,
            notes: reason,
          })
        : undefined;

      return {
        id,
        fromStatus: oldStatus,
        toStatus: newStatus,
        emailNotification,
        message: emailNotification?.sent
          ? `Đã cập nhật trạng thái lịch hẹn thành ${newStatus} và gửi thông báo Gmail`
          : `Đã cập nhật trạng thái lịch hẹn thành ${newStatus}`,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 6. DỜI / ĐỔI LỊCH HẸN (RESCHEDULE)
  async reschedule(
    id: number,
    currentUser: AuthUser,
    data: {
      appointmentDate: string;
      startTime: string;
      reason?: string;
    }
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        'SELECT a.*, s.duration_minutes FROM appointments a LEFT JOIN services s ON a.service_id = s.id WHERE a.id = ? FOR UPDATE',
        [id]
      );

      if (rows.length === 0) {
        throw new Error('Lịch hẹn không tồn tại');
      }

      const appointment = rows[0];

      if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(appointment.status)) {
        throw new Error('Không thể dời lịch hẹn đã hoàn thành, đã hủy hoặc vắng mặt');
      }

      if (currentUser.role === 'PATIENT') {
        const [patients] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
          [currentUser.id]
        );
        if (patients.length === 0 || Number(patients[0].id) !== Number(appointment.patient_id)) {
          throw new Error('Bạn không có quyền dời lịch hẹn này');
        }
      } else if (currentUser.role === 'DENTIST') {
        const [dentists] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM dentists WHERE user_id = ? LIMIT 1',
          [currentUser.id]
        );
        if (dentists.length === 0 || Number(dentists[0].id) !== Number(appointment.dentist_id)) {
          throw new Error('Bạn không có quyền dời lịch hẹn của bác sĩ khác');
        }
      } else if (currentUser.role !== 'RECEPTIONIST' && currentUser.role !== 'ADMIN') {
        throw new Error('Bạn không có quyền dời lịch hẹn này');
      }

      // Khóa hàng bác sĩ trước khi kiểm tra lịch trống
      await connection.execute('SELECT id FROM dentists WHERE id = ? FOR UPDATE', [appointment.dentist_id]);

      const durationMinutes = appointment.duration_minutes || 30;
      const startMinutes = this.timeToMinutes(data.startTime);
      const endMinutes = startMinutes + durationMinutes;

      await this.validateDentistAvailability(
        connection,
        appointment.dentist_id,
        data.appointmentDate,
        startMinutes,
        endMinutes
      );

      const startTimeSql = this.minutesToTime(startMinutes);
      const endTimeSql = this.minutesToTime(endMinutes);

      // Kiểm tra trùng lịch tại khung giờ mới (loại trừ chính appointment này)
      const [conflicts] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM appointments
         WHERE dentist_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND id != ?
           AND (start_time < ? AND end_time > ?)
         FOR UPDATE`,
        [appointment.dentist_id, data.appointmentDate, id, endTimeSql, startTimeSql]
      );

      if (conflicts.length > 0) {
        throw new Error('Khung giờ mới đã có người đặt trước. Vui lòng chọn giờ khác');
      }

      const [patientConflicts] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM appointments
         WHERE patient_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND id != ?
           AND (start_time < ? AND end_time > ?)
         LIMIT 1
         FOR UPDATE`,
        [appointment.patient_id, data.appointmentDate, id, endTimeSql, startTimeSql]
      );

      if (patientConflicts.length > 0) {
        throw new Error('Bệnh nhân đã có lịch hẹn khác trùng với khung giờ mới này');
      }

      await connection.execute(
        `UPDATE appointments
         SET appointment_date = ?, start_time = ?, end_time = ?
         WHERE id = ?`,
        [data.appointmentDate, startTimeSql, endTimeSql, id]
      );

      await connection.execute(
        `INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
         VALUES (?, ?, ?, ?, ?)`,
        [
          id,
          appointment.status,
          appointment.status,
          currentUser.id,
          `Dời lịch hẹn sang ngày ${data.appointmentDate} từ ${data.startTime.slice(0, 5)} đến ${this.formatShortTime(endTimeSql)}. Lý do: ${data.reason || 'Khách hàng yêu cầu'}`,
        ]
      );

      await connection.commit();

      const emailNotification = await this.notifyPatientAppointmentEmail({
        appointmentId: id,
        eventType: 'RESCHEDULED',
        currentUser,
        notes: data.reason,
      });

      return {
        id,
        appointmentDate: data.appointmentDate,
        startTime: this.formatShortTime(startTimeSql),
        endTime: this.formatShortTime(endTimeSql),
        emailNotification,
        message: emailNotification.sent
          ? `Dời lịch hẹn thành công! ${emailNotification.message}`
          : 'Dời lịch hẹn thành công!',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

export const appointmentService = new AppointmentService();
