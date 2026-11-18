"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.appointmentService = exports.AppointmentService = void 0;
const db_1 = require("../../database/db");
class AppointmentService {
    // Tiện ích chuyển đổi thời gian 'HH:mm' hoặc 'HH:mm:ss' sang phút
    timeToMinutes(timeStr) {
        const [hours, minutes] = timeStr.split(':').map((num) => parseInt(num, 10));
        return hours * 60 + minutes;
    }
    // Tiện ích chuyển đổi số phút sang 'HH:mm:ss'
    minutesToTime(minutes) {
        const hrs = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
    }
    // Tiện ích định dạng ngắn 'HH:mm'
    formatShortTime(timeStr) {
        return timeStr.slice(0, 5);
    }
    // 1. TÍNH TOÁN CÁC KHUNG GIỜ TRỐNG (AVAILABLE SLOTS)
    async getAvailableSlots(dentistId, dateStr, serviceId) {
        const targetDate = new Date(`${dateStr}T00:00:00`);
        if (isNaN(targetDate.getTime())) {
            throw new Error('Định dạng ngày không hợp lệ');
        }
        let effectiveDentistId = dentistId;
        const [dentistCheck] = await db_1.pool.execute('SELECT id FROM dentists WHERE id = ? LIMIT 1', [dentistId]);
        if (dentistCheck.length === 0) {
            const paddedCode = `BS-${String(dentistId).padStart(2, '0')}`;
            const [byCode] = await db_1.pool.execute('SELECT id FROM dentists WHERE employee_code = ? LIMIT 1', [paddedCode]);
            if (byCode.length > 0) {
                effectiveDentistId = byCode[0].id;
            }
        }
        const dayOfWeek = targetDate.getDay(); // 0 = Chủ nhật, 1 = Thứ 2, ..., 6 = Thứ 7
        // a. Kiểm tra bác sĩ có đang trong kỳ nghỉ phép đã được duyệt hay không
        const [timeOffs] = await db_1.pool.execute(`SELECT id, reason FROM dentist_time_offs
       WHERE dentist_id = ? AND status = 'APPROVED'
       AND ? BETWEEN start_date AND end_date
       LIMIT 1`, [effectiveDentistId, dateStr]);
        if (timeOffs.length > 0) {
            return []; // Bác sĩ nghỉ phép nguyên ngày hoặc trong khoảng thời gian này
        }
        // b. Lấy lịch làm việc của bác sĩ trong ngày này trong tuần
        const [schedules] = await db_1.pool.execute(`SELECT start_time, end_time, slot_duration_minutes
       FROM dentist_schedules
       WHERE dentist_id = ? AND day_of_week = ? AND is_active = 1
       ORDER BY start_time ASC`, [effectiveDentistId, dayOfWeek]);
        if (schedules.length === 0) {
            return []; // Bác sĩ không có ca làm việc vào thứ này
        }
        // c. Xác định thời lượng điều trị (duration minutes)
        let durationMinutes = 30; // Mặc định 30 phút
        if (serviceId) {
            const [serviceRows] = await db_1.pool.execute('SELECT duration_minutes FROM services WHERE id = ? AND is_active = 1 LIMIT 1', [serviceId]);
            if (serviceRows.length > 0 && serviceRows[0].duration_minutes) {
                durationMinutes = serviceRows[0].duration_minutes;
            }
        }
        // d. Lấy tất cả lịch hẹn hiện có của bác sĩ trong ngày này (trừ các lịch đã HỦY)
        const [existingAppointments] = await db_1.pool.execute(`SELECT start_time, end_time, status
       FROM appointments
       WHERE dentist_id = ? AND appointment_date = ? AND status NOT IN ('CANCELLED')
       ORDER BY start_time ASC`, [effectiveDentistId, dateStr]);
        const now = new Date();
        const isToday = targetDate.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
        const currentMinutes = now.getHours() * 60 + now.getMinutes();
        const slots = [];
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
                let reason = undefined;
                if (isInPast) {
                    reason = 'Khung giờ đã qua';
                }
                else if (isOverlapping) {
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
    async bookAppointment(currentUser, data) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            let patientId;
            // a. Xác định bệnh nhân
            if (currentUser.role === 'PATIENT') {
                const [patients] = await connection.execute('SELECT id FROM patients WHERE user_id = ? LIMIT 1', [currentUser.id]);
                if (patients.length === 0) {
                    throw new Error('Không tìm thấy thông tin bệnh nhân cho tài khoản này');
                }
                patientId = patients[0].id;
            }
            else {
                // Lễ tân hoặc Admin đặt lịch
                if (data.patientId) {
                    patientId = data.patientId;
                }
                else if (data.newPatient) {
                    // Tạo nhanh hồ sơ bệnh nhân vãng lai
                    const patientCode = `BN-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
                    const [newPatientResult] = await connection.execute(`INSERT INTO patients (patient_code, full_name, phone, gender, dob, address)
             VALUES (?, ?, ?, ?, ?, ?)`, [
                        patientCode,
                        data.newPatient.fullName,
                        data.newPatient.phone,
                        data.newPatient.gender || 'OTHER',
                        data.newPatient.dob || null,
                        data.newPatient.address || null,
                    ]);
                    patientId = newPatientResult.insertId;
                }
                else {
                    throw new Error('Vui lòng cung cấp mã bệnh nhân hoặc thông tin bệnh nhân mới');
                }
            }
            // a2. Kiểm tra bác sĩ nha khoa
            let effectiveDentistId = data.dentistId;
            let [dentistRows] = await connection.execute('SELECT id, is_active FROM dentists WHERE id = ? LIMIT 1', [effectiveDentistId]);
            if (dentistRows.length === 0) {
                const paddedCode = `BS-${String(data.dentistId).padStart(2, '0')}`;
                const [byCode] = await connection.execute('SELECT id, is_active FROM dentists WHERE employee_code = ? LIMIT 1', [paddedCode]);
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
            const [serviceRows] = await connection.execute('SELECT duration_minutes, name, price FROM services WHERE id = ? AND is_active = 1 LIMIT 1', [data.serviceId]);
            if (serviceRows.length === 0) {
                throw new Error('Dịch vụ nha khoa được chọn không tồn tại hoặc đã ngừng hoạt động');
            }
            const durationMinutes = serviceRows[0].duration_minutes || 30;
            const startMinutes = this.timeToMinutes(data.startTime);
            const endMinutes = startMinutes + durationMinutes;
            const startTimeSql = this.minutesToTime(startMinutes);
            const endTimeSql = this.minutesToTime(endMinutes);
            // c. KIỂM TRA CHỐNG TRÙNG LỊCH VỚI LOCK `FOR UPDATE` TRONG TRANSACTION
            // Kiểm tra có bất kỳ lịch hẹn nào của bác sĩ bị trùng trong khung giờ này
            const [conflicts] = await connection.execute(`SELECT id, appointment_code, start_time, end_time, status
         FROM appointments
         WHERE dentist_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND (start_time < ? AND end_time > ?)
         FOR UPDATE`, [effectiveDentistId, data.appointmentDate, endTimeSql, startTimeSql]);
            if (conflicts.length > 0) {
                throw new Error(`Khung giờ từ ${data.startTime.slice(0, 5)} đến ${this.formatShortTime(endTimeSql)} đã có bệnh nhân khác đặt hoặc trùng lịch khám của bác sĩ. Vui lòng chọn khung giờ khác.`);
            }
            // d. Kiểm tra xem bệnh nhân này đã có lịch hẹn nào trùng giờ trong ngày không
            const [patientConflicts] = await connection.execute(`SELECT id FROM appointments
         WHERE patient_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND (start_time < ? AND end_time > ?)
         LIMIT 1`, [patientId, data.appointmentDate, endTimeSql, startTimeSql]);
            if (patientConflicts.length > 0) {
                throw new Error('Bạn đã có một lịch khám khác trùng với khung giờ này trong ngày');
            }
            // e. Sinh mã lịch hẹn duy nhất: LH-YYYYMMDD-XXXX
            const datePart = data.appointmentDate.replace(/-/g, '');
            const [countResult] = await connection.execute('SELECT COUNT(*) as total FROM appointments WHERE appointment_date = ?', [data.appointmentDate]);
            const seqNumber = String((countResult[0].total || 0) + 1).padStart(3, '0');
            const appointmentCode = `LH-${datePart}-${seqNumber}`;
            const bookedBy = currentUser.role === 'PATIENT' ? 'PATIENT' : 'RECEPTIONIST';
            const initialStatus = 'CONFIRMED'; // Mặc định xác nhận khi đặt đúng slot
            // f. Lưu lịch hẹn
            const [insertResult] = await connection.execute(`INSERT INTO appointments (
          appointment_code, patient_id, dentist_id, service_id,
          appointment_date, start_time, end_time, status,
          booked_by, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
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
            ]);
            const appointmentId = insertResult.insertId;
            // g. Ghi vết nhật ký trạng thái (appointment_status_logs)
            await connection.execute(`INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
         VALUES (?, NULL, ?, ?, 'Tạo mới lịch hẹn khám')`, [appointmentId, initialStatus, currentUser.id]);
            await connection.commit();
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
                message: 'Đặt lịch khám thành công!',
            };
        }
        catch (error) {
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
        }
        finally {
            connection.release();
        }
    }
    // 3. DANH SÁCH LỊCH HẸN KÈM BỘ LỌC PHÂN QUYỀN
    async getAppointments(currentUser, filters) {
        let sql = `
      SELECT 
        a.id, a.appointment_code, a.appointment_date, a.start_time, a.end_time,
        a.status, a.booked_by, a.notes as booking_notes, a.created_at,
        p.id as patient_id, p.patient_code, p.full_name as patient_name, p.phone as patient_phone,
        d.id as dentist_id, d.employee_code as dentist_code, ud.full_name as dentist_name, d.specialty,
        s.id as service_id, s.name as service_name, s.duration_minutes, s.price as service_price
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN dentists d ON a.dentist_id = d.id
      JOIN users ud ON d.user_id = ud.id
      LEFT JOIN services s ON a.service_id = s.id
      WHERE 1=1
    `;
        const params = [];
        // Phân quyền dữ liệu
        if (currentUser.role === 'PATIENT') {
            sql += ' AND p.user_id = ?';
            params.push(currentUser.id);
        }
        else if (currentUser.role === 'DENTIST') {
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
        const [rows] = await db_1.pool.execute(sql, params);
        return rows;
    }
    // 4. CHI TIẾT LỊCH HẸN
    async getAppointmentById(id, currentUser) {
        const [rows] = await db_1.pool.execute(`SELECT 
        a.*,
        p.patient_code, p.full_name as patient_name, p.phone as patient_phone, p.gender as patient_gender, p.dob as patient_dob,
        d.employee_code as dentist_code, ud.full_name as dentist_name, d.specialty,
        s.name as service_name, s.duration_minutes, s.price as service_price
       FROM appointments a
       JOIN patients p ON a.patient_id = p.id
       JOIN dentists d ON a.dentist_id = d.id
       JOIN users ud ON d.user_id = ud.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE a.id = ?
       LIMIT 1`, [id]);
        if (rows.length === 0) {
            throw new Error('Lịch hẹn không tồn tại');
        }
        const appointment = rows[0];
        // Kiểm tra quyền truy cập của Bệnh nhân
        if (currentUser.role === 'PATIENT') {
            const [patients] = await db_1.pool.execute('SELECT id FROM patients WHERE user_id = ? LIMIT 1', [currentUser.id]);
            if (patients.length === 0 || patients[0].id !== appointment.patient_id) {
                throw new Error('Bạn không có quyền xem thông tin lịch hẹn này');
            }
        }
        // Lấy lịch sử thay đổi trạng thái
        const [logs] = await db_1.pool.execute(`SELECT l.*, u.full_name as changed_by_name
       FROM appointment_status_logs l
       LEFT JOIN users u ON l.changed_by_user_id = u.id
       WHERE l.appointment_id = ?
       ORDER BY l.created_at ASC`, [id]);
        return {
            ...appointment,
            statusLogs: logs,
        };
    }
    // 5. CẬP NHẬT TRẠNG THÁI LỊCH HẸN (XÁC NHẬN, HỦY, VẮNG MẶT)
    async updateStatus(id, newStatus, currentUser, reason) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.execute('SELECT id, patient_id, dentist_id, appointment_date, start_time, status FROM appointments WHERE id = ? FOR UPDATE', [id]);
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
            // Nếu Bệnh nhân hủy: kiểm tra quyền sở hữu và chính sách hủy
            if (currentUser.role === 'PATIENT') {
                const [patients] = await connection.execute('SELECT id FROM patients WHERE user_id = ? LIMIT 1', [currentUser.id]);
                if (patients.length === 0 || patients[0].id !== appointment.patient_id) {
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
            }
            const oldStatus = appointment.status;
            await connection.execute(`UPDATE appointments 
         SET status = ?, 
             cancellation_reason = CASE WHEN ? = 'CANCELLED' THEN ? ELSE cancellation_reason END,
             cancelled_at = CASE WHEN ? = 'CANCELLED' THEN NOW() ELSE cancelled_at END
         WHERE id = ?`, [newStatus, newStatus, reason || null, newStatus, id]);
            // Ghi log
            await connection.execute(`INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
         VALUES (?, ?, ?, ?, ?)`, [id, oldStatus, newStatus, currentUser.id, reason || `Cập nhật trạng thái thành ${newStatus}`]);
            await connection.commit();
            return {
                id,
                fromStatus: oldStatus,
                toStatus: newStatus,
                message: `Đã cập nhật trạng thái lịch hẹn thành ${newStatus}`,
            };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    // 6. DỜI / ĐỔI LỊCH HẸN (RESCHEDULE)
    async reschedule(id, currentUser, data) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.execute('SELECT a.*, s.duration_minutes FROM appointments a LEFT JOIN services s ON a.service_id = s.id WHERE a.id = ? FOR UPDATE', [id]);
            if (rows.length === 0) {
                throw new Error('Lịch hẹn không tồn tại');
            }
            const appointment = rows[0];
            if (currentUser.role === 'PATIENT') {
                const [patients] = await connection.execute('SELECT id FROM patients WHERE user_id = ? LIMIT 1', [currentUser.id]);
                if (patients.length === 0 || patients[0].id !== appointment.patient_id) {
                    throw new Error('Bạn không có quyền dời lịch hẹn này');
                }
            }
            const durationMinutes = appointment.duration_minutes || 30;
            const startMinutes = this.timeToMinutes(data.startTime);
            const endMinutes = startMinutes + durationMinutes;
            const startTimeSql = this.minutesToTime(startMinutes);
            const endTimeSql = this.minutesToTime(endMinutes);
            // Kiểm tra trùng lịch tại khung giờ mới (loại trừ chính appointment này)
            const [conflicts] = await connection.execute(`SELECT id FROM appointments
         WHERE dentist_id = ?
           AND appointment_date = ?
           AND status NOT IN ('CANCELLED')
           AND id != ?
           AND (start_time < ? AND end_time > ?)
         FOR UPDATE`, [appointment.dentist_id, data.appointmentDate, id, endTimeSql, startTimeSql]);
            if (conflicts.length > 0) {
                throw new Error('Khung giờ mới đã có người đặt trước. Vui lòng chọn giờ khác');
            }
            await connection.execute(`UPDATE appointments
         SET appointment_date = ?, start_time = ?, end_time = ?
         WHERE id = ?`, [data.appointmentDate, startTimeSql, endTimeSql, id]);
            await connection.execute(`INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
         VALUES (?, ?, ?, ?, ?)`, [
                id,
                appointment.status,
                appointment.status,
                currentUser.id,
                `Dời lịch hẹn sang ngày ${data.appointmentDate} từ ${data.startTime.slice(0, 5)} đến ${this.formatShortTime(endTimeSql)}. Lý do: ${data.reason || 'Khách hàng yêu cầu'}`,
            ]);
            await connection.commit();
            return {
                id,
                appointmentDate: data.appointmentDate,
                startTime: this.formatShortTime(startTimeSql),
                endTime: this.formatShortTime(endTimeSql),
                message: 'Dời lịch hẹn thành công!',
            };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
}
exports.AppointmentService = AppointmentService;
exports.appointmentService = new AppointmentService();
